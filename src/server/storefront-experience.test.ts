import { handleAdminProductExperienceApi } from "./api/admin-product-experience";
import { handleStorefrontDesign } from "./api/storefront-design";
import { handleSalesWorkbench, googleCatalogFeed } from "./api/sales-workbench";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { listPublicCatalog } from "./db/catalog.repository";
import { catalogProducts } from "@/lib/catalog-products";
import { collectionProducts } from "@/lib/collections";
import { isAvailable } from "@/data/products";
import { createWebsiteOrder } from "./db/order.repository";
import type { WebsiteOrderInput } from "@/lib/order-contracts";
import { handleAdminInventory } from "./api/admin-inventory";
import { handleProductInterest } from "./api/product-interest";
import { handleAdminMediaApi } from "./api/admin-media";
import { handleAdminProductApi } from "./api/admin-product";
import { handleProductTechnicalSheet } from "./api/product-technical-sheet";
import { getPublicProductExperience, publicProductAudio } from "./api/product-experience";
import { encodeAudioClip } from "@/lib/audio-clip";
import { englishPaths } from "@/lib/store-languages";
import { editorialArticles } from "@/data/editorial-articles";
import { giftGuides } from "@/data/gift-guides";
vi.mock("@/lib/admin-auth", () => ({
  authenticateAdminRequest: vi.fn(async () => ({
    id: "test-admin",
    email: "test@example.test",
    permissions: ["catalog.read", "catalog.write", "orders.read"],
  })),
}));
let sqlite: DatabaseSync;
class Statement {
  private args: Record<string, SQLInputValue> = {};
  constructor(private sql: string) {}
  bind(...args: SQLInputValue[]) {
    this.args = Object.fromEntries(args.map((v, i) => [`?${i + 1}`, v]));
    return this;
  }
  execute() {
    const q = sqlite.prepare(this.sql);
    const result = q.run(this.args);
    return { success: true, meta: { changes: Number(result.changes) } };
  }
  async run() {
    return this.execute();
  }
  async all() {
    return { results: sqlite.prepare(this.sql).all(this.args) };
  }
  async first() {
    return sqlite.prepare(this.sql).get(this.args) ?? null;
  }
}
function bindings() {
  const cache = new Map<string, string>();
  return {
    DB: {
      prepare: (sql: string) => new Statement(sql),
      async batch(statements: Statement[]) {
        sqlite.exec("BEGIN");
        try {
          const results = statements.map((s) => s.execute());
          sqlite.exec("COMMIT");
          return results;
        } catch (e) {
          sqlite.exec("ROLLBACK");
          throw e;
        }
      },
    },
    CACHE: {
      async get(k: string) {
        return cache.get(k) ?? null;
      },
      async put(k: string, v: string) {
        cache.set(k, v);
      },
      async delete(k: string) {
        cache.delete(k);
      },
    },
    MEDIA: {
      async put(_key: string, body: ReadableStream) {
        return { size: (await new Response(body).arrayBuffer()).byteLength };
      },
      async delete() {},
    },
  } as unknown as Env;
}
function productId(slug = "hp-keeper") {
  return String(sqlite.prepare("SELECT id FROM products WHERE slug=?").get(slug)!.id);
}
function patch(path: string, body: unknown) {
  return new Request(`https://test.local${path}`, {
    method: "PATCH",
    headers: { origin: "https://test.local", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}
const migrations = resolve("cloudflare/d1/migrations");
function migrate() {
  for (const file of readdirSync(migrations)
    .sort()
    .filter((f) => f.endsWith(".sql") && f.slice(0, 4) < "0019"))
    sqlite.exec(readFileSync(resolve(migrations, file), "utf8"));
}
function seed() {
  for (const file of ["0001_music_boxes.sql", "0002_vinted_catalog.sql", "0003_vinted_prices.sql"])
    sqlite.exec(readFileSync(resolve("cloudflare/d1/seed", file), "utf8"));
}
function catalog() {
  const db = {
    prepare(sql: string) {
      return {
        async all() {
          return { results: sqlite.prepare(sql).all() };
        },
      };
    },
  } as unknown as D1Database;
  return listPublicCatalog(db);
}
beforeEach(() => {
  // Node lacks this Worker primitive; real R2 behavior is tested in media-storage-runtime.test.ts.
  vi.stubGlobal(
    "FixedLengthStream",
    class extends TransformStream<Uint8Array, Uint8Array> {
      constructor() {
        super();
      }
    },
  );
  sqlite = new DatabaseSync(":memory:");
  migrate();
  seed();
  sqlite.exec(
    "INSERT INTO admin_users(id,external_subject,email) VALUES('test-admin','test-admin','test@example.test')",
  );
  sqlite.exec(readFileSync(resolve(migrations, "0019_storefront_experience.sql"), "utf8"));
  sqlite.exec(
    readFileSync(resolve(migrations, "0020_preserve_custom_storefront_media.sql"), "utf8"),
  );
  sqlite.exec(readFileSync(resolve(migrations, "0021_website_stock_reservations.sql"), "utf8"));
  sqlite.exec(readFileSync(resolve(migrations, "0022_product_worlds_and_messages.sql"), "utf8"));
  sqlite.exec(readFileSync(resolve(migrations, "0023_sales_workbench.sql"), "utf8"));
  sqlite.exec(readFileSync(resolve(migrations, "0024_checkout_foundation.sql"), "utf8"));
  sqlite.exec(readFileSync(resolve(migrations, "0025_about_scene_audio.sql"), "utf8"));
  sqlite.exec(readFileSync(resolve(migrations, "0026_hero_welcome_messages.sql"), "utf8"));
  sqlite.exec(readFileSync(resolve(migrations, "0027_chat_left_center.sql"), "utf8"));
  sqlite.exec(readFileSync(resolve(migrations, "0028_romanian_catalog_copy.sql"), "utf8"));
  sqlite.exec(readFileSync(resolve(migrations, "0029_product_discovery_seo.sql"), "utf8"));
});
afterEach(() => {
  sqlite.close();
  vi.unstubAllGlobals();
});
describe("storefront and dashboard share one catalog", () => {
  it("restores untouched collection placements after a late seed without changing admin choices", () => {
    sqlite.exec(
      "UPDATE products SET landing_collection='story',landing_order=0 WHERE slug IN ('sunshine','kitten','halloween','starwars-dad')",
    );
    sqlite.exec(
      "UPDATE products SET name='Cutiuta Muzicala You Are My Sunshine cu Manivela',tagline='Uneori, cele mai frumoase amintiri incap intr-o cutiuta.' WHERE slug='sunshine'",
    );
    sqlite.exec(
      "INSERT INTO audit_log(id,action,entity_type,entity_id) SELECT 'admin-kitten-placement','product.update','product',id FROM products WHERE slug='kitten'",
    );
    const backfill = readFileSync(
      resolve(migrations, "0057_reconcile_storefront_collections.sql"),
      "utf8",
    );
    sqlite.exec(backfill);
    const placements = sqlite
      .prepare(
        "SELECT slug,landing_collection,landing_order FROM products WHERE slug IN ('sunshine','kitten','halloween','starwars-dad') ORDER BY slug",
      )
      .all();
    expect(placements).toEqual([
      { slug: "halloween", landing_collection: "dedicated", landing_order: 3 },
      { slug: "kitten", landing_collection: "story", landing_order: 0 },
      { slug: "starwars-dad", landing_collection: "dedicated", landing_order: 9 },
      { slug: "sunshine", landing_collection: "emotion", landing_order: 4 },
    ]);
    expect(sqlite.prepare("SELECT name,tagline FROM products WHERE slug='sunshine'").get()).toEqual(
      {
        name: "Cutiuță Muzicală „You Are My Sunshine” cu Manivelă",
        tagline: "Uneori, cele mai frumoase amintiri încap într-o cutiuță.",
      },
    );
    sqlite.exec(backfill);
    expect(
      sqlite
        .prepare(
          "SELECT slug,landing_collection,landing_order FROM products WHERE slug IN ('sunshine','kitten','halloween','starwars-dad') ORDER BY slug",
        )
        .all(),
    ).toEqual(placements);
  });
  it("saves an EAN with provenance, preserves verification on unchanged saves and rejects stale edits", async () => {
    for (const file of readdirSync(migrations)
      .filter((name) => name.endsWith(".sql") && name.slice(0, 4) > "0029")
      .sort())
      sqlite.exec(readFileSync(resolve(migrations, file), "utf8"));
    const env = bindings();
    const id = productId();
    const path = `/api/v1/admin/products/${id}/technical-sheet`;
    const initial = (
      (await (await handleProductTechnicalSheet(
        new Request(`https://test.local${path}`),
        env,
      ))!.json()) as {
        data: {
          variant: { id: string; version: number };
          barcodeTestSamples: { ean13_sample: string; ean8_sample: string };
        };
      }
    ).data;
    expect(initial.barcodeTestSamples).toMatchObject({
      ean13_sample: "4641770966880",
      ean8_sample: "31705806",
    });
    expect(
      sqlite.prepare("SELECT COUNT(*) AS count FROM product_barcode_test_samples").get(),
    ).toMatchObject({ count: 5 });
    const body = {
      variantId: initial.variant.id,
      expectedVersion: initial.variant.version,
      eanGtin: "4006381333931",
      mpn: "MB-01",
      cost: 23.5,
      identifierSource: "supplier",
      sourceReference: "Document furnizor 1",
    };
    expect(
      (await handleProductTechnicalSheet(patch(path, { ...body, eanGtin: "4006381333932" }), env))!
        .status,
    ).toBe(400);
    for (const sample of [
      initial.barcodeTestSamples.ean13_sample,
      initial.barcodeTestSamples.ean8_sample,
    ]) {
      expect(
        (await handleProductTechnicalSheet(patch(path, { ...body, eanGtin: sample }), env))!.status,
      ).toBe(400);
      expect(() =>
        sqlite
          .prepare("UPDATE product_variants SET ean_gtin=? WHERE id=?")
          .run(sample, body.variantId),
      ).toThrow("test_only_gtin");
    }
    expect((await handleProductTechnicalSheet(patch(path, body), env))!.status).toBe(200);
    const source = sqlite
      .prepare(
        "SELECT identifier_value,source_reference,verification_status FROM product_identifier_sources WHERE variant_id=?",
      )
      .get(body.variantId)!;
    expect(source).toMatchObject({
      identifier_value: body.eanGtin,
      source_reference: body.sourceReference,
      verification_status: "pending",
    });
    const otherId = productId("halloween");
    const otherVariant = sqlite
      .prepare("SELECT id,version FROM product_variants WHERE product_id=?")
      .get(otherId)!;
    expect(
      (await handleProductTechnicalSheet(
        patch(`/api/v1/admin/products/${otherId}/technical-sheet`, {
          ...body,
          variantId: otherVariant.id,
          expectedVersion: otherVariant.version,
        }),
        env,
      ))!.status,
    ).toBe(409);
    sqlite
      .prepare(
        "UPDATE product_identifier_sources SET verification_status='verified' WHERE variant_id=?",
      )
      .run(body.variantId);
    expect(
      (await handleProductTechnicalSheet(
        patch(path, { ...body, expectedVersion: body.expectedVersion + 1 }),
        env,
      ))!.status,
    ).toBe(200);
    expect(
      sqlite
        .prepare("SELECT verification_status FROM product_identifier_sources WHERE variant_id=?")
        .get(body.variantId)!.verification_status,
    ).toBe("verified");
    const clear = { ...body, expectedVersion: body.expectedVersion + 2, eanGtin: "" };
    expect((await handleProductTechnicalSheet(patch(path, clear), env))!.status).toBe(400);
    expect(
      (await handleProductTechnicalSheet(
        patch(path, { ...clear, changeReason: "Codul de pe ambalaj a fost atribuit greșit." }),
        env,
      ))!.status,
    ).toBe(200);
    expect(
      sqlite.prepare("SELECT ean_gtin FROM product_variants WHERE id=?").get(body.variantId)!
        .ean_gtin,
    ).toBeNull();
    expect(
      sqlite
        .prepare(
          "SELECT metadata_json FROM product_identifier_history WHERE variant_id=? AND action='gtin_cleared' ORDER BY created_at DESC LIMIT 1",
        )
        .get(body.variantId)!.metadata_json,
    ).toContain("Codul de pe ambalaj");
    expect((await handleProductTechnicalSheet(patch(path, body), env))!.status).toBe(409);
  });
  it("moves the default chat left without changing its messages or enabled state", () => {
    const row = sqlite
      .prepare("SELECT position,enabled,welcome_message FROM chat_settings WHERE id='default'")
      .get()!;
    expect(row.position).toBe("left");
    expect(row.enabled).toBe(1);
    expect(String(row.welcome_message)).toContain("cutiuța potrivită");
  });
  it("corrects legacy SEO copy while preserving administrator edits on replay", () => {
    const rows = sqlite
      .prepare("SELECT seo_title,seo_description,short_description,brand FROM products")
      .all();
    expect(rows).toHaveLength(10);
    for (const row of rows) {
      expect(String(row.seo_title)).toMatch(/Cutiuț[ăa]/);
      expect(String(row.short_description)).toContain("muzicală");
      expect(row.brand).toBe("Cutiuța Magică");
    }
    sqlite
      .prepare("UPDATE products SET seo_title=? WHERE slug='hp-keeper'")
      .run("Colecția noastră · titlu personalizat");
    sqlite.exec(readFileSync(resolve(migrations, "0028_romanian_catalog_copy.sql"), "utf8"));
    expect(
      sqlite.prepare("SELECT seo_title FROM products WHERE slug='hp-keeper'").get()!.seo_title,
    ).toBe("Colecția noastră · titlu personalizat");
  });
  it("keeps current products in themed collections after retiring replaced previews", async () => {
    sqlite.exec(
      readFileSync(resolve(migrations, "0155_archive_replaced_collection_previews.sql"), "utf8"),
    );
    const products = catalogProducts(await catalog());
    expect(products).toHaveLength(8);
    expect(products.map((p) => p.id)).not.toContain("lotr-rings");
    expect(products.map((p) => p.id)).not.toContain("pirates");
    for (const product of products) {
      expect(product).not.toHaveProperty("stock");
      expect(product).not.toHaveProperty("onHand");
      expect(product).not.toHaveProperty("reserved");
      expect(product).not.toHaveProperty("safety");
    }
    expect(
      products
        .filter(isAvailable)
        .map((p) => p.id)
        .sort(),
    ).toEqual(["got-winter", "halloween", "hp-keeper", "kitten", "sunshine"]);
    expect(collectionProducts(products, "story").map((p) => p.id)).toEqual([
      "hp-keeper",
      "got-winter",
    ]);
    expect(collectionProducts(products, "emotion").map((p) => p.id)).toEqual(["sunshine"]);
    expect(
      collectionProducts(products, "dedicated")
        .map((p) => p.id)
        .sort(),
    ).toEqual(["halloween", "kitten"]);
    expect(products.filter((p) => !isAvailable(p))).toHaveLength(3);
    expect(products.find((p) => p.id === "hp-always")?.image).toBe(
      "/produse/archive/hp-always.webp",
    );
    for (const product of products) {
      expect(product.image).not.toMatch(/^\/media\/media_/);
      for (const image of product.gallery) expect(image.src).not.toMatch(/^\/media\/media_/);
    }
    for (const p of products)
      for (const image of p.gallery)
        if (image.src.startsWith("/produse/"))
          expect(existsSync(resolve("public", image.src.slice(1)))).toBe(true);
  });
  it("keeps approved social campaign images out of the storefront gallery", async () => {
    const halloweenId = productId("halloween");
    sqlite
      .prepare(
        `INSERT INTO product_media(
          id,product_id,media_type,r2_key,alt_text,mime_type,width,height,
          rights_status,usage_type,marketing_approved,public_access,status
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .run(
        "social_halloween_test",
        halloweenId,
        "image",
        "marketing/campaigns/test/feed.png",
        "Asset social aprobat",
        "image/png",
        1080,
        1350,
        "cleared",
        "social",
        1,
        1,
        "active",
      );

    const halloween = (await catalog()).find((product) => product.slug === "halloween")!;
    expect(halloween.gallery.some((image) => image.src === "/media/social_halloween_test")).toBe(
      false,
    );
  });
  it("uses only approved audio owned by its own product in the melody collection", async () => {
    const env = bindings();
    const kitten = productId("kitten"),
      sunshine = productId("sunshine");
    for (const [id, owner, approved] of [
      ["qa-audio-kitten", kitten, 1],
      ["qa-audio-sunshine", sunshine, 1],
    ]) {
      sqlite
        .prepare(
          "INSERT INTO product_media(id,product_id,media_type,r2_key,mime_type,usage_type,status,public_access,marketing_approved,rights_status,duration_seconds) VALUES(?,?,'audio',?,'audio/wav','detail','active',1,?,'cleared',15)",
        )
        .run(id, owner, `qa/${id}.wav`, approved);
      sqlite
        .prepare(
          "INSERT INTO product_audio_config(product_id,media_id,display_name,public_enabled,status) VALUES(?,?,'You Are My Sunshine',1,'active') ON CONFLICT(product_id) DO UPDATE SET media_id=excluded.media_id,public_enabled=1,status='active'",
        )
        .run(owner, id);
    }
    const read = () => publicProductAudio(env);
    expect(
      (await read())
        .filter((a) => ["kitten", "sunshine"].includes(a.slug))
        .map((a) => a.media_id)
        .sort(),
    ).toEqual(["qa-audio-kitten", "qa-audio-sunshine"]);
    sqlite.exec("UPDATE product_media SET marketing_approved=0 WHERE id='qa-audio-sunshine'");
    expect((await read()).some((a) => a.slug === "sunshine")).toBe(false);
    sqlite.exec(
      "UPDATE product_audio_config SET media_id='qa-audio-kitten' WHERE product_id=(SELECT id FROM products WHERE slug='sunshine')",
    );
    expect((await read()).some((a) => a.slug === "sunshine")).toBe(false);
  });
  it("publishes a GLB only after approval and rights checks, without exposing drafts", async () => {
    const env = bindings();
    const id = productId();
    sqlite
      .prepare(
        `INSERT INTO product_media(id,product_id,media_type,r2_key,mime_type,usage_type,status,public_access,marketing_approved,rights_status) VALUES('review_model',?,'model_3d','private/model.glb','model/gltf-binary','360','draft',0,0,'review_required')`,
      )
      .run(id);
    const path = `/api/v1/admin/products/${id}/experience`;
    const data = {
      section: "spin360",
      expectedVersion: 0,
      enabled: false,
      spinType: "glb_model",
      coverMediaId: null,
      primaryMediaId: "review_model",
      frameMediaIds: [],
      status: "ready",
    };
    expect((await handleAdminProductExperienceApi(patch(path, data), env))!.status).toBe(200);
    const experience = async () =>
      (await (await getPublicProductExperience(env, "hp-keeper")).json()) as {
        data: { spin360: unknown };
      };
    expect((await experience()).data.spin360).toBeNull();
    expect(
      (await handleAdminProductExperienceApi(
        patch(path, { ...data, expectedVersion: 1, enabled: true }),
        env,
      ))!.status,
    ).toBe(409);
    sqlite.prepare("UPDATE product_media SET marketing_approved=1 WHERE id='review_model'").run();
    expect(
      (await handleAdminProductExperienceApi(
        patch(path, { ...data, expectedVersion: 1, enabled: true }),
        env,
      ))!.status,
    ).toBe(409);
    const media = await handleAdminMediaApi(
      patch("/api/v1/admin/media/review_model", {
        expectedVersion: 1,
        marketingApproved: true,
        rightsStatus: "cleared",
        publicAccess: true,
        status: "active",
      }),
      env,
    );
    expect(media!.status).toBe(200);
    expect(
      (await handleAdminProductExperienceApi(
        patch(path, { ...data, expectedVersion: 1, enabled: true }),
        env,
      ))!.status,
    ).toBe(200);
    expect((await experience()).data.spin360).toMatchObject({
      spin_type: "glb_model",
      primaryMediaUrl: "/media/review_model",
    });
    const wrongProduct = `/api/v1/admin/products/${productId("halloween")}/experience`;
    expect(
      (await handleAdminProductExperienceApi(patch(wrongProduct, { ...data, enabled: true }), env))!
        .status,
    ).not.toBe(200);
    sqlite.prepare("UPDATE product_media SET marketing_approved=0 WHERE id='review_model'").run();
    expect((await experience()).data.spin360).toBeNull();
  });
  it("previews unreviewed public media locally without changing rights or external sync", async () => {
    const env = bindings();
    const row = sqlite
      .prepare("SELECT id,version FROM product_media WHERE product_id=? AND slot_code='01_hero'")
      .get(productId())!;
    const path = `/api/v1/admin/media/${row.id}`;
    const body = {
      expectedVersion: Number(row.version),
      marketingApproved: false,
      rightsStatus: "review_required",
      publicAccess: true,
      status: "active",
      syncToAvyron: false,
    };
    expect((await handleAdminMediaApi(patch(path, body), env))!.status).toBe(409);
    Object.assign(env, { APP_ENV: "local", PUBLIC_SITE_URL: "http://localhost:3000" });
    expect((await handleAdminMediaApi(patch(path, body), env))!.status).toBe(200);
    expect(
      sqlite
        .prepare("SELECT rights_status,marketing_approved FROM product_media WHERE id=?")
        .get(row.id),
    ).toMatchObject({ rights_status: "review_required", marketing_approved: 0 });
    sqlite
      .prepare(
        "UPDATE product_media SET source_url='/preview-only.webp',sort_order=-999 WHERE id=?",
      )
      .run(row.id);
    expect(
      (await listPublicCatalog(env.DB, true)).find((p) => p.slug === "hp-keeper")!.imageUrl,
    ).toBe("/preview-only.webp");
    expect(
      (await catalog())
        .find((p) => p.slug === "hp-keeper")!
        .gallery.some((p) => p.src === "/preview-only.webp"),
    ).toBe(false);
    const localExperience = (await (await getPublicProductExperience(env, "hp-keeper")).json()) as {
      data: { gallery: Array<{ id: string }> };
    };
    expect(localExperience.data.gallery.some((p) => p.id === row.id)).toBe(true);
    const productionEnv = { ...env, APP_ENV: "production" } as Env;
    const publicExperience = (await (
      await getPublicProductExperience(productionEnv, "hp-keeper")
    ).json()) as { data: { gallery: Array<{ id: string }> } };
    expect(publicExperience.data.gallery.some((p) => p.id === row.id)).toBe(false);
    expect(
      (await handleAdminMediaApi(
        patch(path, { ...body, expectedVersion: Number(row.version) + 1, syncToAvyron: true }),
        env,
      ))!.status,
    ).toBe(400);
    sqlite.prepare("UPDATE product_media SET public_access=0 WHERE id=?").run(row.id);
    expect(
      (await listPublicCatalog(env.DB, true))
        .find((p) => p.slug === "hp-keeper")!
        .gallery.some((p) => p.src === "/preview-only.webp"),
    ).toBe(false);
  });
  it("archives a private product document only with a reason and keeps its record", async () => {
    const env = bindings();
    const media = sqlite
      .prepare("SELECT id,version FROM product_media WHERE product_id=? LIMIT 1")
      .get(productId())!;
    sqlite
      .prepare(
        "UPDATE product_media SET media_type='document',status='draft',public_access=0,sync_to_avyron=0 WHERE id=?",
      )
      .run(media.id);
    sqlite
      .prepare(
        "INSERT INTO product_documents(id,product_id,media_id,document_type) VALUES('doc-test',?1,?2,'rights')",
      )
      .run(productId(), media.id);
    const path = `/api/v1/admin/media/${media.id}`;
    const update = { expectedVersion: Number(media.version), status: "archived" };
    expect((await handleAdminMediaApi(patch(path, update), env))!.status).toBe(400);
    expect(
      (await handleAdminMediaApi(
        patch(path, { ...update, changeReason: "Versiune retrasă după verificarea drepturilor." }),
        env,
      ))!.status,
    ).toBe(200);
    expect(
      sqlite.prepare("SELECT review_status,notes FROM product_documents WHERE id='doc-test'").get(),
    ).toMatchObject({
      review_status: "rejected",
      notes: "Versiune retrasă după verificarea drepturilor.",
    });
    expect(
      sqlite
        .prepare(
          "SELECT metadata_json FROM audit_log WHERE entity_id=? ORDER BY created_at DESC LIMIT 1",
        )
        .get(media.id)!.metadata_json,
    ).toContain("Versiune retrasă");
  });
  it("accepts an editable DOCX into the private product file without publishing it", async () => {
    const env = bindings();
    const bytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0]);
    const response = (await handleAdminMediaApi(
      new Request(`https://test.local/api/v1/admin/products/${productId()}/media`, {
        method: "POST",
        headers: {
          origin: "https://test.local",
          "content-type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "x-media-size": String(bytes.byteLength),
          "x-media-filename": encodeURIComponent("autorizatie.docx"),
          "x-media-metadata": encodeURIComponent(
            JSON.stringify({ mediaType: "document", usageType: "product", documentType: "rights" }),
          ),
        },
        body: bytes,
      }),
      env,
    ))!;
    expect(response.status).toBe(201);
    const payload = (await response.json()) as { data: { id: string } };
    expect(
      sqlite
        .prepare("SELECT media_type,status,public_access,r2_key FROM product_media WHERE id=?")
        .get(payload.data.id),
    ).toMatchObject({
      media_type: "document",
      status: "draft",
      public_access: 0,
    });
    expect(
      sqlite
        .prepare("SELECT review_status FROM product_documents WHERE media_id=?")
        .get(payload.data.id),
    ).toMatchObject({ review_status: "pending" });
  });
  it("publishes all discovery profiles and their sitemap from the central catalog", async () => {
    sqlite.exec(readFileSync(resolve(migrations, "0116_product_gift_discovery.sql"), "utf8"));
    const products = await catalog();
    expect(products.every((p) => p.discovery?.intro && p.discovery.occasions.length === 6)).toBe(
      true,
    );
    expect(products.every((p) => p.discovery?.moments.length === 3)).toBe(true);
    expect(products.every((p) => p.discovery?.fitReasons?.length === 6)).toBe(true);
    expect(products.every((p) => p.discovery?.guides.length)).toBe(true);
    const { renderSitemap } = await import("@/lib/seo-sitemap");
    const sitemap = renderSitemap(products);
    expect(sitemap.match(/<url>/g)).toHaveLength(
      17 +
        14 +
        Object.keys(englishPaths).filter((path) => path !== "/cos").length +
        giftGuides.length +
        editorialArticles.length +
        products.length * 2,
    );
    expect(sitemap).toContain("<loc>https://cutiutamagica.eu/despre-noi</loc>");
    expect(sitemap).toContain("<loc>https://cutiutamagica.eu/magic-rewards</loc>");
    expect(sitemap).toContain("<loc>https://cutiutamagica.eu/personalizeaza</loc>");
    expect(sitemap).toContain("<loc>https://cutiutamagica.eu/melodii</loc>");
    expect(sitemap).toContain("<loc>https://cutiutamagica.eu/en/melodies</loc>");
    expect(sitemap).toContain("<loc>https://cutiutamagica.eu/cadouri-corporate</loc>");
    expect(sitemap).toContain("<loc>https://cutiutamagica.eu/en/corporate-gifts</loc>");
    expect(sitemap).not.toContain("<loc>https://cutiutamagica.eu/termeni-de-utilizare</loc>");
    expect(sitemap).not.toContain(
      "<loc>https://cutiutamagica.eu/politica-de-confidentialitate</loc>",
    );
    expect(sitemap).not.toContain("<loc>https://cutiutamagica.eu/retragere</loc>");
    expect(sitemap).toContain("<loc>https://cutiutamagica.eu/retur</loc>");
    expect(sitemap).toContain("<loc>https://cutiutamagica.eu/livrare</loc>");
    for (const guide of giftGuides)
      expect(sitemap).toContain(`<loc>https://cutiutamagica.eu/cadouri/${guide.slug}</loc>`);
    const { productPath } = await import("@/lib/product-url");
    for (const p of products) expect(sitemap).toContain(`${productPath(p.slug)}</loc>`);
    expect(sitemap).toContain("<image:loc>");
    expect(sitemap).not.toMatch(/\/(admin|comanda|cos|cart|cont|auth|api)\b/);
  });
  it("preserves administrator rewrites when extending gift guidance and can safely replay the migration", async () => {
    const update = readFileSync(resolve(migrations, "0116_product_gift_discovery.sql"), "utf8");
    const custom = {
      moments: ["Pe biroul din atelier, conform alegerii administratorului."],
      fitReasons: ["Un motiv deja redactat în dashboard."],
    };
    sqlite
      .prepare(
        "UPDATE products SET discovery_json=json_set(discovery_json,'$.moments',json(?),'$.fitReasons',json(?)) WHERE slug='kitten'",
      )
      .run(JSON.stringify(custom.moments), JSON.stringify(custom.fitReasons));
    const previous = sqlite
      .prepare(
        "SELECT seo_title,seo_description,description,story FROM products WHERE slug='kitten'",
      )
      .get();
    sqlite.exec(update);
    const first = (await catalog()).find((p) => p.slug === "kitten")!;
    expect(first.discovery).toMatchObject(custom);
    expect(first.discovery?.occasions).toHaveLength(6);
    expect(
      sqlite
        .prepare(
          "SELECT seo_title,seo_description,description,story FROM products WHERE slug='kitten'",
        )
        .get(),
    ).toEqual(previous);
    const rows = sqlite.prepare("SELECT discovery_json,version FROM products ORDER BY id").all();
    sqlite.exec(update);
    expect(sqlite.prepare("SELECT discovery_json,version FROM products ORDER BY id").all()).toEqual(
      rows,
    );
  });
  it("honors administrator text, category, media and visibility changes", async () => {
    sqlite.exec(
      `UPDATE products SET name='Nume actualizat',description='Descriere actualizată',search_terms='vrăjitor, cadou magic',landing_collection='emotion',version=version+1 WHERE slug='hp-keeper';UPDATE product_media SET source_url='/new-admin-image.webp',sort_order=-250,marketing_approved=1,rights_status='cleared',version=version+1 WHERE product_id=(SELECT id FROM products WHERE slug='hp-keeper') AND slot_code='01_hero'`,
    );
    let products = catalogProducts(await catalog());
    const hp = products.find((p) => p.id === "hp-keeper")!;
    expect(hp.name).toBe("Nume actualizat");
    expect(hp.description).toBe("Descriere actualizată");
    expect(hp.searchTerms).toEqual(["vrăjitor", "cadou magic"]);
    expect(hp.collection).toBe("emotion");
    expect(hp.image).toBe("/new-admin-image.webp");
    sqlite.exec(`UPDATE products SET status='draft' WHERE slug='hp-keeper'`);
    products = catalogProducts(await catalog());
    expect(products.find((p) => p.id === "hp-keeper")).toBeUndefined();
  });
  it("preserves customized images when adding the storefront migration", async () => {
    sqlite.exec(
      "UPDATE product_media SET source_url='/custom-before-migration.webp',marketing_approved=1,rights_status='cleared',version=2 WHERE product_id=(SELECT id FROM products WHERE slug='hp-keeper') AND slot_code='01_hero'",
    );
    sqlite.exec(
      readFileSync(resolve(migrations, "0020_preserve_custom_storefront_media.sql"), "utf8"),
    );
    expect((await catalog()).find((p) => p.slug === "hp-keeper")!.imageUrl).toBe(
      "/custom-before-migration.webp",
    );
  });
  it("moves paused listings and exhausted tracked stock out of available collections", async () => {
    sqlite.exec(
      `UPDATE channel_listings SET status='paused' WHERE product_id=(SELECT id FROM products WHERE slug='hp-keeper') AND channel_id='channel_website';UPDATE product_variants SET inventory_policy='deny' WHERE product_id=(SELECT id FROM products WHERE slug='sunshine');UPDATE inventory_levels SET on_hand_quantity=reserved_quantity WHERE variant_id IN (SELECT id FROM product_variants WHERE product_id=(SELECT id FROM products WHERE slug='sunshine'))`,
    );
    const products = catalogProducts(await catalog());
    expect(isAvailable(products.find((p) => p.id === "hp-keeper")!)).toBe(false);
    expect(isAvailable(products.find((p) => p.id === "sunshine")!)).toBe(false);
  });
  it("never invents a price for a future product", async () => {
    sqlite.exec(
      `DELETE FROM price_list_items WHERE variant_id IN(SELECT id FROM product_variants WHERE product_id=(SELECT id FROM products WHERE slug='fairy'))`,
    );
    const fairy = catalogProducts(await catalog()).find((p) => p.id === "fairy")!;
    expect(fairy.price).toBeUndefined();
    expect(isAvailable(fairy)).toBe(false);
  });
  it("deduplicates interest requests by product, email and kind", () => {
    const id = sqlite.prepare(`SELECT id FROM products WHERE slug='fairy'`).get()!.id;
    const q = sqlite.prepare(
      `INSERT INTO product_interest(id,product_id,email,kind) VALUES(?,?,?,?) ON CONFLICT(product_id,email,kind) DO NOTHING`,
    );
    q.run("first", id, "test@example.test", "notify");
    q.run("second", id, "test@example.test", "notify");
    expect(sqlite.prepare("SELECT count(*) as n FROM product_interest").get()!.n).toBe(1);
  });
});

// Real SQLite statements with mocked authentication and object storage exercise API writes locally.

describe("dashboard writes and interest registration", () => {
  it("saves stock, rejects stale writers and cannot reduce stock below reservations", async () => {
    for (const migration of [
      "0124_landing_background_music.sql",
      "0129_landing_music_and_inventory_locations.sql",
    ]) {
      sqlite.exec(readFileSync(resolve(migrations, migration), "utf8"));
    }
    const env = bindings(),
      id = productId(),
      path = `/api/v1/admin/products/${id}/inventory`;
    const load = async () => {
      const r = await handleAdminInventory(new Request(`https://test.local${path}`), env);
      return (
        (await r!.json()) as {
          data: {
            variant: { id: string; version: number };
            levels: {
              locationId: string;
              stockGroup: string;
              version: number;
              onHand: number;
              safety: number;
            }[];
          };
        }
      ).data;
    };
    let data = await load();
    const priorWarehouse = data.levels.find((level) => level.stockGroup === "warehouse")!;
    expect(data.levels.some((level) => level.stockGroup === "store" && level.onHand === 0)).toBe(
      true,
    );
    const body = {
      variantId: data.variant.id,
      expectedVersion: data.variant.version,
      policy: "deny",
      levels: data.levels.map((l) => ({
        ...l,
        onHand: l.stockGroup === "store" ? 4 : 7,
        safety: 1,
      })),
    };
    expect((await handleAdminInventory(patch(path, body), env))!.status).toBe(200);
    expect(
      (await handleAdminInventory(
        patch(path, { ...body, levels: body.levels.map((l) => ({ ...l, onHand: 999 })) }),
        env,
      ))!.status,
    ).toBe(409);
    expect(
      sqlite
        .prepare(
          "SELECT on_hand_quantity FROM inventory_levels WHERE variant_id=? AND location_id=?",
        )
        .get(data.variant.id, priorWarehouse.locationId)!.on_hand_quantity,
    ).toBe(7);
    expect(
      sqlite
        .prepare(
          "SELECT movement_type,quantity_delta,reference_type,reason,actor_admin_user_id FROM inventory_movements WHERE variant_id=? AND location_id=? AND reference_type='admin_inventory' ORDER BY created_at DESC LIMIT 1",
        )
        .get(data.variant.id, priorWarehouse.locationId),
    ).toMatchObject({
      movement_type: "adjustment",
      quantity_delta: 7 - priorWarehouse.onHand,
      reference_type: "admin_inventory",
      reason: "Actualizare manuală din dashboard",
      actor_admin_user_id: "test-admin",
    });
    sqlite
      .prepare(
        "UPDATE inventory_levels SET reserved_quantity=3,version=version+1 WHERE variant_id=?",
      )
      .run(data.variant.id);
    data = await load();
    expect(
      (await handleAdminInventory(
        patch(path, {
          ...body,
          expectedVersion: data.variant.version,
          levels: data.levels.map((l) => ({ ...l, onHand: 2 })),
        }),
        env,
      ))!.status,
    ).toBe(409);
  });
  it("stores and deduplicates an interest request, rejects disabled preorders and oversize streams", async () => {
    const env = bindings();
    const post = (body: unknown) =>
      new Request("https://test.local/api/v1/product-interest", {
        method: "POST",
        headers: { origin: "https://test.local", "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    const payload = { productSlug: "fairy", email: "TEST@example.test", kind: "notify" };
    expect((await handleProductInterest(post(payload), env))!.status).toBe(201);
    expect((await handleProductInterest(post(payload), env))!.status).toBe(201);
    expect(sqlite.prepare("SELECT email FROM product_interest").all()).toEqual([
      { email: "test@example.test" },
    ]);
    expect((await handleProductInterest(post({ ...payload, kind: "preorder" }), env))!.status).toBe(
      409,
    );
    expect((await handleProductInterest(post({ email: "a".repeat(5000) }), env))!.status).toBe(413);
  });
  it("streams a verified 20-second recording and rejects a 10-second recording", async () => {
    const env = bindings(),
      samples = new Float32Array(44100 * 40);
    const buffer = {
      sampleRate: 44100,
      length: samples.length,
      numberOfChannels: 1,
      getChannelData: () => samples,
    };
    const send = async (seconds: number) => {
      const clip = encodeAudioClip(buffer, 0, seconds);
      return handleAdminMediaApi(
        new Request(`https://test.local/api/v1/admin/products/${productId()}/media`, {
          method: "POST",
          headers: {
            origin: "https://test.local",
            "content-type": "audio/wav",
            "x-media-size": String(clip.size),
            "x-media-filename": "melodie.wav",
            "x-media-metadata": encodeURIComponent(
              JSON.stringify({ mediaType: "audio", usageType: "audio" }),
            ),
          },
          body: clip,
        }),
        env,
      );
    };
    const result = await send(20);
    expect(result!.status).toBe(201);
    expect(
      sqlite.prepare("SELECT duration_seconds FROM product_media WHERE media_type='audio'").get()!
        .duration_seconds,
    ).toBe(20);
    expect((await send(10))!.status).toBe(400);
  });
  it("rejects stale product edits without changing listing availability", async () => {
    // This test stops at migration 0029; the product API also reads the later editorial column.
    sqlite.exec("ALTER TABLE products ADD COLUMN editorial_json TEXT");
    const env = bindings(),
      id = productId(),
      row = sqlite.prepare("SELECT * FROM products WHERE id=?").get(id)!;
    sqlite
      .prepare("UPDATE products SET editorial_json=? WHERE id=?")
      .run('{"story":"Old copy"}', id);
    const body = {
      expectedVersion: Number(row.version),
      name: "Admin title",
      tagline: "Tagline",
      shortDescription: "Short",
      description: "Description",
      story: "Story",
      category: "Story",
      material: "Lemn",
      dimensionsText: "6 cm",
      weightG: null,
      rightsStatus: "review_required",
      rightsNotes: "",
      seoTitle: "",
      seoDescription: "",
      searchTerms: "",
      storefrontState: "available",
      discovery: {
        intro: "Un model pentru cititori.",
        audience: "Colecționari",
        occasions: ["Aniversare"],
        moments: ["La bibliotecă"],
        fitReasons: ["Apreciază mecanismele muzicale manuale."],
        guides: ["craciun"],
      },
    };
    const path = `/api/v1/admin/products/${id}`;
    expect((await handleAdminProductApi(patch(path, body), env))!.status).toBe(200);
    expect(sqlite.prepare("SELECT editorial_json FROM products WHERE id=?").get(id)).toEqual({
      editorial_json: null,
    });
    expect((await catalog()).find((p) => p.id === id)!.discovery).toEqual(body.discovery);
    expect(
      (await handleAdminProductApi(patch(path, { ...body, storefrontState: "coming_soon" }), env))!
        .status,
    ).toBe(409);
    expect(
      sqlite
        .prepare(
          "SELECT status FROM channel_listings WHERE product_id=? AND channel_id='channel_website'",
        )
        .get(id)!.status,
    ).toBe("active");
  });
});

describe("tracked stock at checkout", () => {
  beforeEach(() => {
    sqlite.exec(readFileSync(resolve(migrations, "0066_bucharest_delivery_sector.sql"), "utf8"));
  });
  function order(quantity: number): WebsiteOrderInput {
    return {
      idempotencyKey: crypto.randomUUID(),
      website: "",
      customer: {
        name: "Test Local",
        email: "stock@example.test",
        phone: "0712345678",
        address: "Strada Test 10",
        city: "București",
        county: "București",
        postalCode: "010101",
        sector: 1,
        notes: "",
      },
      paymentMethod: "cash_on_delivery",
      shippingOption: "home_delivery",
      checkoutConsentAccepted: true,
      checkoutConsentVersion: "2026.09",
      items: [{ productId: "hp-keeper", quantity }],
    };
  }
  function track(quantity: number) {
    const variant = String(
      sqlite.prepare("SELECT id FROM product_variants WHERE product_id=? LIMIT 1").get(productId())!
        .id,
    );
    const location = String(
      sqlite.prepare("SELECT id FROM stock_locations WHERE active=1 LIMIT 1").get()!.id,
    );
    sqlite.prepare("UPDATE product_variants SET inventory_policy='deny' WHERE id=?").run(variant);
    sqlite
      .prepare(
        "INSERT INTO inventory_levels(id,variant_id,location_id,on_hand_quantity) VALUES(?,?,?,?) ON CONFLICT(variant_id,location_id) DO UPDATE SET on_hand_quantity=excluded.on_hand_quantity",
      )
      .run("test-stock", variant, location, quantity);
    return variant;
  }
  it("rejects an oversize order atomically and reserves valid quantities exactly once", async () => {
    const variant = track(2),
      env = bindings();
    await expect(createWebsiteOrder(env.DB, order(3))).rejects.toThrow("Stocul s-a schimbat");
    expect(sqlite.prepare("SELECT COUNT(*) as n FROM orders").get()!.n).toBe(0);
    const input = order(2),
      result = await createWebsiteOrder(env.DB, input);
    expect(result.replayed).toBe(false);
    expect((await createWebsiteOrder(env.DB, input)).replayed).toBe(true);
    expect(
      sqlite
        .prepare("SELECT reserved_quantity FROM inventory_levels WHERE variant_id=?")
        .get(variant)!.reserved_quantity,
    ).toBe(2);
    expect((await catalog()).find((p) => p.slug === "hp-keeper")!.availability).toBe(
      "out_of_stock",
    );
    await expect(createWebsiteOrder(env.DB, order(1))).rejects.toThrow("nu mai este disponibil");
  });
  it("releases cancelled orders and consumes shipped stock once", async () => {
    const variant = track(3),
      env = bindings(),
      first = await createWebsiteOrder(env.DB, order(2));
    sqlite.prepare("UPDATE orders SET order_status='cancelled' WHERE id=?").run(first.orderId);
    expect(
      sqlite
        .prepare("SELECT reserved_quantity FROM inventory_levels WHERE variant_id=?")
        .get(variant)!.reserved_quantity,
    ).toBe(0);
    const second = await createWebsiteOrder(env.DB, order(2));
    sqlite.prepare("UPDATE orders SET fulfillment_status='shipped' WHERE id=?").run(second.orderId);
    sqlite
      .prepare("UPDATE orders SET fulfillment_status='delivered' WHERE id=?")
      .run(second.orderId);
    expect(
      sqlite
        .prepare(
          "SELECT on_hand_quantity,reserved_quantity FROM inventory_levels WHERE variant_id=?",
        )
        .get(variant),
    ).toEqual({ on_hand_quantity: 1, reserved_quantity: 0 });
  });
});

describe("product worlds, public messages and sales workbench", () => {
  function write(path: string, body: unknown, method = "PUT") {
    return new Request(`https://test.local${path}`, {
      method,
      headers: { origin: "https://test.local", "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  }
  it("persists a product scene, rejects stale edits and exposes only the public projection", async () => {
    const env = bindings(),
      path = `/api/v1/admin/products/${productId()}/scene`;
    const data = {
      scene: "galaxy",
      accent: "#abccdd",
      occasion: "Un dar pentru tata.",
      expectedVersion: 0,
    };
    expect((await handleStorefrontDesign(write(path, data), env))!.status).toBe(200);
    expect(
      (await handleStorefrontDesign(write(path, { ...data, occasion: "stale" }), env))!.status,
    ).toBe(409);
    const p = (await catalog()).find((p) => p.slug === "hp-keeper")!;
    expect(p.scene).toEqual({
      scene: "galaxy",
      accent: "#abccdd",
      occasion: "Un dar pentru tata.",
    });
    expect(JSON.stringify(p)).not.toContain("test@example.test");
    expect(
      (await handleStorefrontDesign(
        write(path, { ...data, expectedVersion: 1, accent: "url(https://bad.test)" }),
        env,
      ))!.status,
    ).toBe(400);
  });
  it("provides three staggered home notes and preserves administrator edits on migration replay", () => {
    const home = sqlite
      .prepare(
        "SELECT id,delay_seconds,scroll_percent FROM storefront_messages WHERE placement='home' AND enabled=1 ORDER BY delay_seconds",
      )
      .all();
    expect(home.map((m) => m.delay_seconds)).toEqual([8, 26, 48]);
    expect(home.every((m) => m.scroll_percent === 0)).toBe(true);
    sqlite.exec(
      "UPDATE storefront_messages SET title='Text ales de echipă',enabled=0,version=7 WHERE id='message_story'",
    );
    sqlite.exec(readFileSync(resolve(migrations, "0026_hero_welcome_messages.sql"), "utf8"));
    expect(
      sqlite
        .prepare("SELECT title,enabled,version FROM storefront_messages WHERE id='message_story'")
        .get(),
    ).toMatchObject({ title: "Text ales de echipă", enabled: 0, version: 7 });
    expect(
      sqlite.prepare("SELECT COUNT(*) AS n FROM storefront_messages WHERE placement='home'").get()
        ?.n,
    ).toBe(3);
  });
  it("isolates enabled storefront messages from private admin alerts and rejects internal CTA links", async () => {
    const env = bindings();
    sqlite.exec(
      "INSERT INTO admin_notifications(id,notification_type,title,message) VALUES('private','security','Private alert','Never public')",
    );
    const r = await handleStorefrontDesign(
      new Request("https://test.local/api/v1/storefront/messages"),
      env,
    );
    const content = await r!.text();
    expect(content).toContain("Unele daruri");
    expect(content).not.toContain("Never public");
    expect(content).not.toContain('"id":"message_gift"');
    const message = {
      id: "new-message",
      expectedVersion: 0,
      title: "Un gând",
      message: "Descoperă magia cutiuțelor.",
      placement: "home",
      link: "/admin/integrations",
      label: "Descoperă",
      delaySeconds: 20,
      scrollPercent: 25,
      enabled: true,
    };
    expect(
      (await handleStorefrontDesign(write("/api/v1/admin/storefront/messages", message), env))!
        .status,
    ).toBe(400);
    expect(
      (await handleStorefrontDesign(
        write("/api/v1/admin/storefront/messages", { ...message, link: "/produse" }),
        env,
      ))!.status,
    ).toBe(200);
    expect(
      (await handleStorefrontDesign(
        write("/api/v1/admin/storefront/messages", { ...message, link: "/produse" }),
        env,
      ))!.status,
    ).toBe(409);
  });
  it("creates exactly one private alert for a deduplicated product interest", async () => {
    const env = bindings(),
      input = {
        productSlug: "lotr-rings",
        email: "visitor@example.test",
        kind: "notify",
        website: "",
      };
    const make = () => write("/api/v1/product-interest", input, "POST");
    expect((await handleProductInterest(make(), env))!.status).toBeLessThan(300);
    expect((await handleProductInterest(make(), env))!.status).toBeLessThan(300);
    expect(
      sqlite
        .prepare(
          "SELECT COUNT(*) AS n FROM admin_notifications WHERE deduplication_key LIKE 'interest_%'",
        )
        .get()!.n,
    ).toBe(1);
  });
  it("prepares publications without pretending they were sent, rejects duplicates and detects catalog changes", async () => {
    const env = bindings(),
      path = `/api/v1/admin/products/${productId()}/sales-channels`;
    const first = (await (await handleSalesWorkbench(
      new Request(`https://test.local${path}`),
      env,
    ))!.json()) as { data: { catalogHash: string; channels: { code: string }[] } };
    expect(first.data.channels.map((c) => c.code)).toEqual(
      expect.arrayContaining(["emag", "trendyol", "okazii", "olx", "vinted", "google_merchant"]),
    );
    expect(
      (await handleSalesWorkbench(
        write(
          path,
          {
            code: "vinted",
            expectedVersion: 0,
            action: "prepare",
            title: "Cutiuța mea",
            description: "O cutiuță cu manivelă.",
            listingUrl: "",
            catalogHash: first.data.catalogHash,
          },
          "POST",
        ),
        env,
      ))!.status,
    ).toBe(409);
    const data = {
      code: "olx",
      expectedVersion: 0,
      action: "prepare",
      title: "Cutiuța mea",
      description: "O cutiuță cu manivelă.",
      listingUrl: "",
      catalogHash: first.data.catalogHash,
    };
    expect((await handleSalesWorkbench(write(path, data, "POST"), env))!.status).toBe(200);
    expect((await handleSalesWorkbench(write(path, data, "POST"), env))!.status).toBe(409);
    expect(sqlite.prepare("SELECT COUNT(*) AS n FROM channel_publication_requests").get()!.n).toBe(
      1,
    );
    expect(sqlite.prepare("SELECT status FROM product_channel_drafts").get()!.status).toBe(
      "awaiting_publication",
    );
    expect(
      (await handleSalesWorkbench(
        write(path, { ...data, expectedVersion: 1, action: "confirm_manual" }, "POST"),
        env,
      ))!.status,
    ).toBe(400);
    expect(
      (await handleSalesWorkbench(
        write(
          path,
          {
            ...data,
            expectedVersion: 1,
            action: "confirm_manual",
            listingUrl: "https://www.olx.ro/d/oferta/cutiuta-magica-ID123.html",
          },
          "POST",
        ),
        env,
      ))!.status,
    ).toBe(200);
    sqlite
      .prepare("UPDATE products SET description='O descriere actualizată' WHERE id=?")
      .run(productId());
    const next = (await (await handleSalesWorkbench(
      new Request(`https://test.local${path}`),
      env,
    ))!.json()) as { data: { channels: { code: string; needsUpdate: boolean }[] } };
    expect(next.data.channels.find((c) => c.code === "olx")!.needsUpdate).toBe(true);
    expect(
      (await handleSalesWorkbench(write(path, { ...data, expectedVersion: 2 }, "POST"), env))!
        .status,
    ).toBe(409);
  });
  it("keeps credentials out of channel profiles and rejects hostile profile links", async () => {
    const env = bindings(),
      path = "/api/v1/admin/sales-channels";
    const data = {
      code: "olx",
      accountUrl: "https://www.olx.ro/",
      sellerId: "123",
      dataSourceId: "",
      expectedVersion: 0,
      apiKey: "must-not-persist",
    };
    expect((await handleSalesWorkbench(write(path, data), env))!.status).toBe(200);
    const r = await handleSalesWorkbench(new Request(`https://test.local${path}`), env);
    expect(await r!.text()).not.toContain("must-not-persist");
    expect(
      (await handleSalesWorkbench(
        write(path, { ...data, expectedVersion: 1, accountUrl: "https://www.olx.ro.evil.test" }),
        env,
      ))!.status,
    ).toBe(400);
    const crossOrigin = new Request(`https://test.local${path}`, {
      method: "PUT",
      headers: { origin: "https://evil.test", "content-type": "application/json" },
      body: JSON.stringify(data),
    });
    expect((await handleSalesWorkbench(crossOrigin, env))!.status).toBe(403);
  });
  it("exports only orderable products, escapes XML and declares absent identifiers", async () => {
    const products = await catalog();
    products[0] = { ...products[0], name: 'A <B> & "C"', description: "A & B" };
    const xml = googleCatalogFeed(products);
    expect(xml).toContain("A &lt;B&gt; &amp; &quot;C&quot;");
    expect(xml).toContain("<g:availability>in_stock</g:availability>");
    expect(xml).not.toContain("<g:availability>out_of_stock</g:availability>");
    expect(xml).toContain("<g:identifier_exists>no</g:identifier_exists>");
    expect(xml).not.toContain("admin");
    expect(googleCatalogFeed([{ ...products[0], price: null }])).not.toContain("<item>");
  });
  it("enforces body limits without relying on Content-Length", async () => {
    const env = bindings();
    const req = new Request("https://test.local/api/v1/admin/storefront/messages", {
      method: "PUT",
      headers: { origin: "https://test.local", "content-type": "application/json" },
      body: JSON.stringify({ text: "x".repeat(9000) }),
    });
    expect((await handleStorefrontDesign(req, env))!.status).toBe(413);
  });
});

describe("landing playlist API", () => {
  it("stores privately, requires rights, keeps other tracks active and orders both views consistently", async () => {
    const { handleLandingMusic, readLandingMusic } = await import("./api/landing-music");
    for (const name of [
      "0124_landing_background_music.sql",
      "0129_landing_music_and_inventory_locations.sql",
      "0170_landing_playlist_and_promotions.sql",
    ])
      sqlite.exec(readFileSync(resolve(migrations, name), "utf8"));
    const env = bindings();
    Object.assign(env.MEDIA, { head: async () => ({}) });
    const origin = "https://test.local";
    const url = origin + "/api/v1/admin/landing-music";
    const upload = async (title: string) => {
      const buffer = new Float32Array(16000 * 15);
      const wav = encodeAudioClip(
        {
          numberOfChannels: 1,
          sampleRate: 16000,
          length: buffer.length,
          getChannelData: () => buffer,
        },
        0,
        15,
        "stereo24",
      );
      const res = await handleLandingMusic(
        new Request(url + "?title=" + encodeURIComponent(title), {
          method: "POST",
          body: wav,
          headers: { origin, "content-type": "audio/wav", "x-audio-size": String(wav.size) },
        }),
        env,
      );
      expect(res?.status).toBe(201);
      return ((await res!.json()) as { data: { id: string } }).data.id;
    };
    const set = async (id: string, active: boolean, rightsConfirmed = true) =>
      (
        await handleLandingMusic(
          new Request(url, {
            method: "PUT",
            body: JSON.stringify({ id, active, rightsConfirmed }),
            headers: { origin, "content-type": "application/json" },
          }),
          env,
        )
      )?.status;
    const ids = async () => (await readLandingMusic(env.DB)).map((t) => t.id);
    const first = "ceas-de-poveste",
      extra = await upload("Test"),
      carol = await upload("Test — Carol of the Bells");
    expect(await ids()).toEqual([first]);
    expect(await set(extra, true, false)).toBe(400);
    expect(await set(extra, true)).toBe(200);
    expect(await set(carol, true)).toBe(200);
    expect(await ids()).toEqual([first, carol, extra]);
    const list = await handleLandingMusic(new Request(url), env);
    expect(((await list!.json()) as { data: { id: string }[] }).data.map((t) => t.id)).toEqual(
      await ids(),
    );
    expect(await set(first, false)).toBe(200);
    expect(await ids()).toEqual([carol, extra]);
    expect(await set(first, true)).toBe(200);
    expect(
      await handleLandingMusic(
        new Request(url + "/" + carol, { method: "DELETE", headers: { origin } }),
        env,
      ),
    ).toHaveProperty("status", 200);
    expect(await ids()).toEqual([first, extra]);
    expect(await set(extra, false)).toBe(200);
    expect(await ids()).toEqual([first]);
    expect(await set(first, false)).toBe(200);
    expect(await ids()).toEqual([]);
  });
});
