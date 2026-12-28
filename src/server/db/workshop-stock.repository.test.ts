import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { expect, it } from "vitest";
import { readWorkshopStockOverview } from "./workshop-stock.repository";

it("keeps the finished box, the same-title model and the separate Atelier stock distinct", async () => {
  const sql = new DatabaseSync(":memory:");
  try {
    const directory = "cloudflare/d1/migrations/";
    for (const migration of readdirSync(directory)
      .filter((name) => name.endsWith(".sql"))
      .sort()) {
      if (migration.startsWith("0019_")) {
        for (const seed of ["0001_music_boxes", "0002_vinted_catalog", "0003_vinted_prices"])
          sql.exec(readFileSync(`cloudflare/d1/seed/${seed}.sql`, "utf8"));
      }
      sql.exec(readFileSync(directory + migration, "utf8"));
    }
    sql.exec(`
      UPDATE inventory_levels SET reserved_quantity=2,safety_stock_quantity=1
      WHERE variant_id='variant_kitten_standard' AND location_id='location_main';
      UPDATE studio_compatibility SET verified=1
      WHERE mechanism_variant_id='variant_atelier_sunshine_refrain' AND body_product_id='product_kitten';
      INSERT INTO stock_locations(id,code,name,location_type,active)
      VALUES('qa-stock-inactive','QA-STOCK-INACTIVE','QA archived stock','warehouse',0);
      INSERT INTO inventory_levels(id,variant_id,location_id,on_hand_quantity)
      VALUES('qa-balance-inactive','variant_kitten_standard','qa-stock-inactive',40);
      UPDATE studio_materials SET on_hand=4,reserved=1 WHERE id='extra-mechanism-falling-in-love';
      INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,subtotal_bani,total_bani,customer_name,customer_phone_e164)
      VALUES('qa-stock-order','QA-STOCK-ORDER','qa-stock-token','qa-stock-order-key','channel_trendyol',11900,11900,'Fictiv','+40700000000');
      INSERT INTO order_items(id,order_id,product_id,variant_id,sku,product_name,quantity,unit_price_bani,tax_rate_bps,line_subtotal_bani,line_total_bani)
      VALUES('qa-stock-line','qa-stock-order','product_falling_in_love','variant_falling_in_love_standard','CM-FALLING-IN-LOVE','Fictiv',1,11900,0,11900,11900);
      INSERT INTO inventory_reservations(id,variant_id,location_id,order_id,quantity,status,expires_at)
      VALUES('qa-stock-used','variant_falling_in_love_standard','location_main','qa-stock-order',1,'consumed',CURRENT_TIMESTAMP);
      INSERT INTO studio_material_reservations(item_id,material_id,units,state)
      VALUES('qa-stock-line','extra-mechanism-falling-in-love',2,'held');
      UPDATE studio_material_reservations SET state='consumed' WHERE item_id='qa-stock-line';
    `);
    const db = {
      prepare: (query: string) => sql.prepare(query),
      batch: async (statements: ReturnType<DatabaseSync["prepare"]>[]) =>
        statements.map((statement) => ({ results: statement.all() })),
    } as unknown as D1Database;

    const { variants, materialConsumption } = await readWorkshopStockOverview(db);
    const kitten = variants.find(({ sku }) => sku === "CM-KITTEN");
    const heart = variants.find(({ sku }) => sku === "CM-FALLING-IN-LOVE");
    const refrain = variants.find(({ sku }) => sku === "CM-MECH-SUN-REF");
    expect(variants.filter(({ sku }) => sku === "CM-KITTEN")).toHaveLength(1);
    expect(kitten).toMatchObject({
      kind: "box",
      melody: "Can’t Help Falling in Love",
      audio: "approved",
      audioSeconds: 15,
      physical: 20,
      reserved: 2,
      safety: 1,
      available: 17,
    });
    expect(heart).toMatchObject({
      kind: "box",
      melody: kitten?.melody,
      physical: 10,
      available: 10,
      consumed: 1,
    });
    expect(
      variants.filter((row) => ["fairy", "starwars-dad", "hp-always"].includes(row.slug)),
    ).toEqual([]);
    expect(
      sql
        .prepare(
          "SELECT count(*) n FROM products WHERE slug IN ('fairy','starwars-dad','hp-always')",
        )
        .get()?.n,
    ).toBe(3);
    const spare = variants.find(({ sku }) => sku === "CM-MECH-CHFIL");
    expect(spare).toMatchObject({
      kind: "workshop-mechanism",
      melody: kitten?.melody,
      physical: 20,
      available: 20,
      audio: "approved",
    });
    expect(
      spare?.compatibility
        .filter((c) => c.verified)
        .map((c) => c.slug)
        .sort(),
    ).toEqual(["kitten", "sunshine"]);
    expect(
      sql
        .prepare(
          "SELECT count(*) n FROM channel_listings WHERE product_id='product_atelier_falling_in_love'",
        )
        .get()?.n,
    ).toBe(0);
    sql.exec(
      "UPDATE inventory_levels SET on_hand_quantity=17 WHERE variant_id='variant_atelier_falling_in_love'",
    );
    for (const file of ["0167_atelier_falling_in_love", "0168_atelier_commercial_return"])
      sql.exec(readFileSync(directory + file + ".sql", "utf8"));
    expect(
      sql
        .prepare(
          "SELECT on_hand_quantity FROM inventory_levels WHERE variant_id='variant_atelier_falling_in_love'",
        )
        .get()?.on_hand_quantity,
    ).toBe(17);
    expect(
      sql
        .prepare(
          "SELECT sum(quantity_delta) n FROM inventory_movements WHERE variant_id='variant_atelier_falling_in_love'",
        )
        .get()?.n,
    ).toBe(20);
    const policy = sql
      .prepare(
        "SELECT version,json_extract(content_json,'$.workshopBenefit') benefit FROM policy_versions WHERE policy_type='returns' AND status='active' AND locale='ro-RO'",
      )
      .all();
    expect(policy).toEqual([
      {
        version: "atelier-3-v2",
        benefit: expect.stringContaining("3 zile calendaristice de la primire"),
      },
    ]);
    expect(policy[0].benefit).toContain("Drepturile legale");
    expect(refrain).toMatchObject({
      kind: "workshop-mechanism",
      melody: "You Are My Sunshine - Refren",
      physical: 1,
      reserved: 0,
      available: 1,
    });
    expect(refrain?.compatibility).toContainEqual(
      expect.objectContaining({ slug: "kitten", verified: true }),
    );
    expect(variants.find(({ slug }) => slug === "atelier-la-vie-en-rose")).toMatchObject({
      kind: "workshop-mechanism",
      physical: 3,
      audio: "approved",
      audioSeconds: 15,
    });
    expect(materialConsumption).toContainEqual({
      id: "extra-mechanism-falling-in-love",
      consumed: 2,
    });
  } finally {
    sql.close();
  }
});
