import { afterEach, describe, expect, it, vi } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { publicProductAudio } from "../api/product-experience";
import { handleWorkshop } from "../api/workshop";
import { listPublicCatalog } from "./catalog.repository";
vi.mock("@/lib/admin-auth", () => ({ authenticateAdminRequest: vi.fn() }));
const databases: DatabaseSync[] = [];
function database() {
  const sql = new DatabaseSync(":memory:");
  databases.push(sql);
  for (const name of readdirSync(resolve("cloudflare/d1/migrations")).sort())
    sql.exec(readFileSync(resolve("cloudflare/d1/migrations", name), "utf8"));
  sql.exec(readFileSync(resolve("cloudflare/d1/seed/0001_music_boxes.sql"), "utf8"));
  const prepare = (query: string) => {
    let values: Array<string | number | null> = [];
    const statement = {
      bind(...args: Array<string | number | null>) {
        values = args;
        return statement;
      },
      async first() {
        return sql.prepare(query).get(...values) ?? null;
      },
      async all() {
        const results = sql.prepare(query).all(...values);
        return {
          success: true,
          results,
          meta: { changes: Number(sql.prepare("SELECT changes() n").get()!.n) },
        };
      },
      async run() {
        const result = sql.prepare(query).run(...values);
        return { success: true, results: [], meta: { changes: Number(result.changes) } };
      },
    };
    return statement;
  };
  const db = {
    prepare,
    async batch(statements: Array<ReturnType<typeof prepare>>) {
      sql.exec("BEGIN");
      try {
        const results = [];
        for (const statement of statements) results.push(await statement.all());
        sql.exec("COMMIT");
        return results;
      } catch (e) {
        sql.exec("ROLLBACK");
        throw e;
      }
    },
  } as unknown as D1Database;
  const actor = String(sql.prepare("SELECT id FROM admin_users LIMIT 1").get()!.id);
  return { sql, db, actor };
}
afterEach(() => {
  vi.unstubAllGlobals();
  for (const db of databases.splice(0)) db.close();
});

describe("product-specific melody display correction", () => {
  it("preserves the recording, mechanism and historical order while updating current catalog copy", async () => {
    const { db, sql } = database();
    sql.exec(`UPDATE products SET description='Modelul cântă La Vie en Rose.',editorial_json='{"melody":"La Vie en Rose"}',details_json='["Melodie: La Vie en Rose"]' WHERE id='product_kitten';
    INSERT INTO product_media(id,product_id,media_type,source_url,title,usage_type) VALUES('qa-original-recording','product_kitten','audio','/qa-original.mp3','Înregistrare originală','audio');
    INSERT INTO product_audio_config(product_id,media_id,display_name) VALUES('product_kitten','qa-original-recording','La Vie en Rose');
    INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,subtotal_bani,total_bani,customer_name,customer_phone_e164) VALUES('qa','QA','qa','qa','channel_trendyol',11900,11900,'Client QA','+40700000000');
    INSERT INTO order_items(id,order_id,product_id,variant_id,sku,product_name,melody_name,quantity,unit_price_bani,tax_rate_bps,line_subtotal_bani,line_total_bani) VALUES('qa-item','qa','product_kitten','variant_kitten_standard','CM-KITTEN','Produs istoric','La Vie en Rose',1,11900,0,11900,11900);`);
    const before = sql
      .prepare("SELECT melody_id FROM product_variants WHERE product_id='product_kitten'")
      .get();
    sql.exec(
      readFileSync(resolve("cloudflare/d1/migrations/0143_kitten_melody_display.sql"), "utf8"),
    );
    expect(
      sql
        .prepare(
          "SELECT media_id,display_name FROM product_audio_config WHERE product_id='product_kitten'",
        )
        .get(),
    ).toMatchObject({ media_id: "qa-original-recording", display_name: "You Are My Sunshine" });
    expect(
      sql.prepare("SELECT melody_id FROM product_variants WHERE product_id='product_kitten'").get(),
    ).toEqual(before);
    expect(
      sql.prepare("SELECT melody_name FROM order_items WHERE id='qa-item'").get(),
    ).toMatchObject({ melody_name: "La Vie en Rose" });
    expect((await listPublicCatalog(db)).find((p) => p.slug === "kitten")).toMatchObject({
      melody: "You Are My Sunshine",
    });
    const after = sql
      .prepare(
        "SELECT version,description,editorial_json,details_json FROM products WHERE id='product_kitten'",
      )
      .get();
    expect(JSON.stringify(after)).not.toContain("La Vie en Rose");
    sql.exec(
      readFileSync(resolve("cloudflare/d1/migrations/0143_kitten_melody_display.sql"), "utf8"),
    );
    expect(
      sql
        .prepare(
          "SELECT version,description,editorial_json,details_json FROM products WHERE id='product_kitten'",
        )
        .get(),
    ).toEqual(after);
  });

  it("renames only the Kitten and Moon passage and preserves both assigned audio references", async () => {
    const { db, sql } = database();
    sql.exec(readFileSync(resolve("cloudflare/d1/seed/0002_vinted_catalog.sql"), "utf8"));
    sql.exec(`UPDATE products SET description='Modelul cântă You Are My Sunshine.',
      editorial_json='{"melody":"You Are My Sunshine"}',details_json='["Melodie: You Are My Sunshine"]'
      WHERE id='product_kitten';
      INSERT INTO product_media(id,product_id,media_type,source_url,title,usage_type) VALUES
        ('qa-kitten','product_kitten','audio','/qa-kitten.wav','Kitten recording','audio'),
        ('qa-sunshine','product_sunshine','audio','/qa-sunshine.wav','Sunshine recording','audio');
      INSERT INTO product_audio_config(product_id,media_id,display_name) VALUES
        ('product_kitten','qa-kitten','You Are My Sunshine'),
        ('product_sunshine','qa-sunshine','You Are My Sunshine');`);
    const variants = sql.prepare("SELECT * FROM product_variants ORDER BY id").all();
    const migration = readFileSync(
      resolve("cloudflare/d1/migrations/0162_kitten_refrain_display.sql"),
      "utf8",
    );
    sql.exec(migration);
    const readPassages = () =>
      sql
        .prepare(
          "SELECT product_id,media_id,display_name,version FROM product_audio_config ORDER BY product_id",
        )
        .all();
    const passages = readPassages();
    expect(passages).toMatchObject([
      {
        product_id: "product_kitten",
        media_id: "qa-kitten",
        display_name: "You Are My Sunshine - Refren",
      },
      {
        product_id: "product_sunshine",
        media_id: "qa-sunshine",
        display_name: "You Are My Sunshine",
      },
    ]);
    const catalog = await listPublicCatalog(db);
    expect(catalog.find(({ slug }) => slug === "kitten")).toMatchObject({
      melody: "You Are My Sunshine - Refren",
      description: "Modelul cântă You Are My Sunshine - Refren.",
    });
    expect(catalog.find(({ slug }) => slug === "sunshine")?.melody).toBe("You Are My Sunshine");
    expect(sql.prepare("SELECT * FROM product_variants ORDER BY id").all()).toEqual(variants);
    const copy = sql.prepare(
      "SELECT description, details_json, editorial_json, version FROM products WHERE id='product_kitten'",
    );
    const revised = copy.get();
    sql.exec(migration);
    expect(readPassages()).toEqual(passages);
    expect(copy.get()).toEqual(revised);
  });
});

it("publishes the two independent recordings and keeps one old refrain mechanism only in Atelier", async () => {
  const { db, sql } = database();
  sql.exec(readFileSync(resolve("cloudflare/d1/seed/0002_vinted_catalog.sql"), "utf8"));
  sql.exec(
    readFileSync(resolve("cloudflare/d1/migrations/0145_falling_in_love_product.sql"), "utf8"),
  );
  sql.exec(`UPDATE products SET
    description='Modelul cântă You Are My Sunshine - Refren.',
    details_json='["Melodie: You Are My Sunshine - Refren"]' WHERE id='product_kitten';
    UPDATE inventory_levels SET on_hand_quantity=8,reserved_quantity=2,safety_stock_quantity=1
    WHERE variant_id='variant_kitten_standard' AND location_id='location_main';
    INSERT INTO studio_compatibility(body_product_id,mechanism_variant_id,verified) VALUES
      ('product_kitten','variant_kitten_standard',1),('product_sunshine','variant_kitten_standard',0)
    ON CONFLICT(body_product_id,mechanism_variant_id) DO UPDATE SET verified=excluded.verified;
    INSERT INTO product_media(id,product_id,variant_id,media_type,r2_key,title,usage_type,
      status,rights_status,public_access,marketing_approved) VALUES
      ('qa-refrain','product_kitten','variant_kitten_standard','audio','audio/old-refrain','Refren','audio','active','cleared',1,1);
    INSERT INTO product_audio_config(product_id,media_id,display_name,public_enabled,status)
    VALUES('product_kitten','qa-refrain','You Are My Sunshine - Refren',1,'active')
    ON CONFLICT(product_id) DO UPDATE SET media_id=excluded.media_id,display_name=excluded.display_name,public_enabled=1,status='active';`);

  const migration = readFileSync(
    resolve("cloudflare/d1/migrations/0166_product_falling_in_love_audio.sql"),
    "utf8",
  );
  sql.exec(migration);
  const env = { DB: db, APP_ENV: "production" } as Env;
  const stock = sql.prepare(
    "SELECT on_hand_quantity,reserved_quantity,safety_stock_quantity FROM inventory_levels WHERE variant_id=? AND location_id='location_main'",
  );
  expect(stock.get("variant_kitten_standard")).toEqual({
    on_hand_quantity: 20,
    reserved_quantity: 2,
    safety_stock_quantity: 1,
  });
  expect(stock.get("variant_atelier_sunshine_refrain")).toEqual({
    on_hand_quantity: 1,
    reserved_quantity: 0,
    safety_stock_quantity: 0,
  });
  expect(stock.get("variant_falling_in_love_standard")?.on_hand_quantity).toBe(10);
  expect(
    sql
      .prepare("SELECT product_id,variant_id,r2_key FROM product_media WHERE id='qa-refrain'")
      .get(),
  ).toEqual({
    product_id: "product_atelier_sunshine_refrain",
    variant_id: null,
    r2_key: "audio/old-refrain",
  });
  expect(
    sql
      .prepare(
        "SELECT quantity_delta FROM inventory_movements WHERE id='kitten-stock-adjustment-0166'",
      )
      .get(),
  ).toEqual({ quantity_delta: 12 });

  const published = await publicProductAudio(env);
  expect(published).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        slug: "kitten",
        display_name: "Can’t Help Falling in Love",
        media_id: "audio_kitten_falling_in_love_0166",
        duration_seconds: 15,
      }),
      expect.objectContaining({
        slug: "falling-in-love",
        display_name: "Can’t Help Falling in Love",
        media_id: "audio_falling_in_love_0166",
        duration_seconds: 15,
      }),
    ]),
  );
  expect(published.some(({ media_id }) => media_id === "qa-refrain")).toBe(false);
  const catalog = await listPublicCatalog(db);
  expect(catalog.find(({ slug }) => slug === "kitten")).toMatchObject({
    melody: "Can’t Help Falling in Love",
    description: "Modelul cântă Can’t Help Falling in Love.",
  });
  expect(catalog.some(({ slug }) => slug === "atelier-sunshine-refrain")).toBe(false);

  const getWorkshop = async () => {
    const response = await handleWorkshop(
      new Request("https://cutiutamagica.eu/api/v1/workshop"),
      env,
    );
    expect(response?.status).toBe(200);
    return response!.json() as Promise<{ data: { mechanisms: Array<{ slug: string }> } }>;
  };
  const mechanisms = (await getWorkshop()).data.mechanisms;
  expect(mechanisms.filter(({ slug }) => slug === "atelier-sunshine-refrain")).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        body: "kitten",
        verified: 1,
        available: 1,
        auditionUrl: "/media/qa-refrain",
      }),
      expect.objectContaining({ body: "sunshine", verified: 0 }),
    ]),
  );
  sql.exec(`UPDATE inventory_levels SET on_hand_quantity=0 WHERE variant_id='variant_atelier_sunshine_refrain';
    UPDATE inventory_levels SET on_hand_quantity=19 WHERE variant_id='variant_kitten_standard'`);
  sql.exec(migration);
  expect(stock.get("variant_kitten_standard")?.on_hand_quantity).toBe(19);
  expect(stock.get("variant_atelier_sunshine_refrain")?.on_hand_quantity).toBe(0);
  expect((await getWorkshop()).data.mechanisms).toContainEqual(
    expect.objectContaining({ body: "kitten", slug: "atelier-sunshine-refrain", available: 0 }),
  );
  expect(sql.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
});
