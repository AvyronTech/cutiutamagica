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
