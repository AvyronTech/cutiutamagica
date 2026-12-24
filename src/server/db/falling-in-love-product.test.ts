import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { listPublicCatalog } from "./catalog.repository";
import { catalogProducts } from "@/lib/catalog-products";
import { filterCatalog } from "@/lib/catalog-filters";
import { collectionProducts } from "@/lib/collections";
import { productPath, productIdFromPublicSlug } from "@/lib/product-url";
import { renderGoogleMerchantFeed } from "@/lib/google-merchant-feed";
import { renderProductSitemap } from "@/lib/seo-sitemap";
import { renderLlmsTxt } from "@/lib/seo-llms";
import storeEnglish from "@/i18n/en.json";
import { productSelectionPrice } from "@/lib/product-price";

const slug = "falling-in-love";
const migration = "0145_falling_in_love_product.sql";
const migrationDir = "cloudflare/d1/migrations/";
let sql: DatabaseSync;
async function catalog() {
  const db = {
    prepare(query: string) {
      return {
        async all() {
          return { results: sql.prepare(query).all() };
        },
      };
    },
  } as unknown as D1Database;
  return listPublicCatalog(db);
}
beforeAll(() => {
  sql = new DatabaseSync(":memory:");
  const migrations = readdirSync(migrationDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();
  for (const file of migrations.filter((file) => file < "0019"))
    sql.exec(readFileSync(migrationDir + file, "utf8"));
  for (const file of ["0001_music_boxes.sql", "0002_vinted_catalog.sql", "0003_vinted_prices.sql"])
    sql.exec(readFileSync("cloudflare/d1/seed/" + file, "utf8"));
  for (const file of migrations.filter((file) => file >= "0019"))
    sql.exec(readFileSync(migrationDir + file, "utf8"));
});
afterAll(() => sql?.close());

describe("Can’t Help Falling in Love launch", () => {
  it("marks generated Merchant feed photographs and copy with verified provenance", async () => {
    const product = (await catalog()).find((p) => p.slug === slug)!;
    const feed = renderGoogleMerchantFeed([product]);
    expect(feed).toContain(
      "<g:digital_source_type>trained_algorithmic_media</g:digital_source_type>",
    );
    for (const name of ["card", "1", "3", "5", "6"]) {
      const image = readFileSync(`public/produse/falling-in-love/${name}.webp`);
      expect(image.includes(Buffer.from("trainedAlgorithmicMedia"))).toBe(true);
      const record = sql
        .prepare("SELECT checksum_sha256 FROM product_media WHERE id=?")
        .get(`media_falling_in_love_${name}`);
      expect(record?.checksum_sha256).toBe(createHash("sha256").update(image).digest("hex"));
    }
  });

  it("publishes authoritative catalog, inventory and reference price with generated internal codes", async () => {
    const products = await catalog();
    const product = products.find((p) => p.slug === slug)!;
    expect(product).toMatchObject({
      sku: "CM-FALLING-IN-LOVE",
      availability: "available",
      collection: "emotion",
      price: 119,
      originalPrice: 145,
      gtin: null,
      mpn: null,
      purchaseLimit: 5,
    });
    expect(product.discovery?.fitReasons).toHaveLength(6);
    expect(product.editorial?.story).toBeTruthy();
    expect(collectionProducts(catalogProducts(products), "emotion").map((p) => p.id)).toContain(
      slug,
    );
    for (const q of [
      "can't help falling in love",
      "cant help falling in love",
      "cutiuta muzicala romantica",
      "anniversary gift for couples",
    ])
      expect(
        filterCatalog(catalogProducts(products), { q, collection: "emotion" }).map((p) => p.id),
      ).toContain(slug);
    expect(productSelectionPrice(catalogProducts([product])[0], 1, null)).toMatchObject({
      currentBani: 11900,
      savingsBani: 2600,
    });
    expect(
      sql
        .prepare(
          "SELECT on_hand_quantity,reserved_quantity FROM inventory_levels WHERE variant_id='variant_falling_in_love_standard'",
        )
        .get(),
    ).toEqual({ on_hand_quantity: 10, reserved_quantity: 0 });
    expect(
      sql
        .prepare(
          "SELECT code FROM product_internal_codes WHERE product_id='product_falling_in_love'",
        )
        .get()?.code,
    ).toMatch(/^CM-P-\d{6}$/);
    expect(
      sql
        .prepare(
          "SELECT code FROM variant_merchant_codes WHERE variant_id='variant_falling_in_love_standard'",
        )
        .get()?.code,
    ).toMatch(/^CM-R-\d{6}$/);
    expect(
      sql
        .prepare(
          "SELECT public_enabled,media_id,status FROM product_audio_config WHERE product_id='product_falling_in_love'",
        )
        .get(),
    ).toEqual({ public_enabled: 1, media_id: "audio_falling_in_love_0166", status: "active" });
  });
  it("keeps the existing media slot order and complete translations, with no nonexistent media", async () => {
    const product = (await catalog()).find((p) => p.slug === slug)!;
    expect(product.gallery.map((g) => g.src)).toEqual(
      ["card", "1", "2", "3", "4", "5", "6", "7"].map(
        (name) => `/produse/falling-in-love/${name}.webp`,
      ),
    );
    const dictionary = storeEnglish as Record<string, string>;
    for (const text of [
      product.name,
      product.description,
      product.story,
      product.tagline,
      product.seoTitle,
      product.seoDescription,
      ...product.details,
      ...product.gallery.map((g) => g.label),
      ...Object.values(product.editorial!),
      product.discovery!.intro,
      product.discovery!.audience,
      ...product.discovery!.occasions,
      ...product.discovery!.moments,
      ...product.discovery!.fitReasons!,
    ])
      expect(dictionary[text], text).toBeTruthy();
    for (const g of product.gallery) {
      const base = "public" + g.src.slice(0, -5);
      for (const suffix of [".webp", ".avif", "@2x.avif", "@2x.webp", "-thumb.webp"])
        expect(existsSync(base + suffix)).toBe(true);
    }
    expect(
      existsSync("public/partajare/produs-cutiuta-muzicala-cant-help-falling-in-love.jpg"),
    ).toBe(true);
  });
  it("uses canonical bilingual URLs, actual merchant pricing and stable SEO when stock is exhausted", async () => {
    const products = await catalog();
    const product = products.find((p) => p.slug === slug)!;
    const path = productPath(slug);
    expect(path).toBe("/produs-cutiuta-muzicala-falling-in-love");
    expect(productIdFromPublicSlug("falling-in-love")).toBe(slug);
    const feed = renderGoogleMerchantFeed([product]);
    expect(feed).toContain("<g:id>CM-FALLING-IN-LOVE</g:id>");
    expect(feed).toContain("<g:price>145.00 RON</g:price>");
    expect(feed).toContain("<g:sale_price>119.00 RON</g:sale_price>");
    expect(feed).toContain("<g:identifier_exists>no</g:identifier_exists>");
    expect(renderProductSitemap(products)).toContain(path);
    expect(renderLlmsTxt(products)).toContain("/en/music-box/falling-in-love");
    sql.exec(
      "UPDATE inventory_levels SET on_hand_quantity=0 WHERE variant_id='variant_falling_in_love_standard'",
    );
    try {
      const updated = await catalog();
      expect(updated.find((p) => p.slug === slug)?.availability).toBe("out_of_stock");
      expect(renderProductSitemap(updated)).toContain(path);
      const soldOut = renderGoogleMerchantFeed(updated.filter((p) => p.slug === slug));
      expect(soldOut).toContain("<g:id>CM-FALLING-IN-LOVE</g:id>");
      expect(soldOut).toContain("<g:availability>out_of_stock</g:availability>");
      expect(soldOut).toContain("<g:sale_price>119.00 RON</g:sale_price>");
      sql.exec(readFileSync(migrationDir + migration, "utf8"));
      expect(
        sql
          .prepare(
            "SELECT on_hand_quantity FROM inventory_levels WHERE variant_id='variant_falling_in_love_standard'",
          )
          .get()?.on_hand_quantity,
      ).toBe(0);
      expect(
        sql
          .prepare(
            "SELECT COUNT(*) AS n FROM inventory_movements WHERE variant_id='variant_falling_in_love_standard'",
          )
          .get()?.n,
      ).toBe(1);
      expect(
        sql
          .prepare(
            "SELECT COUNT(*) AS n FROM product_media WHERE product_id='product_falling_in_love' AND media_type='image'",
          )
          .get()?.n,
      ).toBe(10);
      expect(sql.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    } finally {
      sql.exec(
        "UPDATE inventory_levels SET on_hand_quantity=10 WHERE variant_id='variant_falling_in_love_standard'",
      );
    }
  });
});
