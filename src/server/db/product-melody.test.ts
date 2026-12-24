import { afterEach, describe, expect, it, vi } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { listPublicCatalog } from "./catalog.repository";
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
