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

describe("operational transport reconciliation", () => {
  it("retains cancelled-order costs, prefers ledger evidence, and never adds subscription and portal guesses twice", async () => {
    const { db, sql } = database();
    const day = "2026-12-17T12:00:00Z";
    sql.exec(`INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,order_status,subtotal_bani,shipping_bani,total_bani,customer_name,customer_phone_e164,placed_at)
      VALUES('refused','QA-REFUSED','refused','refused','channel_website','cancelled',10000,1199,11199,'Fixture','0700000000','${day}'),
      ('locker','QA-LOCKER','locker','locker','channel_website','processing',10000,1199,11199,'Fixture','0700000000','${day}');
      INSERT INTO shipments(id,order_id,provider,awb,status,created_at) VALUES
      ('refused-shipment','refused','smartship','QA-REFUSED-AWB','returned','${day}'),
      ('locker-shipment','locker','sameday_eawb','QA-LOCKER-AWB','label_created','${day}');
      INSERT INTO audit_log(id,action,entity_type,entity_id,metadata_json,after_json) VALUES
      ('issue','shipping.awb.issue','shipment','refused-shipment','{"courier":"Cargus","providerCostBani":2000,"quotedProviderCostBani":2500}','{}'),
      ('portal','shipping.sameday_awb.record','shipment','locker-shipment','{}','{"portalDisplayedShippingBani":5000}');
      INSERT INTO financial_entries(id,order_id,entry_type,direction,amount_bani,currency,occurred_at,metadata_json) VALUES
      ('cost','refused','shipping','debit',1500,'RON','${day}','{"source":"shipping_cost","shipmentId":"refused-shipment","leg":"outbound"}'),
      ('credit','refused','shipping','credit',100,'RON','${day}','{"source":"shipping_cost","shipmentId":"refused-shipment","leg":"outbound"}'),
      ('subscription',NULL,'shipping','debit',7995,'RON','${day}','{"source":"shipping_cost","shipmentId":"","leg":"other"}');`);
    const result = await readCourierActivity(db, 30, new Date(day));
    expect(result.costs).toMatchObject({
      confirmedBani: 9395,
      indicativeBani: 9395,
      commonBani: 7995,
      cancelledOrderBani: 1400,
      missing: 1,
    });
    expect(result.rows.find((row) => row.service === "smartship")).toMatchObject({
      billedBani: 1400,
      documentedBani: 1400,
      estimatedBani: 0,
      exceptions: 1,
    });
    expect(result.shipments.find((row) => row.awb === "QA-REFUSED-AWB")).toMatchObject({
      order_cancelled: 1,
      confirmed: 1400,
      issued: 2000,
    });
    expect(result.shipments.find((row) => row.awb === "QA-LOCKER-AWB")).toMatchObject({
      confirmed: null,
      portal: 5000,
    });
  });

  it("keeps common-only expenses visible with no shipments and respects document dates and currency", async () => {
    const { db, sql } = database();
    sql.exec(`INSERT INTO financial_entries(id,entry_type,direction,amount_bani,currency,occurred_at,metadata_json) VALUES
      ('current','shipping','debit',1000,'RON','2026-12-17T12:00:00Z','{"shipmentId":""}'),
      ('old','shipping','debit',5000,'RON','2026-01-01T12:00:00Z','{"shipmentId":""}'),
      ('foreign','shipping','debit',5000,'EUR','2026-12-17T12:00:00Z','{"shipmentId":""}');`);
    const result = await readCourierActivity(db, 7, new Date("2026-12-17T12:00:00Z"));
    expect(result.rows).toEqual([]);
    expect(result.costs).toMatchObject({
      commonBani: 1000,
      confirmedBani: 1000,
      indicativeBani: 1000,
      missing: 0,
    });
  });
});

describe("shipment pipeline coverage", () => {
  it("flags missing marketplace AWBs while excluding cancelled and unpaid checkout attempts", async () => {
    const { db, sql } = database();
    const insert =
      sql.prepare(`INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,order_status,fulfillment_status,subtotal_bani,total_bani,customer_name,customer_phone_e164,payment_method_requested)
      VALUES(?1,?1,?1,?1,?2,?3,?4,10000,10000,'Fixture','0700000000',?5)`);
    insert.run("missing-emag", "channel_emag", "completed", "shipped", "cash_on_delivery");
    insert.run("awaiting-web", "channel_website", "processing", "packed", "cash_on_delivery");
    insert.run("cancelled-web", "channel_website", "cancelled", "unfulfilled", "cash_on_delivery");
    insert.run("unpaid-web", "channel_website", "pending", "unfulfilled", "card");
    sql.exec(
      "INSERT INTO shipments(id,order_id,provider,awb,status,created_at) VALUES('unknown-return','cancelled-web','smartship','QA-UNKNOWN','returned','2026-12-17T12:00:00Z')",
    );
    const result = await readCourierActivity(db, 7, new Date("2026-12-17T12:00:00Z"));
    expect(result.costs.cancelledOrderMissing).toBe(1);
    expect(result.pipeline).toEqual({ awaitingAwb: 1, shippedWithoutAwb: 1 });
  });
});

describe("marketplace locker classification", () => {
  it("uses the saved pickup point even when eMAG calls a FANbox delivery courier", async () => {
    const { db, sql } = database();
    const day = "2026-12-17T12:00:00Z";
    sql.exec(`INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,order_status,fulfillment_status,subtotal_bani,total_bani,customer_name,customer_phone_e164,placed_at)
      VALUES('fanbox','QA-FANBOX','fanbox','fanbox','channel_emag','completed','shipped',10000,10000,'Fixture','0700000000','${day}');
      INSERT INTO order_addresses(id,order_id,address_type,full_name,phone_e164,line1,city,county,country_code,pickup_point_id,pickup_point_provider)
      VALUES('fanbox-address','fanbox','shipping','Fixture','0700000000','Punct QA','Iași','Iași','RO','qa-locker','fancourier');
      INSERT INTO emag_order_sources(order_id,external_id,modified,financial_hash,mutation_token,status,payment_status,delivery_mode,awb_number,carrier,checked_at)
      VALUES('fanbox',99,'test','test','test',4,1,'courier','QA-FANBOX-AWB','FAN Courier','${day}');`);
    const result = await readCourierActivity(db, 7, new Date(day));
    expect(result.shipments[0]).toMatchObject({
      service: "emag",
      carrier: "FAN Courier",
      delivery_type: "locker",
    });
    expect(result.pipeline.shippedWithoutAwb).toBe(0);
  });
});

describe("shipping expense dates", () => {
  it("includes a recent return debit for an older AWB and excludes earlier debits and duplicate estimates", async () => {
    const { db, sql } = database();
    sql.exec(`INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,order_status,subtotal_bani,total_bani,customer_name,customer_phone_e164)
      VALUES('old-return','QA-OLD-RETURN','old-return','old-return','channel_website','cancelled',10000,10000,'Fixture','0700000000');
      INSERT INTO shipments(id,order_id,provider,awb,status,created_at)
      VALUES('old-awb','old-return','smartship','QA-OLD-AWB','returned','2026-12-01T12:00:00Z');
      INSERT INTO financial_entries(id,order_id,entry_type,direction,amount_bani,currency,occurred_at,metadata_json) VALUES
      ('old-debit','old-return','shipping','debit',1000,'RON','2026-12-01T12:00:00Z','{"source":"shipping_cost","shipmentId":"old-awb","leg":"outbound"}'),
      ('new-return','old-return','shipping','debit',500,'RON','2026-12-17T12:00:00Z','{"source":"shipping_cost","shipmentId":"old-awb","leg":"return"}'),
      ('new-credit','old-return','shipping','credit',100,'RON','2026-12-17T13:00:00Z','{"source":"shipping_cost","shipmentId":"old-awb","leg":"return"}');`);
    const recent = await readCourierActivity(db, 7, new Date("2026-12-17T18:00:00Z"));
    expect(recent.rows).toEqual([]);
    expect(recent.costs).toMatchObject({
      confirmedBani: 400,
      indicativeBani: 400,
      cancelledOrderBani: 400,
      commonBani: 0,
    });
    const month = await readCourierActivity(db, 30, new Date("2026-12-17T18:00:00Z"));
    expect(month.costs).toMatchObject({
      confirmedBani: 1400,
      indicativeBani: 1400,
      cancelledOrderBani: 1400,
    });
  });
});

describe("shipping readiness and SAMEDAY packages", () => {
  it("uses verified policy, real recent activity and failures instead of initial shipping flags", async () => {
    const { db, sql } = database();
    const { shippingDiagnostics, shippingMethodDiagnostic } =
      await import("./shipping-diagnostics");
    sql.exec(`UPDATE shipping_policy_configs SET validation_status='verified',use_live_quotes=1,easybox_enabled=1,locker_price_bani=1500;
      UPDATE provider_configurations SET status='ready_for_test' WHERE provider='smartship';
      INSERT INTO shipping_quotes(id,provider,method_code,courier_id,amount_bani,request_hash,expires_at) VALUES('fallback','fixed_fallback','home_delivery',0,3200,'fake','2030-01-01');`);
    const method = (code: string) => ({
      id: code,
      code,
      name: code,
      type: "locker",
      provider: "sameday",
      status: "setup_required",
    });
    const noKey = await shippingDiagnostics(db, false);
    expect(shippingMethodDiagnostic(method("manual-pickup"), noKey).status).toBe("unavailable");
    expect(shippingMethodDiagnostic(method("sameday-easybox"), noKey).status).toBe(
      "setup_required",
    );
    const enabled = await shippingDiagnostics(db, true);
    expect(enabled).toMatchObject({ status: "checkout_enabled", lastActivity: null });
    expect(
      shippingMethodDiagnostic({ ...method("smartship-international"), status: "active" }, enabled)
        .status,
    ).toBe("inactive");
    expect(shippingMethodDiagnostic(method("sameday-easybox"), enabled).status).toBe(
      "checkout_enabled",
    );
    expect(shippingMethodDiagnostic(method("sameday-home"), enabled).status).toBe("on_quote");
    sql.exec("UPDATE shipping_quotes SET provider='smartship',courier_id=15");
    expect((await shippingDiagnostics(db, true)).status).toBe("operational");
    sql.exec("UPDATE provider_configurations SET status='degraded' WHERE provider='smartship'");
    expect((await shippingDiagnostics(db, true)).status).toBe("degraded");
    sql.exec("UPDATE provider_configurations SET status='disabled' WHERE provider='smartship'");
    expect((await shippingDiagnostics(db, true)).status).toBe("disabled");
  });
  it("allocates at most five confirmed locker-to-locker costs and keeps mixed routes and customer prices separate", async () => {
    const { db, sql, actor } = database();
    const { registerSamedayAwb } = await import("./sameday-eawb-fulfillment");
    const ids: string[] = [];
    for (let i = 0; i < 8; i++) {
      const orderId = crypto.randomUUID();
      sql.exec(`INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,subtotal_bani,shipping_bani,total_bani,customer_name,customer_phone_e164,order_status,payment_method_requested,payment_status,shipping_option_requested)
      VALUES('${orderId}','ORDER${i}','token${i}','idem${i}','channel_website',10000,1500,11500,'Test','0700000000','confirmed','cash_on_delivery','unpaid','${i === 7 ? "home_delivery" : "easybox"}');
      INSERT INTO order_addresses(id,order_id,address_type,full_name,phone_e164,line1,city,county,country_code,pickup_point_id,pickup_point_provider)
      VALUES('addr${i}','${orderId}','shipping','Test','0700000000','Test','Iași','Iași','RO','locker','sameday');`);
      if (i === 7)
        sql.exec(
          `INSERT INTO shipments(id,order_id,provider,awb,status) VALUES('home','${orderId}','smartship','HOMEQA','label_created')`,
        );
      else {
        const registration = {
          orderId,
          awb: "SAMEDAYQA" + i,
          verifiedRouteAndAmount: true as const,
        };
        await registerSamedayAwb(
          db,
          i === 6
            ? { ...registration, handover: "courier" }
            : { ...registration, originLocker: "easybox Test" },
          actor,
        );
        if (i === 6)
          await expect(
            registerSamedayAwb(db, { ...registration, originLocker: "easybox Test" }, actor),
          ).rejects.toThrow("altă predare");
      }
      ids.push(String(sql.prepare("SELECT id FROM shipments WHERE order_id=?").get(orderId)!.id));
    }
    const input = (i: number) => ({
      id: crypto.randomUUID(),
      version: 0,
      shipmentId: ids[i],
      samedayPack: "lot-1",
      supplier: "SAMEDAY",
      service: "Pachet",
      leg: "outbound" as const,
      origin: "Test",
      destination: "Test",
      amountBani: 1199,
      direction: "debit" as const,
      documentReference: "INV-1",
      documentLine: String(i + 1),
      documentId: "",
      occurredOn: "2026-12-01",
      note: "",
    });
    for (const i of [6, 7])
      await expect(saveShippingCost(db, input(i), actor)).rejects.toThrow("doar pentru");
    await expect(saveShippingCost(db, { ...input(1), amountBani: 1200 }, actor)).rejects.toThrow(
      "11,99",
    );
    const first = input(0);
    await saveShippingCost(db, first, actor);
    await saveShippingCost(db, first, actor);
    await expect(
      saveShippingCost(db, { ...input(0), documentLine: "duplicate", samedayPack: "lot-2" }, actor),
    ).rejects.toThrow();
    for (let i = 1; i < 5; i++) await saveShippingCost(db, input(i), actor);
    await expect(saveShippingCost(db, input(5), actor)).rejects.toThrow("5 expedieri");
    await expect(
      saveShippingCost(
        db,
        { ...input(5), samedayPack: undefined, shipmentId: "", amountBani: 5995 },
        actor,
      ),
    ).rejects.toThrow();
    expect((await readShippingCosts(db)).totals[0].total_bani).toBe(5995);
    await saveShippingCost(
      db,
      { ...input(6), samedayPack: undefined, service: "Curier → easybox", amountBani: 1950 },
      actor,
    );
    await saveShippingCost(
      db,
      { ...input(7), samedayPack: undefined, service: "easybox → curier", amountBani: 2275 },
      actor,
    );
    const report = await readShippingCosts(db);
    expect(report.packs).toEqual([{ code: "LOT-1", used: 5 }]);
    expect(report.shipments.every((r) => r.shipping_bani === 1500)).toBe(true);
    expect(report.shipments.find((r) => r.id === ids[6])).toMatchObject({
      route: "courier_easybox",
      confirmed_cost_bani: 1950,
    });
    expect(report.totals[0].total_bani).toBe(10220);
    await saveShippingCost(db, { ...first, version: 1, samedayPack: "lot-2" }, actor);
    await saveShippingCost(db, input(5), actor);
    expect((await readShippingCosts(db)).packs).toEqual(
      expect.arrayContaining([
        { code: "LOT-1", used: 5 },
        { code: "LOT-2", used: 1 },
      ]),
    );
  });
});
