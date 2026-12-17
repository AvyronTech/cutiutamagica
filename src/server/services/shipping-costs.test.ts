import { afterEach, describe, expect, it, vi } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { readShippingCosts, saveShippingCost } from "./shipping-costs";
import { readCourierActivity } from "./commerce-admin-insights";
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

describe("shipping cost evidence", () => {
  it("books actual costs once, versions corrections and synchronizes carrier totals", async () => {
    const { db, sql, actor } = database();
    sql.exec(`INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,subtotal_bani,shipping_bani,total_bani,customer_name,customer_phone_e164) VALUES('qa-order','QA-COST','qa-cost-token','qa-cost-idem','channel_website',11900,1199,13099,'Client QA','+40700000000');
      INSERT INTO shipments(id,order_id,provider,awb,status) VALUES('qa-shipment','qa-order','sameday_eawb','QA-AWB-001','label_created');`);
    const input = {
      id: crypto.randomUUID(),
      version: 0,
      shipmentId: "qa-shipment",
      supplier: "SAMEDAY",
      service: "Locker la locker · Easy Start",
      leg: "outbound" as const,
      origin: "Locker de predare QA",
      destination: "Locker de ridicare QA",
      amountBani: 1199,
      direction: "debit" as const,
      documentReference: "QA-INV-1",
      documentLine: "1",
      documentId: "",
      occurredOn: new Date().toISOString().slice(0, 10),
      note: "Confirmare de test",
    };
    await saveShippingCost(db, input, actor);
    await saveShippingCost(db, input, actor);
    expect(sql.prepare("SELECT COUNT(*) AS n FROM financial_entries").get()).toMatchObject({
      n: 1,
    });
    await expect(
      saveShippingCost(
        db,
        { ...input, id: crypto.randomUUID(), supplier: "sameday", documentReference: "qa-inv-1" },
        actor,
      ),
    ).rejects.toThrow(/deja înregistrată/);
    await expect(
      saveShippingCost(
        db,
        { ...input, id: crypto.randomUUID(), documentReference: "QA-INV-2", documentId: "missing" },
        actor,
      ),
    ).rejects.toThrow(/Documentul/);
    await saveShippingCost(db, { ...input, version: 1, amountBani: 1299 }, actor);
    await expect(
      saveShippingCost(db, { ...input, version: 1, amountBani: 1399 }, actor),
    ).rejects.toThrow(/modificată/);
    await saveShippingCost(
      db,
      {
        ...input,
        id: crypto.randomUUID(),
        documentReference: "QA-STORNO",
        direction: "credit",
        amountBani: 100,
      },
      actor,
    );
    expect((await readShippingCosts(db)).shipments[0]).toMatchObject({
      confirmed_cost_bani: 1199,
      cost_count: 2,
      shipping_bani: 1199,
    });
    expect((await readCourierActivity(db, 30)).rows[0]).toMatchObject({
      billedBani: 1199,
      rated: 1,
    });
    expect(
      sql.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action='shipping.cost.save'").get(),
    ).toMatchObject({ n: 3 });
    await saveShippingCost(
      db,
      {
        ...input,
        id: crypto.randomUUID(),
        shipmentId: "",
        documentReference: "QA-ABONAMENT-COMUN",
        documentLine: "1",
        service: "Cost comun verificat",
        leg: "other",
        amountBani: 7995,
      },
      actor,
    );
    expect((await readShippingCosts(db)).totals).toEqual([
      expect.objectContaining({ currency: "RON", total_bani: 9194 }),
    ]);
    expect((await readShippingCosts(db)).shipments[0]).toMatchObject({ confirmed_cost_bani: 1199 });
    expect(sql.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  });
  it("keeps missing values unknown, accepts documented zero and prevents double booking incident costs", async () => {
    const { db, sql, actor } = database();
    sql.exec(`INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,subtotal_bani,total_bani,customer_name,customer_phone_e164) VALUES('qa-order','QA-ZERO','qa-zero-token','qa-zero-idem','channel_website',11900,11900,'Client QA','+40700000000');
      INSERT INTO shipments(id,order_id,provider,awb,status) VALUES('qa-shipment','qa-order','sameday_eawb','QA-AWB-ZERO','label_created');`);
    expect((await readShippingCosts(db)).shipments[0]).toMatchObject({
      confirmed_cost_bani: null,
      cost_count: 0,
    });
    const input = {
      id: crypto.randomUUID(),
      version: 0,
      shipmentId: "qa-shipment",
      supplier: "Curier QA",
      service: "Inclus în abonament",
      leg: "outbound" as const,
      origin: "Locker QA",
      destination: "Adresă QA",
      amountBani: 0,
      direction: "debit" as const,
      documentReference: "QA-ABONAMENT",
      documentLine: "1",
      documentId: "",
      occurredOn: new Date().toISOString().slice(0, 10),
      note: "",
    };
    await saveShippingCost(db, input, actor);
    expect((await readShippingCosts(db)).shipments[0]).toMatchObject({
      confirmed_cost_bani: 0,
      cost_count: 1,
    });
    sql.exec(
      `INSERT INTO financial_entries(id,order_id,entry_type,direction,amount_bani,currency,occurred_at,external_id,metadata_json) VALUES('legacy-return','qa-order','shipping','debit',1000,'RON','2026-12-17','QA-RETUR','{"source":"delivery_failure","leg":"return"}');`,
    );
    await expect(
      saveShippingCost(
        db,
        { ...input, id: crypto.randomUUID(), leg: "return", documentReference: "QA-RETUR" },
        actor,
      ),
    ).rejects.toThrow(/incidentul/);
  });
});
