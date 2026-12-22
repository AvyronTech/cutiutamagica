import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  requestSeoHealthScan,
  processSeoCheck,
  scheduleSeoHealth,
  probeSeoTarget,
} from "./services/seo-health-monitor";
import {
  storefrontRevision,
  storefrontSnapshotRevision,
  claimStorefrontSnapshotWrite,
} from "./seo-document-revisions";
import { listPublicCatalog } from "./db/catalog.repository";
import { checkoutSubtotal } from "./db/order.repository";
import { catalogProducts } from "@/lib/catalog-products";
import { productOffer } from "@/lib/commerce-structured-data";
import { renderGoogleMerchantFeed } from "@/lib/google-merchant-feed";
import { renderStorefrontDocument } from "./storefront-document-cache";
import { sitemapEntries } from "@/lib/seo-sitemap";
import type { SeoCheckMessage } from "./queue/seo-check-message";
let sqlite: DatabaseSync;
let queued: SeoCheckMessage[];
class Statement {
  private args: Record<string, SQLInputValue> = {};
  constructor(private sql: string) {}
  bind(...args: SQLInputValue[]) {
    this.args = Object.fromEntries(args.map((v, i) => [`?${i + 1}`, v]));
    return this;
  }
  async first() {
    return sqlite.prepare(this.sql).get(this.args) ?? null;
  }
  async all() {
    return { results: sqlite.prepare(this.sql).all(this.args) };
  }
  async run() {
    return this.execute();
  }
  execute() {
    const q = sqlite.prepare(this.sql);
    if (q.columns().length)
      return { results: q.all(this.args), meta: { changes: 0 }, success: true };
    const r = q.run(this.args);
    return { results: [], meta: { changes: Number(r.changes) }, success: true };
  }
}
function env() {
  return {
    APP_ENV: "production",
    PUBLIC_SITE_URL: "https://cutiutamagica.eu",
    DB: {
      prepare: (sql: string) => new Statement(sql),
      async batch(statements: Statement[]) {
        sqlite.exec("BEGIN");
        try {
          const result = statements.map((s) => s.execute());
          sqlite.exec("COMMIT");
          return result;
        } catch (e) {
          sqlite.exec("ROLLBACK");
          throw e;
        }
      },
    },
    COMMERCE_EVENTS: {
      sendBatch: vi.fn(async (batch: { body: SeoCheckMessage }[]) => {
        queued.push(...batch.map((m) => m.body));
      }),
    },
  } as unknown as Env;
}
beforeEach(() => {
  sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys=ON");
  queued = [];
  const dir = "cloudflare/d1/migrations/",
    files = readdirSync(dir)
      .filter((f) => f.endsWith(".sql"))
      .sort();
  for (const f of files.filter((f) => f.slice(0, 4) < "0019"))
    sqlite.exec(readFileSync(dir + f, "utf8"));
  for (const f of ["0001_music_boxes.sql", "0002_vinted_catalog.sql", "0003_vinted_prices.sql"])
    sqlite.exec(readFileSync("cloudflare/d1/seed/" + f, "utf8"));
  for (const f of files.filter((f) => f.slice(0, 4) >= "0019"))
    sqlite.exec(readFileSync(dir + f, "utf8"));
});
afterEach(() => {
  sqlite.close();
  vi.useRealTimers();
});
const html = (canonical: string) =>
  new Response(
    `<!doctype html><html lang="ro"><head><title>Catalog</title><link rel="canonical" href="${canonical}"><meta name="description" content="Catalog de cutiuțe"><meta property="og:image" content="https://cutiutamagica.eu/icon-192.png"><meta property="og:title" content="Catalog"><meta property="og:url" content="https://cutiutamagica.eu/produse"></head><body><main><h1>Cutiuțe muzicale</h1><p>Descoperă colecția de cutiuțe muzicale din lemn și melodii de poveste.</p><a href="/livrare">Livrare</a></main></body></html>`,
    { headers: { "content-type": "text/html" } },
  );
describe("SEO monitor and revision integration", () => {
  it("invalidates shared snapshots for public commerce, vote, media and scheduled offer changes", async () => {
    const db = env().DB;
    const read = (kind: "home" | "commerce" | "discovery") =>
      storefrontSnapshotRevision(db, "/", kind);
    const before = await Promise.all([read("home"), read("commerce"), read("discovery")]);
    sqlite.exec(
      "UPDATE studio_materials SET on_hand=on_hand+1 WHERE id='extra-body-falling-in-love'",
    );
    const afterStock = await Promise.all([read("home"), read("commerce"), read("discovery")]);
    expect(afterStock.every((v, i) => v !== before[i])).toBe(true);
    sqlite.exec(
      "UPDATE magic_vote_candidates SET archived_votes=archived_votes+1 WHERE id=(SELECT id FROM magic_vote_candidates LIMIT 1)",
    );
    expect(await read("home")).not.toBe(afterStock[0]);
    expect(await read("commerce")).toBe(afterStock[1]);
    sqlite.exec(
      "UPDATE product_media SET marketing_approved=1-marketing_approved WHERE id=(SELECT id FROM product_media LIMIT 1)",
    );
    expect(await read("commerce")).not.toBe(afterStock[1]);
  });
  it("changes the snapshot key at a scheduled website price transition without a database write", async () => {
    const db = env().DB;
    sqlite.exec(
      "UPDATE price_lists SET starts_at='2030-01-02T00:00:00.000Z',ends_at=NULL WHERE channel_id='channel_website' AND status='active'",
    );
    const revision = () =>
      sqlite
        .prepare("SELECT revision FROM seo_document_revisions WHERE key='snapshot:commerce'")
        .get();
    const initial = revision();
    const before = await storefrontSnapshotRevision(
      db,
      "/produse",
      "commerce",
      "2030-01-01T23:59:59.999Z",
    );
    const after = await storefrontSnapshotRevision(
      db,
      "/produse",
      "commerce",
      "2030-01-02T00:00:00.000Z",
    );
    expect(after).not.toBe(before);
    expect(revision()).toEqual(initial);
  });
  it("limits shared KV snapshot writes atomically and resets the allowance by UTC day", async () => {
    const db = env().DB;
    expect(await claimStorefrontSnapshotWrite(db)).toBe(true);
    sqlite.exec("UPDATE storefront_snapshot_budget SET writes=199 WHERE id=1");
    expect(await claimStorefrontSnapshotWrite(db)).toBe(true);
    expect(await claimStorefrontSnapshotWrite(db)).toBe(false);
    sqlite.exec("UPDATE storefront_snapshot_budget SET utc_day='2000-01-01' WHERE id=1");
    expect(await claimStorefrontSnapshotWrite(db)).toBe(true);
    expect(
      sqlite.prepare("SELECT writes FROM storefront_snapshot_budget WHERE id=1").get(),
    ).toMatchObject({ writes: 1 });
  });
  it("tracks only genuine commercial mutations, with per-product isolation", async () => {
    const bindings = env();
    const path = "/produs-cutiuta-muzicala-pisicuta-si-luna",
      other = "/produs-cutiuta-muzicala-harry-potter-hedwig";
    const initial = await storefrontRevision(bindings.DB, path),
      otherInitial = await storefrontRevision(bindings.DB, other),
      catalogInitial = await storefrontRevision(bindings.DB, "/produse");
    sqlite.exec(
      "UPDATE price_list_items SET price_bani=price_bani WHERE variant_id IN (SELECT id FROM product_variants WHERE product_id='product_kitten')",
    );
    expect(await storefrontRevision(bindings.DB, path)).toBe(initial);
    sqlite.exec(
      "UPDATE price_list_items SET price_bani=price_bani-1 WHERE variant_id IN (SELECT id FROM product_variants WHERE product_id='product_kitten')",
    );
    expect(await storefrontRevision(bindings.DB, path)).not.toBe(initial);
    expect(await storefrontRevision(bindings.DB, other)).toBe(otherInitial);
    expect(await storefrontRevision(bindings.DB, "/produse")).not.toBe(catalogInitial);
  });
  it("keeps the same offer across sale, sold-out stock, price change and restocking with a warmed document cache", async () => {
    const db = env().DB;
    const path = "/produs-cutiuta-muzicala-falling-in-love";
    const url = "https://cutiutamagica.eu" + path;
    const variant = "variant_falling_in_love_standard";
    const stock = (quantity: number) =>
      sqlite
        .prepare(
          "UPDATE inventory_levels SET on_hand_quantity=?,reserved_quantity=0,safety_stock_quantity=0 WHERE variant_id=?",
        )
        .run(quantity, variant);
    const entries = new Map<string, Response>();
    vi.stubGlobal("caches", {
      open: async () => ({
        match: async (req: Request) => entries.get(req.url)?.clone(),
        put: async (req: Request, response: Response) => entries.set(req.url, response),
      }),
    });
    const context = { waitUntil: vi.fn() } as unknown as ExecutionContext;
    const render = async () => {
      const p = catalogProducts(await listPublicCatalog(db)).find(
        (p) => p.id === "falling-in-love",
      )!;
      return new Response(JSON.stringify(productOffer(p, url, null)), {
        headers: { "content-type": "text/html" },
      });
    };
    const cached = () =>
      renderStorefrontDocument(new Request(url), "test-release", render, context, (p) =>
        storefrontRevision(db, p),
      );
    const check = async (quantity: number, price: number, inStock: boolean) => {
      stock(quantity);
      const catalog = await listPublicCatalog(db);
      const p = catalog.find((p) => p.slug === "falling-in-love")!;
      expect(p).toMatchObject({
        sku: "CM-FALLING-IN-LOVE",
        offerListed: true,
        price,
        availability: inStock ? "available" : "out_of_stock",
      });
      const item = renderGoogleMerchantFeed(catalog).match(
        /<item>(?:(?!<item>)[\s\S])*?<g:id>CM-FALLING-IN-LOVE<\/g:id>[\s\S]*?<\/item>/,
      )?.[0];
      expect(item).toContain(
        `<g:availability>${inStock ? "in_stock" : "out_of_stock"}</g:availability>`,
      );
      expect(item).toContain(url);
      expect(item).toContain(`${price.toFixed(2)} RON`);
      expect(sitemapEntries(catalog).map((p) => p.path)).toContain(path);
      const response = await cached();
      expect(response.headers.get("x-storefront-cache")).toBe("MISS");
      expect(await response.json()).toMatchObject({
        price: String(price),
        priceCurrency: "RON",
        availability: `https://schema.org/${inStock ? "InStock" : "OutOfStock"}`,
        url,
      });
      expect((await cached()).headers.get("x-storefront-cache")).toBe("HIT");
      const quote = checkoutSubtotal(db, [{ productId: "falling-in-love", quantity: 1 }]);
      if (inStock) expect(await quote).toBe(price * 100);
      else await expect(quote).rejects.toThrow("Un produs nu mai este disponibil");
    };
    try {
      await check(1, 119, true);
      await check(0, 119, false);
      sqlite.exec(
        "UPDATE price_list_items SET price_bani=11700 WHERE variant_id='variant_falling_in_love_standard'",
      );
      await check(0, 117, false);
      await check(1, 117, true);
      sqlite.exec(
        "UPDATE products SET storefront_state='out_of_stock' WHERE slug='falling-in-love'; UPDATE channel_listings SET status='paused' WHERE variant_id='variant_falling_in_love_standard' AND channel_id='channel_website';",
      );
      await check(1, 117, false);
      sqlite.exec("UPDATE products SET storefront_state='available' WHERE slug='falling-in-love'");
      const paused = (await listPublicCatalog(db)).find((p) => p.slug === "falling-in-love")!;
      expect(paused.offerListed).toBe(false);
      expect(renderGoogleMerchantFeed([paused])).not.toContain("CM-FALLING-IN-LOVE");
      sqlite.exec(
        "UPDATE channel_listings SET status='active' WHERE variant_id='variant_falling_in_love_standard' AND channel_id='channel_website'",
      );
      sqlite.exec("UPDATE products SET status='archived' WHERE slug='falling-in-love'");
      const retired = await listPublicCatalog(db);
      expect(renderGoogleMerchantFeed(retired)).not.toContain("CM-FALLING-IN-LOVE");
      expect(sitemapEntries(retired).map((p) => p.path)).not.toContain(path);
      await expect(
        checkoutSubtotal(db, [{ productId: "falling-in-love", quantity: 1 }]),
      ).rejects.toThrow("Un produs nu mai este disponibil");
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("invalidates a product and the catalog when a melody is changed", async () => {
    const db = env().DB,
      path = "/produs-cutiuta-muzicala-pisicuta-si-luna";

    sqlite.exec(`INSERT INTO product_media(id,product_id,media_type,source_url,title,usage_type) VALUES('qa-recording','product_kitten','audio','/qa-original.wav','Original recording','audio');
      INSERT INTO product_audio_config(product_id,media_id,display_name) VALUES('product_kitten','qa-recording','You Are My Sunshine');`);
    const before = (await listPublicCatalog(db)).find((p) => p.slug === "kitten")!;
    expect(before.melody).toBe("You Are My Sunshine");
    const old = await storefrontRevision(db, path),
      list = await storefrontRevision(db, "/melodii");
    sqlite.exec(
      "UPDATE product_audio_config SET display_name='QA melody title' WHERE product_id='product_kitten'",
    );
    expect(await storefrontRevision(db, path)).not.toBe(old);
    expect(await storefrontRevision(db, "/melodii")).not.toBe(list);
    expect((await listPublicCatalog(db)).find((p) => p.slug === "kitten")?.melody).toBe(
      "QA melody title",
    );
    expect(
      sqlite
        .prepare("SELECT media_id FROM product_audio_config WHERE product_id='product_kitten'")
        .get()?.media_id,
    ).toBe("qa-recording");
  });
  it("claims small batches, deduplicates messages and resolves a finding only after a real recheck", async () => {
    const now = Math.floor(Date.now() / 1000),
      bindings = env();
    expect(await requestSeoHealthScan(bindings, "/produse", now)).toMatchObject({ queued: 1 });
    const message = queued[0];
    expect(message.path).toBe("/produse");
    const bad = vi.fn(async () =>
      html("https://cutiutamagica.eu/wrong"),
    ) as unknown as typeof fetch;
    await processSeoCheck(bindings, message, now, bad);
    await processSeoCheck(bindings, message, now, bad);
    expect(bad).toHaveBeenCalledOnce();
    expect(
      sqlite
        .prepare(
          "SELECT resolved_at FROM seo_health_issues WHERE path='/produse' AND code='canonical'",
        )
        .get(),
    ).toMatchObject({ resolved_at: null });
    expect(await requestSeoHealthScan(bindings, "/produse", now + 61)).toMatchObject({ queued: 1 });
    const good = vi.fn(async () =>
      html("https://cutiutamagica.eu/produse"),
    ) as unknown as typeof fetch;
    await processSeoCheck(bindings, queued[1], now + 61, good);
    expect(
      sqlite
        .prepare(
          "SELECT resolved_at FROM seo_health_issues WHERE path='/produse' AND code='canonical'",
        )
        .get()?.resolved_at,
    ).not.toBeNull();
    expect(await scheduleSeoHealth(bindings, now + 61)).toBeLessThanOrEqual(8);
  });
  it("rejects an arbitrary external or protocol-relative probe without fetching", async () => {
    const fetcher = vi.fn() as unknown as typeof fetch;
    await expect(
      probeSeoTarget(env(), { path: "//example.com/a", kind: "page", expected: {} }, fetcher),
    ).rejects.toThrow("Invalid SEO probe target");
    expect(fetcher).not.toHaveBeenCalled();
  });
});
