import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { expect, it } from "vitest";
import { listPublicCatalog } from "./catalog.repository";
import { renderGoogleMerchantFeed } from "@/lib/google-merchant-feed";
import { renderTextSitemap } from "@/lib/seo-sitemap";
import { renderLlmsTxt } from "@/lib/seo-llms";

it("withdraws the replaced previews from public discovery while preserving commerce records", async () => {
  const sql = new DatabaseSync(":memory:");
  const migrations = "cloudflare/d1/migrations/";
  const files = readdirSync(migrations)
    .filter((file) => file.endsWith(".sql"))
    .sort();
  try {
    for (const file of files.filter((file) => file < "0019"))
      sql.exec(readFileSync(migrations + file, "utf8"));
    for (const seed of [
      "0001_music_boxes.sql",
      "0002_vinted_catalog.sql",
      "0003_vinted_prices.sql",
    ])
      sql.exec(readFileSync("cloudflare/d1/seed/" + seed, "utf8"));
    for (const file of files.filter((file) => file >= "0019" && file < "0155"))
      sql.exec(readFileSync(migrations + file, "utf8"));
    const db = {
      prepare(query: string) {
        return {
          async all() {
            return { results: sql.prepare(query).all() };
          },
        };
      },
    } as unknown as D1Database;
    const old = ["lotr-rings", "pirates"];
    const catalogBefore = await listPublicCatalog(db);
    expect(catalogBefore.filter((product) => old.includes(product.slug))).toHaveLength(2);
    const inventory = sql.prepare("SELECT * FROM inventory_levels ORDER BY id").all();
    const variants = sql.prepare("SELECT * FROM product_variants ORDER BY id").all();
    sql.exec(readFileSync(migrations + "0155_archive_replaced_collection_previews.sql", "utf8"));
    const catalogAfter = await listPublicCatalog(db);
    expect(catalogAfter.map((product) => product.slug)).toEqual(
      catalogBefore.filter((product) => !old.includes(product.slug)).map((product) => product.slug),
    );
    for (const document of [
      renderTextSitemap(catalogAfter),
      renderLlmsTxt(catalogAfter),
      renderGoogleMerchantFeed(catalogAfter),
    ]) {
      expect(document).not.toContain("/en/music-box/one-ring");
      expect(document).not.toContain("/en/music-box/piratii-din-caraibe");
      expect(document).not.toContain("/produs-cutiuta-muzicala-one-ring");
      expect(document).not.toContain("/produs-cutiuta-muzicala-piratii-din-caraibe");
    }
    expect(
      sql.prepare("SELECT status FROM products WHERE slug IN('lotr-rings','pirates')").all(),
    ).toEqual([{ status: "archived" }, { status: "archived" }]);
    expect(sql.prepare("SELECT * FROM inventory_levels ORDER BY id").all()).toEqual(inventory);
    expect(sql.prepare("SELECT * FROM product_variants ORDER BY id").all()).toEqual(variants);
    expect(sql.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  } finally {
    sql.close();
  }
}, 30000);
