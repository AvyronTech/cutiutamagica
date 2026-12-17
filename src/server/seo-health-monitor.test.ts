import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  requestSeoHealthScan,
  processSeoCheck,
  scheduleSeoHealth,
  probeSeoTarget,
} from "./services/seo-health-monitor";
import { storefrontRevision } from "./seo-document-revisions";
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
