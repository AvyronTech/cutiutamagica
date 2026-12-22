import { listPublicCatalog } from "./db/catalog.repository";
import { productIdFromPublicSlug } from "@/lib/product-url";
import { languagePair } from "@/lib/store-languages";

export async function catalogRevision(db: D1Database): Promise<number> {
  const row = await db
    .prepare("SELECT revision FROM seo_document_revisions WHERE key='catalog'")
    .first<{ revision: number }>();
  return row?.revision ?? 0;
}

/** A product detail depends on its own commercial data; listings depend on the catalog.
 * Related-product cards retain the existing short shared-document TTL. */
export async function storefrontRevision(db: D1Database, pathname: string): Promise<string> {
  const ro = languagePair(pathname)?.ro ?? pathname;
  const match = ro.match(/^\/produs-cutiuta-muzicala-([a-z0-9-]+)$/);
  if (match) {
    const row = await db
      .prepare(
        `SELECT COALESCE((SELECT r.revision FROM seo_document_revisions r
      JOIN products p ON r.key='product:'||p.id WHERE p.slug=?1),0) AS product,
      COALESCE((SELECT revision FROM seo_document_revisions WHERE key='shipping'),0) AS shipping`,
      )
      .bind(productIdFromPublicSlug(match[1]))
      .first<{ product: number; shipping: number }>();
    return `${row?.product ?? 0}.${row?.shipping ?? 0}`;
  }
  if (ro === "/livrare") {
    const row = await db
      .prepare("SELECT revision FROM seo_document_revisions WHERE key='shipping'")
      .first<{ revision: number }>();
    return String(row?.revision ?? 0);
  }
  if (
    [
      "/",
      "/produse",
      "/melodii",
      "/ghid-cadouri-personalizate",
      "/cadouri",
      "/asistent-cadouri",
      "/cadouri-din-strainatate",
      "/arhiva-colectiilor",
    ].includes(ro) ||
    ro.startsWith("/cadouri/")
  )
    return String(await catalogRevision(db));
  return "static";
}

/** Discovery documents need the latest meaningful commercial timestamp. Keep the
 * general catalog repository independent of SEO-only metadata and historical schemas. */
export async function listSeoCatalog(db: D1Database) {
  const products = await listPublicCatalog(db);
  let revisions: Record<string, string | null>[] = [];
  try {
    revisions = (
      await db
        .prepare("SELECT key,changed_at FROM seo_document_revisions WHERE key LIKE 'product:%'")
        .all<Record<string, string | null>>()
    ).results;
  } catch {
    /* During an additive migration or temporary lookup failure, use the existing product timestamp. */
  }
  const dates = new Map(revisions.map((row) => [row.key, row.changed_at]));
  return products.map((product) => {
    const changed = dates.get(`product:${product.id}`);
    return changed && changed > product.updatedAt ? { ...product, updatedAt: changed } : product;
  });
}

/** A snapshot contains the entire public catalog as initial client state, not just
 * the primary product. Use the catalog-wide revision and the additional public
 * dependencies. Active scheduled prices/promotions can change without a write. */
export async function storefrontSnapshotRevision(
  db: D1Database,
  pathname: string,
  kind: "static" | "home" | "commerce" | "journal" | "discovery" | null,
  asOf?: string,
): Promise<string> {
  if (!kind) return storefrontRevision(db, pathname);
  if (kind === "static") return "static";
  const row = await db
    .prepare(
      `SELECT
      (SELECT revision FROM seo_document_revisions WHERE key='catalog') AS catalog,
      (SELECT revision FROM seo_document_revisions WHERE key='shipping') AS shipping,
      (SELECT revision FROM seo_document_revisions WHERE key='snapshot:commerce') AS commerce,
      (SELECT revision FROM seo_document_revisions WHERE key='snapshot:home') AS home,
      (SELECT group_concat(id, ',') FROM (
        SELECT l.id AS id FROM price_lists l JOIN sales_channels c ON c.id=l.channel_id
          WHERE c.code='website' AND c.status='active' AND l.status='active'
          AND (l.starts_at IS NULL OR l.starts_at<=COALESCE(?1,strftime('%Y-%m-%dT%H:%M:%fZ','now')))
          AND (l.ends_at IS NULL OR l.ends_at>COALESCE(?1,strftime('%Y-%m-%dT%H:%M:%fZ','now'))) ORDER BY l.id
      )) AS active_lists,
      EXISTS(SELECT 1 FROM promotions p WHERE p.id='promotion_website_volume_2' AND p.status='active'
        AND (p.starts_at IS NULL OR p.starts_at<=COALESCE(?1,strftime('%Y-%m-%dT%H:%M:%fZ','now')))
        AND (p.ends_at IS NULL OR p.ends_at>COALESCE(?1,strftime('%Y-%m-%dT%H:%M:%fZ','now')))) AS active_promotion`,
    )
    .bind(asOf ?? null)
    .first<{
      catalog: number | null;
      shipping: number | null;
      commerce: number | null;
      home: number | null;
      active_lists: string | null;
      active_promotion: number;
    }>();
  // When the additive migration has not yet been applied or D1 is unavailable, the
  // caller must use the authoritative renderer, not an older cached document.
  if (row?.catalog == null || row.commerce == null || row.home == null) {
    throw new Error("Public snapshot revisions are unavailable");
  }
  return JSON.stringify([
    row.catalog,
    row.shipping ?? 0,
    row.commerce,
    kind === "home" ? row.home : 0,
    row.active_lists ?? "",
    row.active_promotion,
  ]);
}

// Cache writes are optional. The Free plan allows 1000 KV writes/day for the
// account; reserve at most 200 for shared HTML/XML snapshots using a UTC counter.
export async function claimStorefrontSnapshotWrite(db: D1Database): Promise<boolean> {
  const row = await db
    .prepare(
      `INSERT INTO storefront_snapshot_budget(id,utc_day,writes) VALUES(1,date('now'),1)
     ON CONFLICT(id) DO UPDATE SET utc_day=excluded.utc_day,
       writes=CASE WHEN storefront_snapshot_budget.utc_day=excluded.utc_day THEN storefront_snapshot_budget.writes+1 ELSE 1 END
     WHERE storefront_snapshot_budget.utc_day!=excluded.utc_day OR storefront_snapshot_budget.writes<200
     RETURNING writes`,
    )
    .first<{ writes: number }>();
  return row != null;
}
