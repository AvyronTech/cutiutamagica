import { customerOrderSnapshot } from "./services/customer-order-email";
import {
  registerInvoiceCandidates,
  processAutomaticInvoice,
  reconcileInvoiceWorkflows,
  enqueueAutomaticInvoices,
  deliverAutomaticInvoiceEmail,
} from "./services/order-invoice-workflow";
import { readDeliveryFailures, reviewDeliveryFailure } from "./services/delivery-failures";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { credential, storeCredential, saveSetting } from "./services/growth-settings";
import { processOwnerReports } from "./services/owner-reports";
import { researchProduct, rankSupplierResults } from "./services/supplier-research";
import { listPublicCatalog } from "./db/catalog.repository";
import { previousMonth, reportSettingsSchema, marketplaceForUrl } from "@/lib/growth-contracts";
import type { CommerceEnv } from "./integrations/provider-runtime";
import { readProviderJson } from "./integrations/provider-runtime";
import { EmailDeliveryUncertainError, sendEmail } from "./integrations/resend";
import { checkConnection, syncTraffic } from "./services/traffic-integrations";
import {
  readAnalyticsOverview,
  readCommerceOverview,
  readDashboardOrderTrend,
  readStatisticsBoard,
} from "./services/analytics-overview";
import {
  readInvoiceWorkflowPage,
  readBillingOrderActivity,
  readCourierActivity,
} from "./services/commerce-admin-insights";
import {
  getAdminCommerceOperations,
  listAdminInvoiceArchive,
} from "./db/commerce-operations.repository";
import { readTrafficOverview } from "./services/traffic-overview";
import {
  checkCustomerShipment,
  enqueueTrackingChecks,
  getAdminShippingInsightsData,
  refreshSmartShipTracking,
  refreshCarrierTracking,
} from "./services/shipping-insights";
import {
  createSmartShipAwb,
  diagnoseSmartShipQuote,
  getSmartShipAccountOverview,
  quoteSmartShip,
  resolveSmartShipCity,
  parseSmartShipTracking,
} from "./integrations/smartship";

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
        return { success: true, results: sql.prepare(query).all(...values) };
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
describe("growth and commerce integration", () => {
  it("falls back after a recipient-policy rejection and deduplicates the accepted email", async () => {
    const { db, sql } = database();
    const send = vi.fn().mockRejectedValue(
      Object.assign(new Error("Recipient denied"), {
        code: "E_RECIPIENT_NOT_ALLOWED",
      }),
    );
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ id: "resend-synthetic-1" }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const env = {
      DB: db,
      APP_ENV: "production",
      EMAIL: { send },
      RESEND_API_KEY: "synthetic-key",
    } as unknown as CommerceEnv;
    const input = {
      to: "customer@example.test",
      subject: "Test",
      text: "Test",
      html: "<p>Test</p>",
      idempotencyKey: "synthetic-order/1",
      entityType: "order",
      entityId: "order-1",
    };
    await sendEmail(env, input);
    await sendEmail(env, input);
    expect(send).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(
      sql.prepare("SELECT provider,status FROM provider_operations WHERE status='succeeded'").get(),
    ).toMatchObject({ provider: "resend", status: "succeeded" });
  });

  it("holds an uncertain Cloudflare send for reconciliation instead of switching providers", async () => {
    const { db } = database();
    const send = vi.fn().mockRejectedValue(new Error("Connection interrupted"));
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const env = {
      DB: db,
      APP_ENV: "production",
      EMAIL: { send },
      RESEND_API_KEY: "synthetic-key",
    } as unknown as CommerceEnv;
    const input = {
      to: "customer@example.test",
      subject: "Test",
      text: "Test",
      html: "<p>Test</p>",
      idempotencyKey: "synthetic-order/2",
      entityType: "order",
      entityId: "order-2",
    };
    await expect(sendEmail(env, input)).rejects.toBeInstanceOf(EmailDeliveryUncertainError);
    await expect(sendEmail(env, input)).rejects.toBeInstanceOf(EmailDeliveryUncertainError);
    expect(send).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("resolves a Bucharest easybox sector through the city and separate sector", async () => {
    const { db, actor } = database();
    const env = {
      DB: db,
      INTEGRATION_ENCRYPTION_KEY: btoa("s".repeat(32)),
      CACHE: { get: async () => null, put: async () => undefined },
    } as unknown as CommerceEnv;
    await storeCredential(env, "smartship", "test-smartship-key", actor);
    vi.stubGlobal(
      "fetch",
      vi.fn((input: string) =>
        Promise.resolve(
          Response.json(
            new URL(input).pathname === "/geolocation/counties"
              ? { counties: [{ id: 1, county: "Bucuresti" }] }
              : { cities: [{ id: 255154, city: "Bucuresti" }] },
          ),
        ),
      ),
    );

    expect(await resolveSmartShipCity(env, "București", "Sectorul 1")).toBe(255154);
    expect(await resolveSmartShipCity(env, "Bucuresti", "Sector 2")).toBe(255154);
  });
  it("returns honest empty shipping statistics before the first AWB", async () => {
    const { db } = database();
    const insights = await getAdminShippingInsightsData(db);
    expect(insights.summary).toMatchObject({
      total: 0,
      inTransit: 0,
      delivered: 0,
      quotes30d: 0,
    });
    expect(insights.shipments).toEqual([]);
  });
  it("reads bounded SmartShip account statistics without exposing recipient or IBAN data", async () => {
    const { db, actor } = database();
    const env = { DB: db, INTEGRATION_ENCRYPTION_KEY: btoa("s".repeat(32)) } as CommerceEnv;
    await storeCredential(env, "smartship", "test-smartship-key", actor);
    const fixtures: Record<string, unknown> = {
      "/account/balance": {
        status: 200,
        balance: 10,
        credit_limit: 50,
        available_for_shipping: 60,
        currency: "RON",
      },
      "/awbs?per_page=10": {
        status: 200,
        total_awbs_count: 2,
        awbs: [
          {
            awb: "AWB123",
            status: 1,
            courier_name: "Cargus",
            order_id: "CM-1",
            recipient_name: "Private",
          },
        ],
      },
      "/payouts?per_page=5": {
        status: 200,
        total_payouts_count: 1,
        payouts: [
          { number: "PN1", date: "2026-10-17", valoare: 100, awb_count: 1, iban: "PRIVATE" },
        ],
      },
      "/invoices?per_page=5": {
        status: 200,
        total_invoices_count: 1,
        invoices: [
          {
            number: "SS1",
            date: "2026-10-17",
            total: 20,
            currency: "RON",
            pdf_link: "https://smartship.ro/factura/example",
          },
        ],
      },
    };
    vi.stubGlobal(
      "fetch",
      vi.fn((input: string) => {
        const path = new URL(input).pathname + new URL(input).search;
        return Promise.resolve(
          new Response(JSON.stringify(fixtures[path] ?? { status: 404 }), {
            status: fixtures[path] ? 200 : 404,
          }),
        );
      }),
    );
    const overview = await getSmartShipAccountOverview(env);
    expect(overview).toMatchObject({
      balance: { availableForShipping: 60 },
      shipments: { total: 2, recent: [{ awb: "AWB123" }] },
      payouts: { total: 1 },
      invoices: { total: 1 },
      errors: [],
    });
    expect(JSON.stringify(overview)).not.toContain("Private");
    expect(JSON.stringify(overview)).not.toContain("PRIVATE");
  });
  it("isolates a SmartShip quote rejection without creating an AWB or exposing sender contact data", async () => {
    const { db, actor } = database();
    const env = { DB: db, INTEGRATION_ENCRYPTION_KEY: btoa("s".repeat(32)) } as CommerceEnv;
    await storeCredential(env, "smartship", "test-smartship-key", actor);
    const paths: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((input: string, init?: RequestInit) => {
        paths.push(new URL(input).pathname);
        const body = JSON.parse(String(init?.body)) as {
          show_byoc: number;
          sender: { name: string };
        };
        const payload =
          body.sender.name === "Atelier Test SRL"
            ? { status: 91929, message: "Contact: atelier@test.ro 0720123456" }
            : {
                status: 200,
                costs: [
                  { courier_id: 5, courier_name: "Necesită imprimare", cost: 11 },
                  { courier_id: 1, courier_name: "Curier eligibil", cost: 23.81 },
                ],
              };
        return Promise.resolve(new Response(JSON.stringify(payload), { status: 200 }));
      }),
    );
    const result = await diagnoseSmartShipQuote(
      env,
      {
        name: "Atelier Test SRL",
        address: "Str. Test 6A",
        email: "atelier@test.ro",
        phone: "0720123456",
        cityId: 259539,
        sector: 0,
      },
      { weightKg: 0.35, lengthCm: 12, widthCm: 8, heightCm: 6 },
    );
    expect(paths).toEqual(["/cost", "/cost", "/cost"]);
    expect(
      result.probes.map(({ variant, providerStatus, courierCount }) => ({
        variant,
        providerStatus,
        courierCount,
      })),
    ).toEqual([
      { variant: "configured", providerStatus: 91929, courierCount: 0 },
      { variant: "without_own_contracts", providerStatus: 91929, courierCount: 0 },
      { variant: "documented_sample", providerStatus: 200, courierCount: 2 },
    ]);
    expect(result.probes[2].eligibleOffers).toEqual([
      { courier: "Curier eligibil", costRon: 23.81 },
    ]);
    expect(JSON.stringify(result)).not.toContain("atelier@test.ro");
    expect(JSON.stringify(result)).not.toContain("0720123456");
  });
  it("sends ASCII delivery text to SmartShip for quotes and AWBs while preserving customer data", async () => {
    const { db, actor } = database();
    const env = { DB: db, INTEGRATION_ENCRYPTION_KEY: btoa("s".repeat(32)) } as CommerceEnv;
    await storeCredential(env, "smartship", "test-smartship-key", actor);
    const bodies: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((input: string, init?: RequestInit) => {
        bodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
        const result =
          new URL(input).pathname === "/cost"
            ? {
                status: 200,
                costs: [{ courier_id: 12, courier_name: "SAMEDAY Easybox", cost: 15 }],
              }
            : { status: 200, awb: "AWB123" };
        return Promise.resolve(new Response(JSON.stringify(result), { status: 200 }));
      }),
    );
    const sender = {
      name: "Cutiuța Magică",
      address: "Str. Prof. Anton Șesan 6A, Iași",
      phone: "0720123456",
      email: "atelier@example.test",
      cityId: 259539,
    };
    const recipient = {
      name: "Ana Țăran",
      address: "Șoseaua Florilor 8, București",
      phone: "0720333444",
      email: "ana@example.test",
      cityId: 255154,
      sector: 1,
    };
    const shipment = {
      packageContent: "Jucării și cutiuțe muzicale",
      parcels: 1,
      weightKg: 0.35,
      lengthCm: 12,
      widthCm: 8,
      heightCm: 6,
      cashOnDeliveryRon: 0,
    };
    expect(await quoteSmartShip(env, { sender, recipient, content: shipment })).toHaveLength(1);
    expect(
      await createSmartShipAwb(env, {
        courierId: 12,
        useOwnContract: false,
        sender,
        recipient,
        content: shipment,
      }),
    ).toMatchObject({ awb: "AWB123" });
    expect(bodies).toHaveLength(2);
    for (const body of bodies) {
      expect(body.sender).toMatchObject({
        name: "Cutiuta Magica",
        address: "Str. Prof. Anton Sesan 6A, Iasi",
      });
      expect(body.recipient).toMatchObject({
        name: "Ana Taran",
        address: "Soseaua Florilor 8, Bucuresti",
      });
      expect(body.content).toMatchObject({ package_content: "Jucarii si cutiute muzicale" });
    }
    expect(sender.name).toBe("Cutiuța Magică");
    expect(recipient.address).toBe("Șoseaua Florilor 8, București");
  });
  it("refreshes one AWB twice without duplicating tracking events", async () => {
    const { db, sql, actor } = database();
    const channel = { id: "channel_website" };
    sql
      .prepare(
        `INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,
       order_status,fulfillment_status,subtotal_bani,total_bani,customer_name,customer_phone_e164)
       VALUES('order-tracking','CM-TRACK-1','token-tracking','idem-tracking',?1,
       'confirmed','packed',1000,1000,'Client Test','+40712345678')`,
      )
      .run(channel.id);
    sql
      .prepare(
        `INSERT INTO shipments(id,order_id,provider,external_shipment_id,awb,status)
       VALUES('shipment-tracking','order-tracking','smartship','AWB123','AWB123','label_created')`,
      )
      .run();
    const sendBatch = vi.fn(async () => undefined);
    const env = {
      DB: db,
      COMMERCE_EVENTS: { sendBatch },
      INTEGRATION_ENCRYPTION_KEY: btoa("s".repeat(32)),
    } as unknown as CommerceEnv;
    await storeCredential(env, "smartship", "test-smartship-key", actor);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              status: 200,
              awb: "AWB123",
              awb_status: 1,
              awb_status_desc: "În tranzit",
              carrier: "Cargus",
              tracking_link: "https://smartship.ro/tracking/AWB123",
              tracking: [
                {
                  date: "2026-10-17 11:20:00",
                  event_id: "received",
                  description: "Ridicat",
                  locality: "Iași",
                },
              ],
            }),
            { status: 200 },
          ),
        ),
      ),
    );
    await enqueueTrackingChecks(env);
    expect(sendBatch).toHaveBeenCalledWith([
      { body: { version: 7, type: "shipping.tracking", shipmentId: "shipment-tracking" } },
    ]);
    await checkCustomerShipment(env, "shipment-tracking");
    await checkCustomerShipment(env, "shipment-tracking");
    await refreshSmartShipTracking(env, "shipment-tracking", actor);
    expect(
      sql.prepare("SELECT status,tracking_url FROM shipments WHERE id='shipment-tracking'").get(),
    ).toMatchObject({ status: "in_transit", tracking_url: "https://smartship.ro/tracking/AWB123" });
    expect(
      sql
        .prepare(
          "SELECT COUNT(*) AS count FROM shipment_events WHERE shipment_id='shipment-tracking'",
        )
        .get(),
    ).toMatchObject({ count: 1 });
    expect(
      sql
        .prepare(
          "SELECT COUNT(*) AS count FROM audit_log WHERE action='shipping.smartship_tracking.refresh'",
        )
        .get(),
    ).toMatchObject({ count: 2 });
  });
  it("checks a finalized eMAG SAMEDAY shipment and updates only delivery after verified receipt", async () => {
    const { db, sql } = database();
    const now = new Date().toISOString();
    sql.exec(`INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,order_status,payment_status,fulfillment_status,subtotal_bani,total_bani,customer_name,customer_phone_e164,payment_method_requested)
      VALUES('emag-track','EMAG-QA','emag-track-public','emag-track-idem','channel_emag','completed','authorized','shipped',13099,13099,'Client QA','+40700000000','card');
      INSERT INTO emag_order_sources(order_id,external_id,modified,financial_hash,mutation_token,status,payment_status,delivery_mode,review_code,checked_at) VALUES('emag-track',1234,'2026-12-17 10:00:00','hash','token',4,1,'pickup','EMAG_HISTORICAL_REVIEW',CURRENT_TIMESTAMP);
      INSERT INTO shipments(id,order_id,provider,awb,status) VALUES('emag-sameday-track','emag-track','sameday_eawb','QA-EMAG-AWB','in_transit');`);
    const sync = await import("./services/sameday-sync");
    const scan = vi.spyOn(sync, "getSamedayTracking").mockResolvedValue({
      awb: "QA-EMAG-AWB",
      status: "delivered",
      statusDescription: "Livrată",
      trackingUrl: "https://sameday.ro/status-colet/",
      events: [],
      carrier: "SAMEDAY",
      refused: false,
      failureReason: null,
      pickupAt: now,
      deliveredAt: now,
      expectedCodBani: null,
    });
    const account = vi
      .spyOn(sync, "syncSamedayStatuses")
      .mockResolvedValue({ pages: 0, events: 0, reason: "current" });
    const sendBatch = vi.fn(async () => undefined);
    const env = {
      DB: db,
      COMMERCE_EVENTS: { sendBatch },
      SAMEDAY_API_CREDENTIALS: JSON.stringify({ username: "qa", password: "qa" }),
    } as unknown as CommerceEnv;
    try {
      await enqueueTrackingChecks(env);
      expect(sendBatch).toHaveBeenCalledWith([
        { body: { version: 7, type: "shipping.tracking", shipmentId: "emag-sameday-track" } },
      ]);
      await checkCustomerShipment(env, "emag-sameday-track");
      expect(
        sql
          .prepare(
            "SELECT fulfillment_status,payment_status,paid_bani FROM orders WHERE id='emag-track'",
          )
          .get(),
      ).toEqual({ fulfillment_status: "delivered", payment_status: "authorized", paid_bani: 0 });
      expect(
        sql
          .prepare(
            "SELECT COUNT(*) AS n FROM outbox_events WHERE aggregate_id='emag-track' AND destination LIKE 'customer.%'",
          )
          .get(),
      ).toEqual({ n: 0 });
    } finally {
      scan.mockRestore();
      account.mockRestore();
    }
  });
  it("reconciles direct SAMEDAY scans without treating the requested COD as paid", async () => {
    const { db, sql, actor } = database();
    sql.exec(`INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,order_status,fulfillment_status,subtotal_bani,shipping_bani,total_bani,customer_name,customer_email,customer_phone_e164,payment_method_requested)
      VALUES('direct-order','CM-DIRECT','direct-public','direct-idem','channel_website','confirmed','packed',11900,1199,13099,'Client QA','qa@example.test','+40700000000','cash_on_delivery');
      INSERT INTO shipments(id,order_id,provider,external_shipment_id,awb,status) VALUES('direct-shipment','direct-order','sameday_eawb','TEST-AWB','TEST-AWB','label_created');`);
    const sendBatch = vi.fn(async () => undefined);
    const env = {
      DB: db,
      COMMERCE_EVENTS: { sendBatch },
      SAMEDAY_API_CREDENTIALS: JSON.stringify({ username: "qa", password: "qa" }),
    } as unknown as CommerceEnv;
    const status = (statusLabel: string, delivered = false) => ({
      currentPage: 1,
      perPage: 100,
      data: [
        {
          parcelAwbNumber: "TEST-AWB001",
          statusId: delivered ? 9 : 1,
          statusLabel,
          statusState: "",
          statusDate: delivered
            ? "2026-12-17T17:00:00+0200"
            : statusLabel.includes("ridicat")
              ? "2026-12-17T16:59:00+0200"
              : "2026-12-17T16:58:00+0200",
          transitLocation: "",
          inReturn: false,
        },
      ],
    });
    sql
      .prepare("UPDATE shipments SET created_at='2026-12-17T14:00:00Z' WHERE id='direct-shipment'")
      .run();
    const resetWindow = () =>
      sql.prepare("DELETE FROM operational_settings WHERE key='sameday.status_sync'").run();
    let payload = status("Am înregistrat plata pentru serviciul de livrare");
    const fetchMock = vi.fn(
      async (request: string | URL) =>
        new Response(
          JSON.stringify(
            String(request).endsWith("/authenticate")
              ? { token: "qa-token" }
              : {
                  ...payload,
                  data: payload.data.filter((e) => {
                    const t = Date.parse(e.statusDate) / 1000;
                    const u = new URL(String(request));
                    return (
                      t >= Number(u.searchParams.get("startTimestamp")) &&
                      t <= Number(u.searchParams.get("endTimestamp"))
                    );
                  }),
                },
          ),
        ),
    );
    vi.stubGlobal("fetch", fetchMock);
    await enqueueTrackingChecks({ ...env, SAMEDAY_API_CREDENTIALS: undefined });
    expect(sendBatch).not.toHaveBeenCalled();
    await refreshCarrierTracking(env, "direct-shipment", actor);
    expect(
      sql.prepare("SELECT status FROM shipments WHERE id='direct-shipment'").get(),
    ).toMatchObject({ status: "label_created" });
    expect(
      sql.prepare("SELECT payment_status,paid_bani FROM orders WHERE id='direct-order'").get(),
    ).toMatchObject({ payment_status: "unpaid", paid_bani: 0 });
    payload = status("Coletul a fost ridicat de către curier din punctul de predare");
    resetWindow();
    await refreshCarrierTracking(env, "direct-shipment", actor);
    expect(
      sql.prepare("SELECT fulfillment_status FROM orders WHERE id='direct-order'").get(),
    ).toMatchObject({ fulfillment_status: "shipped" });
    expect(await customerOrderSnapshot(db, "direct-order")).toMatchObject({ in_transit: 1 });
    expect(
      sql
        .prepare(
          "SELECT COUNT(*) AS n FROM outbox_events WHERE aggregate_id='direct-order' AND destination='customer.shipped'",
        )
        .get(),
    ).toMatchObject({ n: 1 });
    payload = status("Coletul a fost livrat cu succes", true);
    resetWindow();
    await refreshCarrierTracking(env, "direct-shipment", actor);
    await refreshCarrierTracking(env, "direct-shipment", actor);
    expect(
      sql
        .prepare(
          "SELECT fulfillment_status,payment_status,paid_bani FROM orders WHERE id='direct-order'",
        )
        .get(),
    ).toMatchObject({ fulfillment_status: "delivered", payment_status: "unpaid", paid_bani: 0 });
    expect(
      sql.prepare("SELECT delivered_at FROM shipments WHERE id='direct-shipment'").get(),
    ).toMatchObject({ delivered_at: "2026-12-17T15:00:00.000Z" });
    expect(
      sql
        .prepare(
          "SELECT COUNT(*) AS n FROM outbox_events WHERE aggregate_id='direct-order' AND destination='customer.review'",
        )
        .get(),
    ).toMatchObject({ n: 1 });
    expect(
      sql
        .prepare(
          "SELECT COUNT(*) AS n FROM admin_notifications WHERE deduplication_key='sameday-cod-check/direct-order'",
        )
        .get(),
    ).toMatchObject({ n: 1 });
    expect(await customerOrderSnapshot(db, "direct-order")).toMatchObject({ arrived: 1 });
  });
  it("recognizes a refusal even after a later generic carrier notice, but honors actual delivery", () => {
    const payload = {
      status: 200,
      awb: "AWB123",
      awb_status: 1,
      tracking: [
        { date: "2026-12-09 14:39:13", event_id: "153", description: "Expediere refuzată" },
        { date: "2026-12-09 16:08:42", event_id: "77", description: "Destinatar avizat la adresa" },
      ],
    };
    expect(parseSmartShipTracking(payload, "AWB123")).toMatchObject({
      status: "exception",
      refused: true,
    });
    expect(parseSmartShipTracking({ ...payload, awb_status: 2 }, "AWB123")).toMatchObject({
      status: "delivered",
      refused: false,
    });
    expect(
      parseSmartShipTracking(
        {
          ...payload,
          tracking: [{ date: "2026-12-09", description: "Destinatarul nu a refuzat coletul" }],
        },
        "AWB123",
      ).refused,
    ).toBe(false);
  });
  it("reconciles refusal idempotently without emails or stock return, then tracks the physical return", async () => {
    const { db, sql, actor } = database();
    sql.exec(`INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,order_status,fulfillment_status,subtotal_bani,total_bani,customer_name,customer_phone_e164,customer_email,payment_method_requested)
      VALUES('refused-order','REFUSED','refused-token','refused-idem','channel_website','pending','unfulfilled',14492,14492,'Test','+40700000000','test@example.test','cash_on_delivery');
      INSERT INTO shipments(id,order_id,provider,awb,status) VALUES('refused-shipment','refused-order','smartship','AWB123','in_transit');`);
    const sendBatch = vi.fn();
    const env = {
      DB: db,
      COMMERCE_EVENTS: { sendBatch },
      INTEGRATION_ENCRYPTION_KEY: btoa("s".repeat(32)),
    } as unknown as CommerceEnv;
    await storeCredential(env, "smartship", "test-smartship-key", actor);
    let status = 1;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          status: 200,
          awb: "AWB123",
          awb_status: status,
          tracking: [
            { date: "2026-12-09 14:39:13", event_id: "153", description: "Expediere refuzata" },
          ],
        }),
      ),
    );
    await refreshSmartShipTracking(env, "refused-shipment", actor);
    await refreshSmartShipTracking(env, "refused-shipment", actor);
    expect(
      sql
        .prepare(
          "SELECT order_status,fulfillment_status,version,paid_bani,refunded_bani FROM orders WHERE id='refused-order'",
        )
        .get(),
    ).toMatchObject({
      order_status: "processing",
      fulfillment_status: "shipped",
      version: 2,
      paid_bani: 0,
      refunded_bani: 0,
    });
    expect(
      sql
        .prepare(
          "SELECT COUNT(*) AS n FROM order_events WHERE order_id='refused-order' AND event_type='shipping.status.reconciled'",
        )
        .get(),
    ).toMatchObject({ n: 1 });
    expect(
      sql
        .prepare(
          "SELECT COUNT(*) AS n FROM order_tags WHERE order_id='refused-order' AND tag='delivery_refused'",
        )
        .get(),
    ).toMatchObject({ n: 1 });
    expect(
      sql
        .prepare(
          "SELECT COUNT(*) AS n FROM outbox_events WHERE aggregate_id='refused-order' AND destination LIKE 'customer.%' AND status='pending'",
        )
        .get(),
    ).toMatchObject({ n: 0 });
    expect(await customerOrderSnapshot(db, "refused-order")).toBeNull();
    expect(
      sql
        .prepare("SELECT status,reason FROM delivery_failures WHERE order_id='refused-order'")
        .get(),
    ).toMatchObject({ status: "pending", reason: "refused" });
    expect(
      sql
        .prepare("SELECT count(*) n FROM admin_notifications WHERE entity_id='refused-order'")
        .get(),
    ).toMatchObject({ n: 1 });
    await registerInvoiceCandidates(db);
    expect(sql.prepare("SELECT count(*) n FROM order_invoice_workflows").get()).toMatchObject({
      n: 0,
    });
    await reviewDeliveryFailure(
      db,
      {
        orderId: "refused-order",
        approve: true,
        received: false,
        restock: false,
        outboundCostBani: 1199,
        returnCostBani: null,
        costReference: "AWB123",
      },
      actor,
    );
    expect(
      sql.prepare("SELECT order_status FROM orders WHERE id='refused-order'").get(),
    ).toMatchObject({ order_status: "cancelled" });
    sql.prepare("UPDATE shipments SET tracking_checked_at=NULL WHERE id='refused-shipment'").run();
    await enqueueTrackingChecks(env);
    expect(sendBatch).toHaveBeenCalled(); // Cancelled refusal must still track the physical parcel.
    status = 6;
    await refreshSmartShipTracking(env, "refused-shipment", actor);
    sql.exec(
      `UPDATE inventory_levels SET on_hand_quantity=4 WHERE variant_id='variant_hp_keeper_standard' AND location_id='location_main'; INSERT INTO inventory_reservations(id,variant_id,location_id,order_id,quantity,status,expires_at) VALUES('web_stock_refused','variant_hp_keeper_standard','location_main','refused-order',1,'consumed','2026-12-17T23:59:59Z');`,
    );
    for (let i = 0; i < 2; i++)
      await reviewDeliveryFailure(
        db,
        {
          orderId: "refused-order",
          approve: false,
          received: true,
          restock: true,
          outboundCostBani: 1199,
          returnCostBani: 600,
          costReference: "decont AWB123",
        },
        actor,
      );
    expect(
      sql
        .prepare(
          "SELECT on_hand_quantity FROM inventory_levels WHERE variant_id='variant_hp_keeper_standard' AND location_id='location_main'",
        )
        .get(),
    ).toMatchObject({ on_hand_quantity: 5 });
    expect(
      sql
        .prepare(
          "SELECT COUNT(*) n FROM inventory_movements WHERE id='delivery-return/web_stock_refused'",
        )
        .get(),
    ).toMatchObject({ n: 1 });
    expect(
      sql
        .prepare(
          "SELECT count(*) n,SUM(amount_bani) total FROM financial_entries WHERE order_id='refused-order'",
        )
        .get(),
    ).toMatchObject({ n: 2, total: 1799 });
    expect((await readDeliveryFailures(db)).summary).toMatchObject({
      count: 1,
      pending: 0,
      outboundBani: 1199,
      returnBani: 600,
      missingCosts: 0,
    });
    expect(
      sql
        .prepare("SELECT order_status,fulfillment_status FROM orders WHERE id='refused-order'")
        .get(),
    ).toMatchObject({ order_status: "cancelled", fulfillment_status: "returned" });
  });
  it("detects uncollected lockers without mistaking an ordinary delivery notice for a refusal", () => {
    const payload = {
      status: 200,
      awb: "AWB123",
      awb_status: 1,
      tracking: [{ date: "2026-12-17", description: "Colet neridicat din locker" }],
    };
    expect(parseSmartShipTracking(payload, "AWB123")).toMatchObject({
      status: "exception",
      refused: true,
      failureReason: "uncollected",
    });
    expect(parseSmartShipTracking({ ...payload, awb_status: 2 }, "AWB123")).toMatchObject({
      status: "delivered",
      refused: false,
      failureReason: null,
    });
  });
  it("enqueues only verified, eligible fiscal events and does not duplicate or backfill new jobs", async () => {
    const { db, sql } = database();
    sql.exec("UPDATE invoice_workflow_settings SET enabled_at='2026-12-16T00:00:00Z'");
    const add = (
      id: string,
      method: string,
      fulfillment: string,
      payment: string,
      completed: string | null,
    ) =>
      sql
        .prepare(
          `INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,order_status,fulfillment_status,payment_status,payment_method_requested,subtotal_bani,total_bani,paid_bani,customer_name,customer_phone_e164,placed_at,completed_at) VALUES(?,?,?,?,'channel_website','processing',?,?,?,1000,1000,?,'Test','+40700000000','2026-12-17T00:00:00Z',?)`,
        )
        .run(
          id,
          id,
          id,
          id,
          fulfillment,
          payment,
          method,
          payment === "paid" ? 1000 : 0,
          completed,
        );
    add("shipping", "cash_on_delivery", "shipped", "unpaid", null);
    add("received", "cash_on_delivery", "delivered", "unpaid", "2026-12-17T01:00:00Z");
    add("historic", "cash_on_delivery", "delivered", "unpaid", "2026-12-15T01:00:00Z");
    add("refused", "cash_on_delivery", "shipped", "unpaid", null);
    add("card", "card", "reserved", "paid", null);
    add("unverified-card", "card", "reserved", "paid", null);
    sql.exec(
      `INSERT INTO shipments(id,order_id,provider,awb,status,delivered_at,tracking_checked_at) VALUES('received-awb','received','smartship','RECEIVED','delivered','2026-12-17T01:00:00Z','2026-12-17T01:01:00Z')`,
    );
    sql.exec(
      `INSERT INTO order_tags(order_id,tag) VALUES('refused','delivery_refused'); INSERT INTO payment_attempts(id,order_id,provider,payment_method,external_payment_id,idempotency_key,status,amount_bani,updated_at) VALUES('p1','card','netopia','card','confirmed','capture-1','captured',1000,'2026-12-17T00:01:00Z');`,
    );
    await registerInvoiceCandidates(db);
    await registerInvoiceCandidates(db);
    expect(
      sql
        .prepare("SELECT order_id,trigger_event FROM order_invoice_workflows ORDER BY order_id")
        .all(),
    ).toEqual([{ order_id: "received", trigger_event: "delivery" }]);
    // Sandbox can never dispatch a real fiscal document even with a persisted candidate.
    await processAutomaticInvoice(
      { DB: db, APP_ENV: "development" } as unknown as CommerceEnv,
      "received",
    );
    expect(
      sql.prepare("SELECT status FROM order_invoice_workflows WHERE order_id='received'").get(),
    ).toMatchObject({ status: "pending" });
  }, 20_000);

  it("requires all carrier confirmations and excludes returns, refusals, refunds and marketplace finalization alone", async () => {
    const { db, sql } = database();
    const { automaticInvoiceEligibility } = await import("./services/invoice-eligibility");
    sql.exec(
      "UPDATE invoice_workflow_settings SET enabled_at='2026-12-16T00:00:00Z'; UPDATE marketplace_invoice_settings SET enabled_at='2026-12-16T00:00:00Z'",
    );
    const add = (id: string, provider = "smartship") => {
      sql
        .prepare(
          `INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,order_status,fulfillment_status,payment_method_requested,subtotal_bani,total_bani,customer_name,customer_phone_e164,placed_at,completed_at)
        VALUES(?,?,?,?,'channel_website','completed','delivered','cash_on_delivery',1000,1000,'Test','+40700000000','2026-12-17T00:00:00Z','2026-12-17T01:00:00Z')`,
        )
        .run(id, id, id, id);
      sql
        .prepare(
          `INSERT INTO shipments(id,order_id,provider,awb,status,delivered_at,tracking_checked_at) VALUES(?,?,?,?,'delivered','2026-12-17T01:00:00Z','2026-12-17T01:01:00Z')`,
        )
        .run(id + "-awb", id, provider, id + "-awb");
    };
    for (const id of [
      "valid",
      "cancelled",
      "refused",
      "failure",
      "returned",
      "refund",
      "return-request",
      "multiple",
      "manual-status",
      "unknown-carrier",
      "unverified-card",
      "legacy-paid",
      "emag",
      "trendyol",
      "trendyol-partial",
    ])
      add(id);
    add("locker", "sameday_eawb");
    add("locker-manual", "sameday_eawb");
    sql.exec(`UPDATE orders SET order_status='cancelled' WHERE id='cancelled';
      INSERT INTO order_tags(order_id,tag) VALUES('refused','delivery_refused');
      INSERT INTO delivery_failures(order_id,reason) VALUES('failure','uncollected');
      UPDATE orders SET fulfillment_status='returned' WHERE id='returned';
      UPDATE orders SET refunded_bani=100,paid_bani=1000,payment_status='partially_refunded' WHERE id='refund';
      INSERT INTO return_requests(id,order_id,return_number,public_token_hash,request_type,customer_name,customer_email,status,reason) VALUES('invoice-return','return-request','RET-QA','return-qa-hash','withdrawal','Client QA','qa@example.test','submitted','other');
      INSERT INTO shipments(id,order_id,provider,awb,status) VALUES('still-travelling','multiple','smartship','MULTI','in_transit');
      UPDATE shipments SET tracking_checked_at=NULL WHERE order_id='manual-status';
      UPDATE shipments SET provider=NULL WHERE order_id='unknown-carrier';
      UPDATE orders SET payment_method_requested='card',payment_status='paid',paid_bani=1000 WHERE id IN ('unverified-card','legacy-paid');
      UPDATE orders SET fulfillment_status='shipped' WHERE id='legacy-paid';
      INSERT INTO payment_attempts(id,order_id,provider,payment_method,idempotency_key,status,amount_bani) VALUES('legacy-payment','legacy-paid','stripe','card','legacy-payment','captured',1000);
      INSERT INTO order_invoice_workflows(order_id,trigger_event) VALUES('legacy-paid','payment');
      INSERT INTO shipment_events(id,shipment_id,status,occurred_at) VALUES('locker-proof','locker-awb','sameday_delivery_verified','2026-12-17T01:00:00Z');
      UPDATE orders SET channel_id='channel_emag',fulfillment_status='shipped' WHERE id='emag';
      INSERT INTO emag_order_sources(order_id,external_id,modified,financial_hash,mutation_token,status,payment_status,delivery_mode,checked_at) VALUES('emag',123,'2026-12-17','qa','qa',4,1,'courier','2026-12-17');
      UPDATE orders SET channel_id='channel_trendyol' WHERE id IN ('trendyol','trendyol-partial');
      DELETE FROM shipments WHERE order_id IN ('trendyol','trendyol-partial');`);
    for (const id of ["trendyol", "trendyol-partial"]) {
      sql
        .prepare(
          `INSERT INTO marketplace_order_sources(order_id,provider,seller_id,external_order_id,source_modified_ms,source_hash,snapshot_json,mutation_token) VALUES(?,'trendyol','qa',?,1,'qa','[]','qa')`,
        )
        .run(id, id);
      sql
        .prepare(
          `INSERT INTO marketplace_packages(id,order_id,provider,external_package_id,status,cargo_provider,gross_bani,seller_discount_bani,platform_discount_bani,invoice_total_bani,campaigns_json,source_modified_ms) VALUES(?,?,'trendyol',?,'Delivered','FANEX',1000,0,0,1000,'[]',1)`,
        )
        .run(id, id, id);
    }
    sql.exec("UPDATE marketplace_packages SET status='Shipped' WHERE order_id='trendyol-partial'");
    expect(sql.prepare(automaticInvoiceEligibility + " ORDER BY o.id").all()).toEqual([
      { id: "locker" },
      { id: "trendyol" },
      { id: "valid" },
    ]);
    await registerInvoiceCandidates(db);
    const emit = vi.spyOn(await import("./integrations/oblio"), "emitOblioInvoice");
    const sendBatch = vi.fn();
    const runtime = {
      DB: db,
      APP_ENV: "production",
      COMMERCE_EVENTS: { sendBatch },
    } as unknown as CommerceEnv;
    try {
      await processAutomaticInvoice(runtime, "legacy-paid");
      await enqueueAutomaticInvoices(runtime);
      expect(emit).not.toHaveBeenCalled();
      expect(
        sendBatch.mock.calls[0][0].map((x: { body: { orderId: string } }) => x.body.orderId).sort(),
      ).toEqual(["locker", "trendyol", "valid"]);
      // A stale job queued while eligible must recheck the return before any provider write.
      sql.exec("UPDATE orders SET fulfillment_status='returned' WHERE id='valid'");
      await processAutomaticInvoice(runtime, "valid");
      expect(emit).not.toHaveBeenCalled();
      expect(
        sql.prepare("SELECT status FROM order_invoice_workflows WHERE order_id='valid'").get(),
      ).toMatchObject({ status: "pending" });
    } finally {
      emit.mockRestore();
    }
  }, 20_000);

  it("uses the carrier delivery timestamp when synchronization happens on a later day", async () => {
    const { db, sql, actor } = database();
    sql.exec(`UPDATE products SET storefront_state='available' WHERE id='product_hp_keeper';
      UPDATE legal_entities SET status='verified' WHERE id='legal_entity_main'; UPDATE invoice_series SET status='active' WHERE prefix='CM';
      INSERT OR REPLACE INTO operational_settings(key,value_json,updated_at) VALUES('commerce.checkout','{"invoiceProvider":"oblio","oblioEmail":"billing@example.test"}','2026-12-20');
      INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,order_status,fulfillment_status,completed_at,payment_method_requested,subtotal_bani,total_bani,customer_name,customer_phone_e164) VALUES('late-sync','LATE','late-token','late-key','channel_website','completed','delivered','2026-12-20T05:59:00Z','cash_on_delivery',1000,1000,'Test','+40700000000');
      INSERT INTO order_items(id,order_id,product_id,variant_id,sku,product_name,quantity,unit_price_bani,tax_rate_bps,line_subtotal_bani,line_total_bani) VALUES('late-line','late-sync','product_hp_keeper','variant_hp_keeper_standard','CM-QA','Cutiuță QA',1,1000,0,1000,1000);
      INSERT INTO shipments(id,order_id,provider,awb,status,delivered_at) VALUES('late-parcel','late-sync','smartship','QA-LATE-AWB','delivered','2026-12-19T15:23:26.000Z');`);
    const { issueInvoiceForOrder } = await import("./services/commerce-operations.service");
    const emit = vi
      .spyOn(await import("./integrations/oblio"), "emitOblioInvoice")
      .mockResolvedValue({ series: "CM", number: "0001", pdfUrl: null });
    const collect = vi
      .spyOn(await import("./services/oblio-payment-sync"), "syncPaidInvoiceCollection")
      .mockResolvedValue(undefined);
    try {
      await issueInvoiceForOrder({ DB: db, APP_ENV: "production" } as CommerceEnv, "late-sync", {
        id: actor,
        email: "qa@example.test",
      });
      expect(emit.mock.calls[0][1].deliveredAt).toBe("2026-12-19T15:23:26.000Z");
    } finally {
      emit.mockRestore();
      collect.mockRestore();
    }
  });

  it("keeps manual issuance available while automatic issuance waits for delivery", async () => {
    const { db, sql, actor } = database();
    sql.exec(`UPDATE invoice_workflow_settings SET enabled_at='2026-12-16T00:00:00Z';
      UPDATE products SET storefront_state='available' WHERE id='product_hp_keeper';
      UPDATE legal_entities SET status='verified' WHERE id='legal_entity_main'; UPDATE invoice_series SET status='active' WHERE prefix='CM';
      INSERT OR REPLACE INTO operational_settings(key,value_json,updated_at) VALUES('commerce.checkout','{"invoiceProvider":"oblio","oblioEmail":"billing@example.test"}','2026-12-17');
      INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,order_status,fulfillment_status,payment_method_requested,payment_status,paid_bani,subtotal_bani,total_bani,customer_name,customer_phone_e164) VALUES('manual-invoice','MANUAL','manual-token','manual-key','channel_website','processing','reserved','card','paid',1000,1000,1000,'Test','+40700000000');
      INSERT INTO payment_attempts(id,order_id,provider,payment_method,idempotency_key,status,amount_bani) VALUES('manual-paid','manual-invoice','stripe','card','manual-paid','captured',1000);
      INSERT INTO order_items(id,order_id,product_id,variant_id,sku,product_name,quantity,unit_price_bani,tax_rate_bps,line_subtotal_bani,line_total_bani) VALUES('manual-line','manual-invoice','product_hp_keeper','variant_hp_keeper_standard','CM-QA','Cutiuță QA',1,1000,0,1000,1000);`);
    const { issueInvoiceForOrder } = await import("./services/commerce-operations.service");
    const oblio = await import("./integrations/oblio");
    const emit = vi
      .spyOn(oblio, "emitOblioInvoice")
      .mockResolvedValue({ series: "CM", number: "0001", pdfUrl: null });
    const collect = vi
      .spyOn(await import("./services/oblio-payment-sync"), "syncPaidInvoiceCollection")
      .mockResolvedValue(undefined);
    const runtime = {
      DB: db,
      PUBLIC_SITE_URL: "https://shop.test",
      APP_ENV: "production",
    } as unknown as CommerceEnv;
    try {
      await expect(
        issueInvoiceForOrder(
          runtime,
          "manual-invoice",
          { id: actor, email: "qa@example.test" },
          { automatic: true },
        ),
      ).rejects.toMatchObject({ code: "ORDER_INVOICE_TRIGGER_PENDING" });
      expect(emit).not.toHaveBeenCalled();
      expect(
        sql
          .prepare(
            "SELECT count(*) n FROM provider_operations WHERE operation_type='invoice.issue'",
          )
          .get(),
      ).toMatchObject({ n: 0 });
      sql.exec(`INSERT INTO order_dispatch_notices(order_id,status,series,number,goods_bani,issued_at) VALUES('manual-invoice','issued','CMAV','0001',1000,'2026-12-17T10:00:00Z');
        INSERT INTO provider_operations(id,provider,operation_type,entity_type,entity_id,idempotency_key,environment,status,error_code,error_message)
        VALUES('failed-manual','oblio','invoice.issue','order','manual-invoice','invoice/manual-invoice/v1','production','failed','PROVIDER_TIMEOUT','Nu puteti adauga produse pentru facturare prin referinta');`);
      await expect(
        issueInvoiceForOrder(runtime, "manual-invoice", { id: actor, email: "qa@example.test" }),
      ).rejects.toMatchObject({ code: "OBLIO_RECONCILIATION_REQUIRED" });
      expect(emit).not.toHaveBeenCalled();
      sql.exec(
        "UPDATE provider_operations SET error_code='OBLIO_INVOICE_FAILED' WHERE id='failed-manual'",
      );
      await issueInvoiceForOrder(runtime, "manual-invoice", {
        id: actor,
        email: "qa@example.test",
      });
      await issueInvoiceForOrder(runtime, "manual-invoice", {
        id: actor,
        email: "qa@example.test",
      });
      expect(emit).toHaveBeenCalledTimes(1);
      expect(
        sql.prepare("SELECT count(*) n FROM invoices WHERE order_id='manual-invoice'").get(),
      ).toMatchObject({ n: 1 });
      const email = vi
        .spyOn(await import("./integrations/resend"), "sendEmail")
        .mockResolvedValue(undefined);
      const link = vi
        .spyOn(await import("./services/fiscal-pdf"), "officialOblioLink")
        .mockResolvedValue(new URL("https://www.oblio.eu/utils/show_file/?test=manual"));
      try {
        sql.exec(`UPDATE orders SET customer_email='buyer@example.test',fulfillment_status='returned' WHERE id='manual-invoice';
          INSERT INTO order_invoice_workflows(order_id,trigger_event,status,invoice_id) SELECT 'manual-invoice','delivery','issued',id FROM invoices WHERE order_id='manual-invoice';`);
        await deliverAutomaticInvoiceEmail(runtime, "manual-invoice");
        expect(email).not.toHaveBeenCalled();
        sql.exec("UPDATE orders SET fulfillment_status='delivered' WHERE id='manual-invoice'");
        await deliverAutomaticInvoiceEmail(runtime, "manual-invoice");
        expect(email).not.toHaveBeenCalled();
        sql.exec(
          `INSERT INTO shipments(id,order_id,provider,awb,status,delivered_at,tracking_checked_at) VALUES('manual-received','manual-invoice','smartship','MANUAL-RECEIVED','delivered','2026-12-17T01:00:00Z','2026-12-17T01:01:00Z');`,
        );
        await deliverAutomaticInvoiceEmail(runtime, "manual-invoice");
        await deliverAutomaticInvoiceEmail(runtime, "manual-invoice");
        expect(email).toHaveBeenCalledTimes(1);
        expect(email.mock.calls[0][1].to).toBe("buyer@example.test");
        expect(email.mock.calls[0][1].html).toContain("https://shop.test/");
        expect(email.mock.calls[0][1].text).toContain("Deschide factura");
      } finally {
        email.mockRestore();
        link.mockRestore();
      }
    } finally {
      emit.mockRestore();
      collect.mockRestore();
    }
  }, 20_000);

  it("creates one dispatch notice only for a new verified AWB", async () => {
    const { db, sql } = database();
    sql.exec(`UPDATE dispatch_notice_settings SET enabled_at='2026-12-16T00:00:00Z';
      UPDATE legal_entities SET status='verified' WHERE id='legal_entity_main';
      INSERT OR REPLACE INTO operational_settings(key,value_json,updated_at) VALUES('commerce.checkout','{"invoiceProvider":"oblio","oblioEmail":"billing@example.test"}',strftime('%Y-%m-%dT%H:%M:%fZ','now'));
      INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,order_status,fulfillment_status,payment_method_requested,subtotal_bani,shipping_bani,total_bani,customer_name,customer_phone_e164) VALUES('dispatch-qa','CM-QA-DISPATCH','dispatch-token','dispatch-idem','channel_website','confirmed','packed','cash_on_delivery',18900,1199,20099,'Client QA','+40700000000');
      INSERT INTO order_addresses(id,order_id,address_type,full_name,phone_e164,line1,city,county) VALUES('qa-shipping','dispatch-qa','shipping','Client QA','+40700000000','Locker QA','Cluj-Napoca','Cluj');
      UPDATE products SET storefront_state='available' WHERE id='product_hp_keeper';
      INSERT INTO order_items(id,order_id,product_id,variant_id,sku,product_name,quantity,unit_price_bani,tax_rate_bps,line_subtotal_bani,line_total_bani) VALUES('dispatch-line','dispatch-qa','product_hp_keeper','variant_hp_keeper_standard','CM-QA','Cutiuță QA',1,18900,0,18900,18900);
      INSERT INTO shipments(id,order_id,provider,awb,status,created_at) VALUES('dispatch-label','dispatch-qa','sameday_eawb','QA-AWB','label_created','2026-12-17T00:00:00Z');`);
    const { registerDispatchNotices, processDispatchNotice } =
      await import("./services/dispatch-notices");
    const oblio = await import("./integrations/oblio");
    const emit = vi
      .spyOn(oblio, "emitOblioNotice")
      .mockResolvedValue({ series: "CMAV", number: "0003", pdfUrl: null });
    try {
      await registerDispatchNotices(db);
      await registerDispatchNotices(db);
      const runtime = { DB: db, APP_ENV: "production" } as unknown as CommerceEnv;
      await Promise.all([
        processDispatchNotice(runtime, "dispatch-qa"),
        processDispatchNotice(runtime, "dispatch-qa"),
      ]);
      expect(emit).toHaveBeenCalledTimes(1);
      expect(emit.mock.calls[0][1]).toMatchObject({
        series: "CMAV",
        awb: "QA-AWB",
        customer: { address: "Adresă de livrare: Locker QA, Cluj-Napoca, Cluj" },
        lines: [{ sku: "CM-QA", unitPrice: 189, quantity: 1 }],
      });
      expect(
        sql.prepare("SELECT status,number,goods_bani FROM order_dispatch_notices").get(),
      ).toMatchObject({ status: "issued", number: "0003", goods_bani: 18900 });
      expect(
        sql.prepare("SELECT count(*) n FROM invoices WHERE order_id='dispatch-qa'").get(),
      ).toMatchObject({ n: 0 });
    } finally {
      emit.mockRestore();
    }
  }, 20_000);

  it.each(["cash_on_delivery", "card"])(
    "emits and emails one CM invoice only after carrier delivery (%s), and records SPV",
    async (method) => {
      const { db, sql } = database();
      sql.exec(`UPDATE invoice_workflow_settings SET enabled_at='2026-12-16T00:00:00Z';
      UPDATE legal_entities SET status='verified' WHERE id='legal_entity_main';
      UPDATE invoice_series SET status='active' WHERE prefix='CM';
      INSERT OR REPLACE INTO operational_settings(key,value_json,updated_at) VALUES('commerce.checkout','{"invoiceProvider":"oblio","oblioEmail":"billing@example.test"}',strftime('%Y-%m-%dT%H:%M:%fZ','now'));
      INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,order_status,fulfillment_status,payment_method_requested,subtotal_bani,shipping_bani,total_bani,customer_name,customer_email,customer_phone_e164,placed_at,completed_at) VALUES('fiscal-delivery','FISCAL','fiscal-token','fiscal-idem','channel_website','completed','delivered','cash_on_delivery',11900,1199,13099,'Test','customer@example.test','+40700000000','2026-12-17T00:00:00Z','2026-12-17T01:00:00Z');
      UPDATE products SET storefront_state='available' WHERE id='product_hp_keeper';
      INSERT INTO order_items(id,order_id,product_id,variant_id,sku,product_name,quantity,unit_price_bani,tax_rate_bps,line_subtotal_bani,line_total_bani) VALUES('fiscal-line','fiscal-delivery','product_hp_keeper','variant_hp_keeper_standard','CM-HP-KEEPER','Cutiuță test',1,11900,0,11900,11900);`);
      sql
        .prepare("UPDATE orders SET payment_method_requested=? WHERE id='fiscal-delivery'")
        .run(method);
      sql.exec(
        `INSERT INTO shipments(id,order_id,provider,awb,status,delivered_at,tracking_checked_at) VALUES('verified-fiscal-delivery','fiscal-delivery','smartship','TEST-AWB','delivered','2026-12-17T01:00:00Z','2026-12-17T01:01:00Z');`,
      );
      if (method === "card")
        sql.exec(
          `UPDATE orders SET payment_status='paid',paid_bani=13099 WHERE id='fiscal-delivery'; INSERT INTO payment_attempts(id,order_id,provider,payment_method,idempotency_key,status,amount_bani) VALUES('fiscal-paid','fiscal-delivery','stripe','card','fiscal-paid','captured',13099);`,
        );
      const oblio = await import("./integrations/oblio");
      const resend = await import("./integrations/resend");
      const pdf = await import("./services/fiscal-pdf");
      const emit = vi
        .spyOn(oblio, "emitOblioInvoice")
        .mockResolvedValue({ series: "CM", number: "0001", pdfUrl: null });
      const email = vi.spyOn(resend, "sendEmail").mockResolvedValue(undefined);
      const link = vi
        .spyOn(pdf, "officialOblioLink")
        .mockResolvedValue(new URL("https://www.oblio.eu/utils/show_file/?test=1"));
      const spv = vi.spyOn(oblio, "readOblioSpvStatus").mockResolvedValue(1);
      try {
        await registerInvoiceCandidates(db);
        const runtime = {
          DB: db,
          PUBLIC_SITE_URL: "https://shop.test",
          APP_ENV: "production",
        } as unknown as CommerceEnv;
        await processAutomaticInvoice(runtime, "fiscal-delivery");
        await processAutomaticInvoice(runtime, "fiscal-delivery");
        expect(
          sql
            .prepare(
              "SELECT status,error_code FROM order_invoice_workflows WHERE order_id='fiscal-delivery'",
            )
            .get(),
        ).toMatchObject({ status: "issued", error_code: null });
        expect(emit).toHaveBeenCalledTimes(1);
        expect(emit.mock.calls[0][1]).toMatchObject({
          series: "CM",
          currency: "RON",
          lines: [
            { sku: "CM-HP-KEEPER", quantity: 1, unitPrice: 119 },
            { sku: "TRANSPORT", quantity: 1, unitPrice: 11.99 },
          ],
        });
        expect(email).toHaveBeenCalledTimes(1);
        expect(
          sql
            .prepare(
              "SELECT invoice_number,total_bani,status FROM invoices WHERE order_id='fiscal-delivery'",
            )
            .get(),
        ).toMatchObject({ invoice_number: "CM-0001", total_bani: 13099, status: "issued" });
        await reconcileInvoiceWorkflows(runtime);
        expect(
          sql
            .prepare(
              "SELECT status,email_status,spv_status FROM order_invoice_workflows WHERE order_id='fiscal-delivery'",
            )
            .get(),
        ).toMatchObject({ status: "issued", email_status: "sent", spv_status: "accepted" });
        if (method === "cash_on_delivery") {
          const { confirmCodCollection } = await import("./services/cod-confirmation");
          const collection = vi
            .spyOn(oblio, "collectOblioCardPayment")
            .mockResolvedValue("collected");
          try {
            await expect(
              confirmCodCollection(
                runtime,
                "fiscal-delivery",
                13000,
                String(sql.prepare("SELECT id FROM admin_users LIMIT 1").get()!.id),
              ),
            ).rejects.toThrow(/Suma încasată/);
            const actor = String(sql.prepare("SELECT id FROM admin_users LIMIT 1").get()!.id);
            await confirmCodCollection(runtime, "fiscal-delivery", 13099, actor);
            await confirmCodCollection(runtime, "fiscal-delivery", 13099, actor);
            expect(collection).toHaveBeenCalledTimes(1);
            expect(collection.mock.calls[0][1]).toMatchObject({
              collectionType: "Ramburs",
              reference: "TEST-AWB",
              amountBani: 13099,
            });
            expect(
              sql.prepare("SELECT status FROM invoices WHERE order_id='fiscal-delivery'").get(),
            ).toMatchObject({ status: "paid" });
            expect(
              sql
                .prepare("SELECT payment_status,paid_bani FROM orders WHERE id='fiscal-delivery'")
                .get(),
            ).toMatchObject({ payment_status: "paid", paid_bani: 13099 });
          } finally {
            collection.mockRestore();
          }
        }
        expect(spv).toHaveBeenCalledTimes(1);
      } finally {
        emit.mockRestore();
        email.mockRestore();
        link.mockRestore();
        spv.mockRestore();
      }
    },
    20_000,
  );

  it("does not mark a multi-parcel order delivered or cancelled from a single parcel", async () => {
    const { db, sql, actor } = database();
    sql.exec(`INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,order_status,fulfillment_status,subtotal_bani,total_bani,customer_name,customer_phone_e164)
      VALUES('multi','MULTI','multi-token','multi-idem','channel_website','processing','shipped',1000,1000,'Test','+40700000000');
      INSERT INTO shipments(id,order_id,provider,awb,status) VALUES('multi-1','multi','smartship','AWB123','in_transit'),('multi-2','multi','smartship','AWB456','in_transit');`);
    const env = {
      DB: db,
      INTEGRATION_ENCRYPTION_KEY: btoa("s".repeat(32)),
    } as unknown as CommerceEnv;
    await storeCredential(env, "smartship", "test-smartship-key", actor);
    let code = 2;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          status: 200,
          awb: "AWB123",
          awb_status: code,
          tracking: code === 1 ? [{ date: "2026-12-09", description: "Expediere refuzata" }] : [],
        }),
      ),
    );
    await refreshSmartShipTracking(env, "multi-1", actor);
    expect(
      sql.prepare("SELECT order_status,fulfillment_status FROM orders WHERE id='multi'").get(),
    ).toMatchObject({ order_status: "processing", fulfillment_status: "shipped" });
    code = 1;
    await refreshSmartShipTracking(env, "multi-1", actor);
    expect(sql.prepare("SELECT order_status FROM orders WHERE id='multi'").get()).toMatchObject({
      order_status: "processing",
    });
  });
  it("returns bounded dashboard aggregates by source with separate currencies and no provisional card sales", async () => {
    const { db, sql } = database();
    const add = (
      id: string,
      channel: string,
      currency: string,
      status: string,
      method: string,
      day: string,
    ) =>
      sql
        .prepare(
          `INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,currency,order_status,payment_method_requested,subtotal_bani,total_bani,customer_name,customer_phone_e164,placed_at) VALUES(?,?,?,?,?,?,?,?,1000,1000,'Test','+40700000000',?)`,
        )
        .run(id, id, id, id, channel, currency, status, method, day);
    add(
      "trend-web",
      "channel_website",
      "RON",
      "confirmed",
      "cash_on_delivery",
      "2026-12-11T00:00:00Z",
    );
    add(
      "trend-eur",
      "channel_trendyol",
      "EUR",
      "confirmed",
      "cash_on_delivery",
      "2026-12-10T12:00:00Z",
    );
    add(
      "trend-refused",
      "channel_website",
      "RON",
      "cancelled",
      "cash_on_delivery",
      "2026-12-11T01:00:00Z",
    );
    add("trend-card", "channel_website", "RON", "pending", "card", "2026-12-11T02:00:00Z");
    add(
      "trend-old",
      "channel_website",
      "RON",
      "confirmed",
      "cash_on_delivery",
      "2026-11-01T00:00:00Z",
    );
    sql
      .prepare(
        "UPDATE orders SET fulfillment_status='returned',paid_bani=1000,refunded_bani=250 WHERE id='trend-web'",
      )
      .run();
    sql.prepare("UPDATE orders SET fulfillment_status='delivered' WHERE id='trend-eur'").run();
    const now = new Date("2026-12-11T12:00:00Z");
    const all = await readDashboardOrderTrend(db, 7, "all", now);
    expect(all.rows).toHaveLength(2);
    add(
      "prev-before",
      "channel_website",
      "RON",
      "confirmed",
      "cash_on_delivery",
      "2026-12-04T11:59:59Z",
    );
    add(
      "prev-after",
      "channel_website",
      "RON",
      "confirmed",
      "cash_on_delivery",
      "2026-12-04T12:00:01Z",
    );
    const compared = await readDashboardOrderTrend(db, 7, "website", now);
    expect(compared.previousRows).toMatchObject([{ day: "2026-12-04", registered: 1 }]);
    expect(compared.rows).toHaveLength(1);
    expect((await readDashboardOrderTrend(db, 7, "marketplaces", now)).previousRows).toEqual([]);
    sql.exec("DELETE FROM orders WHERE id IN ('prev-before','prev-after')");
    expect(all.rows.find((r) => r.currency === "RON")).toMatchObject({
      registered: 2,
      cancelled: 1,
      returned: 1,
      delivered: 0,
      ordered: 7.5,
    });
    expect((await readDashboardOrderTrend(db, 7, "website", now)).rows).toHaveLength(1);
    expect((await readDashboardOrderTrend(db, 7, "marketplaces", now)).rows[0]).toMatchObject({
      currency: "EUR",
      registered: 1,
      returned: 0,
      delivered: 1,
      ordered: 10,
    });
    expect((await readDashboardOrderTrend(db, 30, "website", now)).rows).toHaveLength(1);
    expect((await readDashboardOrderTrend(db, 90, "website", now)).rows).toHaveLength(2);
    expect(
      (await readDashboardOrderTrend(db, 7, "all", new Date("2027-01-11T12:00:00Z"))).rows,
    ).toEqual([]);
  });
  it("pages invoice workflows by issue time in fours with stable ties and an independent review queue", async () => {
    const { sql, db } = database();
    for (let i = 0; i < 11; i++) {
      const id = "test-bill-" + String(i).padStart(2, "0");
      sql
        .prepare(
          "INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,subtotal_bani,total_bani,customer_name,customer_phone_e164) VALUES(?1,?1,?1,?1,'channel_website',100,100,'Test','0700000000')",
        )
        .run(id);
      if (i > 0)
        sql
          .prepare(
            "INSERT INTO invoices(id,order_id,invoice_number,status,issued_at) VALUES(?1,?1,?1,'issued',?2)",
          )
          .run(id, i < 6 ? "2026-10-10T12:15:00Z" : "2026-10-11T12:30:25Z");
      sql
        .prepare(
          "INSERT INTO order_invoice_workflows(order_id,trigger_event,status,invoice_id,updated_at) VALUES (?1,'delivery',?2,?3,?4)",
        )
        .run(id, i > 0 ? "issued" : "review", i > 0 ? id : null, i ? "2026-10-12" : "2026-12-01");
    }
    const first = await readInvoiceWorkflowPage(db, null);
    expect(first.rows).toHaveLength(4);
    expect(first.needsReview).toBe(1);
    expect(first.rows[0].issued_at).toBe("2026-10-11T12:30:25Z");
    sql.exec(
      "UPDATE order_invoice_workflows SET updated_at='2026-12-20' WHERE order_id='test-bill-01'",
    );
    const second = await readInvoiceWorkflowPage(db, first.next);
    const third = await readInvoiceWorkflowPage(db, second.next);
    expect(second.rows).toHaveLength(4);
    expect(third.rows).toHaveLength(3);
    expect(third.next).toBeNull();
    expect(
      new Set([...first.rows, ...second.rows, ...third.rows].map((r) => r.order_id)).size,
    ).toBe(11);
    expect((await readInvoiceWorkflowPage(db, null, true)).rows).toMatchObject([
      { status: "review", issued_at: null },
    ]);
  });
  it("splits payment routes once per sale and keeps ledger transfers separate", async () => {
    const { sql, db } = database();
    const insert =
      sql.prepare(`INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,order_status,subtotal_bani,total_bani,paid_bani,refunded_bani,customer_name,customer_phone_e164,placed_at,payment_method_requested,payment_provider_requested)
 VALUES(?1,?1,?1,?1,'channel_website','confirmed',10000,10000,?2,?3,'Test','0700000000','2026-12-11T10:00:00Z',?4,?5)`);
    insert.run("stripe-locker", 10000, 1300, "card", "netopia");
    insert.run("cod", 0, 0, "cash_on_delivery", null);
    insert.run("unassigned", 0, 0, "cash_on_delivery", null);
    sql.exec(`INSERT INTO payment_attempts(id,order_id,provider,payment_method,idempotency_key,status,amount_bani) VALUES
 ('test-p','stripe-locker','stripe','card','unique-p','captured',10000),
 ('test-f','stripe-locker','netopia','card','unique-f','failed',10000);
 INSERT INTO shipments(id,order_id,provider,awb,status) VALUES
 ('qa-1','stripe-locker','sameday_eawb','a','delivered'),
 ('qa-2','cod','smartship','b','label_created'),('qa-3','cod','smartship','c','in_transit'),
 ('qa-4','cod','sameday_eawb','d','cancelled');
 INSERT INTO marketplace_financial_entries(id,provider,external_id,transaction_type,occurred_at_ms,credit_bani,currency,source_json)
 VALUES ('a','trendyol','qa-payment','PaymentOrder',${Date.parse("2026-12-11T11:00:00Z")},5600,'RON','{}'),('b','trendyol','qa-sale','Sale',${Date.parse("2026-12-11T11:00:00Z")},8900,'RON','{}')`);
    const report = await readBillingOrderActivity(db, 1, new Date("2026-12-13"), "2026-12-11");
    expect(report.rows).toMatchObject([
      {
        orders: 3,
        ordered: 287,
        collected: 87,
        refunded: 13,
        outstanding: 200,
        payments: {
          stripe: { orders: 1, ordered: 87 },
          smartship: { orders: 1, collected: 0 },
          other: { orders: 1 },
        },
      },
    ]);
    expect(Object.keys(report.rows[0].payments)).toHaveLength(3);
    expect(report.transfers).toEqual([{ currency: "RON", entries: 1, credit: 56, debit: 0 }]);
  });
  it("keeps channel totals, currencies and courier costs separate from customer shipping charges", async () => {
    const { db, sql } = database();
    const order =
      sql.prepare(`INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,
      currency,order_status,fulfillment_status,subtotal_bani,shipping_bani,total_bani,paid_bani,refunded_bani,
      customer_name,customer_phone_e164,placed_at,payment_method_requested)
      VALUES(?1,?1,?1,?1,?2,?3,?4,?5,10000,2900,12900,?6,?7,'Fixture','0700000000',?8,?9)`);
    const day = "2026-12-10T12:00:00Z";
    order.run(
      "web-current",
      "channel_website",
      "RON",
      "confirmed",
      "delivered",
      12900,
      1900,
      day,
      "cash_on_delivery",
    );
    order.run(
      "web-estimated",
      "channel_website",
      "RON",
      "processing",
      "shipped",
      0,
      0,
      day,
      "cash_on_delivery",
    );
    order.run(
      "web-locker",
      "channel_website",
      "RON",
      "confirmed",
      "unfulfilled",
      0,
      0,
      day,
      "cash_on_delivery",
    );
    order.run("emag-order", "channel_emag", "EUR", "completed", "delivered", 12900, 0, day, "card");
    order.run(
      "trendyol-order",
      "channel_trendyol",
      "RON",
      "confirmed",
      "shipped",
      0,
      0,
      day,
      "cash_on_delivery",
    );
    order.run("failed-card", "channel_website", "RON", "pending", "unfulfilled", 0, 0, day, "card");
    order.run(
      "old-order",
      "channel_website",
      "RON",
      "completed",
      "delivered",
      12900,
      0,
      "2026-09-10T12:00:00Z",
      "card",
    );
    const shipment = sql.prepare(`INSERT INTO shipments(id,order_id,provider,awb,status,created_at)
      VALUES(?1,?2,?3,?4,?5,?6)`);
    shipment.run("s-fan", "web-current", "smartship", "FA100", "delivered", day);
    shipment.run("s-estimate", "web-estimated", "smartship", "DP100", "in_transit", day);
    shipment.run("s-locker", "web-locker", "sameday_eawb", "SA100", "label_created", day);
    shipment.run("s-emag-manual", "emag-order", "manual", "EM100", "delivered", day);
    sql.exec(`INSERT INTO audit_log(id,action,entity_type,entity_id,metadata_json) VALUES
      ('cost-a','shipping.awb.issue','shipment','s-fan','{"courier":"FAN Courier","providerCostBani":1399,"quotedProviderCostBani":1699}'),
      ('cost-b','shipping.awb.issue','shipment','s-estimate','{"courier":"DPD","quotedProviderCostBani":1899}');
      INSERT INTO emag_order_sources(order_id,external_id,modified,financial_hash,mutation_token,status,payment_status,delivery_mode,awb_number,carrier,checked_at)
      VALUES('emag-order',100,'test','test','test',4,1,'courier','EM100','Cargus','2026-12-10');
      INSERT INTO marketplace_packages(id,order_id,provider,external_package_id,status,cargo_provider,cargo_number,gross_bani,seller_discount_bani,platform_discount_bani,invoice_total_bani,campaigns_json,source_modified_ms)
      VALUES('pkg1','trendyol-order','trendyol','100','Shipped','FANEX','TR100',12900,0,0,12900,'[]',1),
            ('pkg2','trendyol-order','trendyol','101','Shipped','FANEX','TR100',12900,0,0,12900,'[]',1);`);
    const now = new Date("2026-12-12T12:00:00Z");
    const billing = await readBillingOrderActivity(db, 7, now);
    expect(billing.rows).toHaveLength(3);
    expect(billing.rows.find((r) => r.channel === "emag")?.payments.kyc?.ordered).toBe(129);
    expect(billing.rows.find((r) => r.channel === "trendyol")?.payments.payoneer?.ordered).toBe(
      129,
    );
    expect(billing.rows.find((r) => r.channel === "website")?.payments).toMatchObject({
      sameday: { orders: 1, ordered: 129 },
      smartship: { orders: 2, ordered: 239, collected: 110 },
    });
    expect(billing.rows.find((row) => row.channel === "website")).toMatchObject({
      currency: "RON",
      orders: 3,
      ordered: 368,
      collected: 110,
    });
    expect(billing.rows.find((row) => row.channel === "emag")).toMatchObject({
      currency: "EUR",
      orders: 1,
      ordered: 129,
      collected: 129,
    });
    const { rows } = await readCourierActivity(db, 7, now);
    expect(rows.reduce((total, row) => total + row.awbs, 0)).toBe(5);
    expect(rows.find((row) => row.carrier === "FAN Courier")).toMatchObject({
      delivered: 1,
      rated: 1,
      billedBani: 1399,
      estimated: 0,
    });
    expect(rows.find((row) => row.carrier === "DPD")).toMatchObject({
      inTransit: 1,
      rated: 0,
      estimated: 1,
      estimatedBani: 1899,
    });
    expect(rows.find((row) => row.service === "sameday_eawb")).toMatchObject({
      rated: 0,
      billedBani: 0,
      estimated: 0,
    });
    expect(rows.find((row) => row.service === "trendyol")).toMatchObject({
      awbs: 1,
      inTransit: 1,
      rated: 0,
    });
    const tracking = await getAdminShippingInsightsData(db);
    expect(tracking.couriers).toEqual([
      { name: "DPD", count: 1 },
      { name: "FAN Courier", count: 1 },
    ]);
    expect(tracking.shipments.find((shipment) => shipment.awb === "FA100")?.courier).toBe(
      "FAN Courier",
    );
  });

  it("shows three recent invoice records and pages the full older archive without repeating ties", async () => {
    const { db, sql } = database();
    const insert = sql.prepare(
      "INSERT INTO invoices(id,invoice_number,status,created_at) VALUES(?,?,'issued','2026-12-10T12:00:00Z')",
    );
    const ids = Array.from({ length: 25 }, (_, i) => `inv-${String(i + 1).padStart(2, "0")}`);
    for (const id of ids) insert.run(id, id);
    const initial = await getAdminCommerceOperations(db);
    expect(initial.invoiceHistoryAvailable).toBe(true);
    expect(initial.invoices.map((item) => item.id)).toEqual(ids.slice(-3).reverse());
    const before = initial.invoices.at(-1)!;
    const history = await listAdminInvoiceArchive(db, before);
    expect(history.invoices).toHaveLength(20);
    const remaining = await listAdminInvoiceArchive(db, history.next!);
    expect(remaining.next).toBeNull();
    expect(
      [...initial.invoices, ...history.invoices, ...remaining.invoices].map((item) => item.id),
    ).toEqual([...ids].reverse());
  });

  it("rejects oversized provider bodies", async () => {
    await expect(
      readProviderJson(new Response(JSON.stringify({ text: "x".repeat(100) })), 20),
    ).rejects.toThrow();
  });
  it("replaces traffic intervals without accumulating duplicate imports", async () => {
    const { db, sql, actor } = database();
    await saveSetting(db, "traffic", { gaPropertyId: "12345" }, actor);
    const day = new Date(Date.now() - 5 * 86400000).toISOString().slice(0, 10);
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            rows: [
              {
                dimensionValues: [{ value: day.replaceAll("-", "") }],
                metricValues: [{ value: "10" }, { value: "25" }],
              },
            ],
          }),
        ),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const env = { DB: db, GOOGLE_ACCESS_TOKEN: "test" } as CommerceEnv;
    await syncTraffic(env, "ga4");
    await syncTraffic(env, "ga4");
    expect(
      sql.prepare("SELECT COUNT(*) AS count,SUM(value) AS total FROM traffic_daily_metrics").get(),
    ).toMatchObject({ count: 2, total: 35 });
    fetchMock.mockImplementationOnce(async () => Response.json({ rows: [] }));
    expect(await syncTraffic(env, "ga4")).toMatchObject({ days: 0, count: 0, updatedAt: null });
    fetchMock.mockImplementationOnce(async () => Response.json({ rowCount: 2, rows: [] }));
    await expect(syncTraffic(env, "ga4")).rejects.toThrow();
    fetchMock.mockImplementation(() =>
      Promise.resolve(new Response("Unauthorized", { status: 401 })),
    );
    await expect(syncTraffic(env, "ga4")).rejects.toThrow();
    expect(sql.prepare("SELECT COUNT(*) AS count FROM traffic_daily_metrics").get()).toMatchObject({
      count: 2,
    });
  });
  it("imports final search days across the full board, preserving measured zeroes and rejecting duplicate days", async () => {
    const { db, sql, actor } = database();
    const site = "sc-domain:cutiutamagica.eu";
    await saveSetting(db, "traffic", { gscProperty: site }, actor);
    const day = (offset: number) =>
      new Date(Date.now() - offset * 86400000).toISOString().slice(0, 10);
    const daily = Array.from({ length: 87 }, (_, index) => ({
      keys: [day(89 - index)],
      clicks: index % 3,
      impressions: 10,
      position: 1.75,
    }));
    const request = vi.fn(async (_url: string, _init: RequestInit) =>
      Response.json({ rows: daily }),
    );
    vi.stubGlobal("fetch", request);
    const env = { DB: db, GOOGLE_ACCESS_TOKEN: "test" } as CommerceEnv;
    expect(await syncTraffic(env, "gsc")).toMatchObject({
      days: 87,
      firstDay: day(89),
      lastDay: day(3),
    });
    expect(JSON.parse(String(request.mock.calls[0][1].body))).toMatchObject({
      startDate: day(89),
      endDate: day(1),
      dataState: "final",
    });
    expect(sql.prepare("SELECT COUNT(*) count FROM traffic_daily_metrics").get()?.count).toBe(348);
    daily.splice(1);
    daily[0].clicks = 7;
    await syncTraffic(env, "gsc");
    daily.push(daily[0]);
    await expect(syncTraffic(env, "gsc")).rejects.toThrow("duplicate");
    const board = await readStatisticsBoard(db, 90);
    expect(board.imports).toHaveLength(174);
    expect(board.imports.find((r) => r.day === day(89) && r.metric === "clicks")?.value).toBe(7);
    expect(board.imports.some((r) => r.value === 0)).toBe(true);
    expect(board.trafficUpdates[0]).toMatchObject({ source: "gsc", lastDay: day(3) });
    const { credentialStatuses } = await import("./services/growth-settings");
    expect((await credentialStatuses(env)).find((row) => row.provider === "google")).toMatchObject({
      configured: true,
      status: "verified",
    });
  });
  it("renews Google reporting access server-side without reusing customer login or changing GSC on a GA4 error", async () => {
    const { db, sql, actor } = database();
    await saveSetting(db, "traffic", { gaPropertyId: "12345" }, actor);
    const request = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          access_token: "temporary",
          scope: "https://www.googleapis.com/auth/analytics.readonly",
        }),
      )
      .mockResolvedValueOnce(new Response("", { status: 403 }));
    vi.stubGlobal("fetch", request);
    const env = {
      DB: db,
      GOOGLE_TRAFFIC_CLIENT_ID: "reporting",
      GOOGLE_TRAFFIC_CLIENT_SECRET: "test",
      GOOGLE_TRAFFIC_REFRESH_TOKEN: "offline",
    } as CommerceEnv;
    await expect(syncTraffic(env, "ga4")).rejects.toThrow("403");
    expect(request.mock.calls[0][0]).toBe("https://oauth2.googleapis.com/token");
    expect(request.mock.calls[0][1].body.get("scope")).toBe(
      "https://www.googleapis.com/auth/analytics.readonly",
    );
    expect(request.mock.calls[1][1].headers.authorization).toBe("Bearer temporary");
    expect(sql.prepare("SELECT COUNT(*) count FROM traffic_daily_metrics").get()?.count).toBe(0);
  });
  it("reports observed storefront activity separately from missing Google imports", async () => {
    const { db, sql } = database();
    sql.exec(`INSERT INTO growth_event_daily(event_day,event_name,path,event_count) VALUES
      ('2026-11-05','page_view','/',6),
      ('2026-11-04','page_view','/produse',3),
      ('2026-10-07','product_view','/produs-cutiuta-muzicala-one-ring',2),
      ('2026-10-06','page_view','/',200),
      ('2026-11-06','page_view','/',100),
      ('2026-11-05','page_view','/admin/orders',50),
      ('2026-11-05','page_view','/auth',50),
      ('2026-11-05','page_view','/api/v1/health',50);`);
    const overview = await readTrafficOverview(db, new Date("2026-11-05T18:00:00Z"));
    expect(overview.startDay).toBe("2026-10-07");
    expect(overview.endDay).toBe("2026-11-05");
    expect(overview.imported).toEqual([]);
    expect(overview.events).toEqual([
      expect.objectContaining({ event: "page_view", count: 9 }),
      expect.objectContaining({ event: "product_view", count: 2 }),
    ]);
    expect(overview.pages).toEqual([
      { path: "/", views: 6 },
      { path: "/produse", views: 3 },
    ]);
  });
  it("preserves an imported zero and keeps different providers and properties distinct", async () => {
    const { db, sql } = database();
    sql.exec(`INSERT INTO traffic_daily_metrics(source,property_id,day,metric,value,imported_at) VALUES
      ('gsc','sc-domain:cutiutamagica.eu','2026-11-01','clicks',0,'2026-11-05T09:00:00Z'),
      ('gsc','sc-domain:cutiutamagica.eu','2026-11-02','impressions',8,'2026-11-05T09:00:00Z'),
      ('ga4','123','2026-11-01','page_views',5,'2026-11-05T10:00:00Z'),
      ('ga4','456','2026-11-01','page_views',2,'2026-11-05T10:00:00Z');`);
    const overview = await readTrafficOverview(db, new Date("2026-11-05T18:00:00Z"));
    expect(overview.events).toEqual([]);
    expect(overview.imported).toHaveLength(4);
    expect(overview.imported).toContainEqual(
      expect.objectContaining({ source: "gsc", metric: "clicks", value: 0 }),
    );
    expect(overview.imported).toContainEqual(
      expect.objectContaining({ property_id: "123", value: 5 }),
    );
    expect(overview.imported).toContainEqual(
      expect.objectContaining({ property_id: "456", value: 2 }),
    );
  });
  it("uses one bounded sales period, separates currencies and excludes provisional card payments", async () => {
    const { db, sql } = database();
    const channel = String(sql.prepare("SELECT id FROM sales_channels LIMIT 1").get()!.id);
    const insert = sql.prepare(
      `INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,order_status,payment_status,currency,subtotal_bani,total_bani,paid_bani,refunded_bani,customer_name,customer_phone_e164,placed_at,payment_method_requested) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    );
    const order = (
      id: string,
      stamp: string,
      currency: string,
      total: number,
      paid: number,
      refund: number,
      status = "confirmed",
      method = "card",
    ) =>
      insert.run(
        id,
        id,
        id,
        id,
        channel,
        status,
        paid ? "paid" : "unpaid",
        currency,
        total,
        total,
        paid,
        refund,
        "DEMO",
        "+40700000000",
        stamp,
        method,
      );
    order("ron", "2026-11-05T00:00:00.000Z", "RON", 12000, 12000, 2000);
    order("eur", "2026-10-30 00:00:00", "EUR", 1000, 1000, 0);
    order("pending-card", "2026-11-05T10:00:00Z", "RON", 90000, 0, 0, "pending");
    order("draft", "2026-11-05T10:00:00Z", "RON", 90000, 0, 0, "draft");
    order("cod", "2026-11-05T10:00:00Z", "RON", 5000, 0, 0, "pending", "cash_on_delivery");
    order("cancelled", "2026-11-05T11:00:00Z", "RON", 5000, 5000, 5000, "cancelled");
    order("old", "2026-10-29T23:59:59.999Z", "RON", 90000, 90000, 0);
    order("future", "2026-11-06T00:00:00.000Z", "RON", 90000, 90000, 0);
    const r = await readCommerceOverview(db, 7, new Date("2026-11-05T18:00:00Z"));
    expect(r.summary).toMatchObject({ total: 4, orders: 3, cancelled: 1, customers: 1 });
    expect(r.money).toContainEqual(
      expect.objectContaining({
        currency: "RON",
        orders: 2,
        ordered: 150,
        collected: 100,
        refunded: 70,
      }),
    );
    expect(r.money).toContainEqual(
      expect.objectContaining({ currency: "EUR", orders: 1, ordered: 10, collected: 10 }),
    );
    expect(r.daily.reduce((sum, row) => sum + row.orders, 0)).toBe(3);
    expect(r.channels.reduce((sum, row) => sum + row.orders, 0)).toBe(3);
    expect(r.delivery.reduce((sum, row) => sum + row.orders, 0)).toBe(3);
  });
  it("does not multiply order totals by item lines or estimate incomplete product costs", async () => {
    const { db, sql } = database();
    sql.exec(`INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,order_status,payment_status,currency,subtotal_bani,total_bani,paid_bani,customer_name,customer_phone_e164,placed_at)
      VALUES('cost-order','cost-order','cost-order','cost-order','channel_emag','confirmed','paid','RON',10000,10000,10000,'DEMO','+40700000000','2026-11-05T11:00:00Z');
      INSERT INTO order_items(id,order_id,product_id,variant_id,sku,product_name,quantity,unit_price_bani,tax_rate_bps,line_subtotal_bani,line_total_bani,unit_cost_bani) VALUES
      ('cost-a','cost-order','product_lotr_rings','variant_lotr_rings_standard','DEMO','Produs DEMO',1,5000,0,5000,5000,1000),
      ('cost-b','cost-order','product_lotr_rings','variant_lotr_rings_standard','DEMO','Produs DEMO',1,5000,0,5000,5000,NULL);`);
    const read = () => readCommerceOverview(db, 7, new Date("2026-11-05T18:00:00Z"));
    const before = await read();
    expect(before.summary.orders).toBe(1);
    expect(before.channels[0].ordered).toBe(100);
    expect(before.daily[0].ordered).toBe(100);
    expect(before.products[0]).toMatchObject({ units: 2, value: 100, knownCost: null });
    expect(before.money[0].knownCost).toBeNull();
    sql.exec(
      "UPDATE order_items SET unit_cost_bani=1000 WHERE id='cost-b';UPDATE orders SET estimated_cost_bani=2000 WHERE id='cost-order';",
    );
    const after = await read();
    expect(after.products[0].knownCost).toBe(20);
    expect(after.money[0].knownCost).toBe(20);
  });
  it("keeps all observed events within the selected period and only the selected Google properties", async () => {
    const { db, sql, actor } = database();
    await saveSetting(
      db,
      "traffic",
      { gaPropertyId: "123", gscProperty: "sc-domain:cutiutamagica.eu" },
      actor,
    );
    sql.exec(`INSERT INTO growth_event_daily(event_day,event_name,path,event_count) VALUES
      ('2026-11-05','audio_play','/produs-demo',4),('2026-10-29','page_view','/',100),
      ('2026-11-05','purchase','/comanda',2),('2026-11-05','audio_play','/admin/products',50);
      INSERT INTO traffic_daily_metrics(source,property_id,day,metric,value,imported_at) VALUES
      ('ga4','123','2026-11-01','sessions',0,'2026-11-05T09:00:00Z'),
      ('ga4','old-property','2026-11-01','sessions',900,'2026-11-05T09:00:00Z');`);
    const r = await readAnalyticsOverview(db, 7, new Date("2026-11-05T18:00:00Z"));
    expect(r.traffic.startDay).toBe(r.commerce.period.startDay);
    expect(r.traffic.endDay).toBe(r.commerce.period.endDay);
    expect(r.traffic.events).toHaveLength(2);
    expect(r.traffic.events).toContainEqual(
      expect.objectContaining({ event: "audio_play", count: 4 }),
    );
    expect(r.traffic.imported).toEqual([expect.objectContaining({ property_id: "123", value: 0 })]);
    expect(JSON.stringify(r)).not.toContain("+407");
    sql.exec(`INSERT INTO cart_abandonments(id,abandoned_at,checkout_stage,value_bani,products_json) VALUES
      ('recent','2026-11-05T10:00:00Z','delivery',3200,'[]'),('old','2026-10-10T10:00:00Z','contact',9000,'[]');`);
    const board = await readStatisticsBoard(db, 7, new Date("2026-11-05T18:00:00Z"));
    expect(board.events).toEqual([{ day: "2026-11-05", event: "audio_play", count: 4 }]);
    expect(board.imports).toEqual([
      { source: "ga4", metric: "sessions", day: "2026-11-01", value: 0 },
    ]);
    expect(board.abandons).toEqual([{ stage: "delivery", count: 1 }]);
  });
  it("replays all migrations and returns one public row per product", async () => {
    const { db, sql } = database();
    const rows = await listPublicCatalog(db);
    expect(rows.length).toBe(8);
    expect(new Set(rows.map((r) => r.slug)).size).toBe(rows.length);
    sql
      .prepare(
        `INSERT INTO growth_event_daily(event_day,event_name,product_slug,path,event_count)
         VALUES('2026-10-04','page_view','','/',1),
               ('2026-10-04','product_view','hp-keeper','/produs-cutiuta-muzicala-harry-potter-hedwig',1)`,
      )
      .run();
    expect(
      sql
        .prepare(
          "SELECT event_name FROM growth_event_daily WHERE event_name IN ('page_view','product_view') ORDER BY event_name",
        )
        .all(),
    ).toEqual([{ event_name: "page_view" }, { event_name: "product_view" }]);
    expect(sql.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(
      sql
        .prepare(
          "SELECT legal_name,registration_number,registered_address,vat_status FROM legal_entities WHERE id='legal_entity_main'",
        )
        .get(),
    ).toMatchObject({
      legal_name: "DIGITAL ECOTECH SOLUTIONS S.R.L.",
      registration_number: "J2026041938009",
      registered_address: null,
      vat_status: "non_vat_payer",
    });
    sql
      .prepare("UPDATE legal_entities SET registered_address=? WHERE id='legal_entity_main'")
      .run("Adresă internă de test");
    sql
      .prepare(
        "UPDATE site_settings SET value_json=json_set(value_json,'$.registered_address',?) WHERE key='business.legal_entity'",
      )
      .run("Adresă publică de test");
    sql.exec(
      readFileSync(
        resolve("cloudflare/d1/migrations/0087_remove_public_registered_address.sql"),
        "utf8",
      ),
    );
    expect(
      sql
        .prepare(
          "SELECT json_extract(value_json,'$.registered_address') AS address FROM site_settings WHERE key='business.legal_entity'",
        )
        .get(),
    ).toEqual({ address: null });
    expect(
      sql
        .prepare(
          "SELECT registered_address AS address FROM legal_entities WHERE id='legal_entity_main'",
        )
        .get(),
    ).toEqual({ address: "Adresă internă de test" });
  });
  it("verifies Merchant Center tokens against the current Merchant API", async () => {
    const { db } = database();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ accounts: [] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const env = { DB: db, GOOGLE_MERCHANT_ACCESS_TOKEN: "merchant-test-token" } as CommerceEnv;
    await expect(checkConnection(env, "google_merchant")).resolves.toMatchObject({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://merchantapi.googleapis.com/accounts/v1/accounts?pageSize=1",
      expect.objectContaining({
        headers: { authorization: "Bearer merchant-test-token" },
        redirect: "manual",
      }),
    );
  });
  it("checks only the store GSC domain and rejects unrelated or unverified properties", async () => {
    const { db, sql, actor } = database();
    const env = { DB: db, INTEGRATION_ENCRYPTION_KEY: btoa("a".repeat(32)) } as CommerceEnv;
    await storeCredential(env, "google", "test-value", actor);
    const request = vi.fn();
    vi.stubGlobal("fetch", request);
    const siteUrl = "sc-domain:cutiutamagica.eu";
    const state = () =>
      sql
        .prepare("SELECT status FROM account_connections WHERE id='account_gsc_cutiuta_magica'")
        .get()?.status;
    for (const payload of [
      { siteUrl: "sc-domain:other.example", permissionLevel: "siteOwner" },
      { siteUrl, permissionLevel: "siteUnverifiedUser" },
      {},
    ]) {
      request.mockResolvedValueOnce(Response.json(payload));
      expect((await checkConnection(env, "google")).ok).toBe(false);
      expect(state()).toBe("degraded");
    }
    request.mockResolvedValueOnce(
      Response.json({ siteUrl, permissionLevel: "siteRestrictedUser" }),
    );
    expect((await checkConnection(env, "google")).ok).toBe(true);
    expect(state()).toBe("active");
    expect(
      request.mock.calls.every(
        ([url]) =>
          url === "https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Acutiutamagica.eu",
      ),
    ).toBe(true);
    await storeCredential(env, "google", "replacement", actor);
    expect(state()).toBe("setup_required");
  });
  it("encrypts credentials and binds ciphertext to its provider", async () => {
    const { db, sql, actor } = database();
    const env = { DB: db, INTEGRATION_ENCRYPTION_KEY: btoa("a".repeat(32)) } as CommerceEnv;
    await storeCredential(env, "smartship", "private-api-value", actor);
    expect(await credential(env, "smartship")).toBe("private-api-value");
    expect(
      JSON.stringify(sql.prepare("SELECT * FROM integration_credentials").all()),
    ).not.toContain("private-api-value");
    sql.exec("UPDATE integration_credentials SET provider='stripe'");
    await expect(credential(env, "stripe")).rejects.toThrow();
  });
  it("keeps Oblio onboarding inactive while storing its secret encrypted", async () => {
    const { db, sql, actor } = database();
    const env = { DB: db, INTEGRATION_ENCRYPTION_KEY: btoa("b".repeat(32)) } as CommerceEnv;
    await storeCredential(env, "oblio", "oblio-private-test-value", actor);
    expect(await credential(env, "oblio")).toBe("oblio-private-test-value");
    expect(
      sql
        .prepare(
          "SELECT status FROM provider_configurations WHERE provider='oblio' AND environment='production'",
        )
        .get(),
    ).toMatchObject({ status: "ready_for_test" });
    expect(
      JSON.stringify(sql.prepare("SELECT * FROM integration_credentials").all()),
    ).not.toContain("oblio-private-test-value");
  });
  it("deduplicates monthly reports and excludes customer identity", async () => {
    const { db, actor } = database();
    const env = { DB: db, APP_ENV: "production", RESEND_API_KEY: "test-token" } as CommerceEnv;
    await saveSetting(
      db,
      "owner_reports",
      {
        enabled: true,
        recipients: ["cutiutamagica@gmail.com"],
        day: 5,
        hour: 9,
        sales: true,
        products: true,
        traffic: false,
      },
      actor,
    );
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ id: "email-test" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const now = new Date("2026-09-15T10:00:00Z");
    await processOwnerReports(env, now);
    await processOwnerReports(env, now);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.to).toEqual(["cutiutamagica@gmail.com"]);
    expect(body.text).not.toContain("customer_email");
  });
  it("stops reports when the owner account is suspended", async () => {
    const { db, sql, actor } = database();
    await saveSetting(
      db,
      "owner_reports",
      { enabled: true, recipients: ["cutiutamagica@gmail.com"], day: 5, hour: 9 },
      actor,
    );
    sql.exec("UPDATE admin_users SET status='suspended' WHERE email='cutiutamagica@gmail.com'");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await processOwnerReports(
      { DB: db, APP_ENV: "production" } as CommerceEnv,
      new Date("2026-09-15T10:00:00Z"),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("does not send reports before the configured local hour", async () => {
    const { db, actor } = database();
    await saveSetting(
      db,
      "owner_reports",
      { enabled: true, recipients: ["owner@example.com"], day: 5, hour: 9 },
      actor,
    );
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await processOwnerReports(
      { DB: db, APP_ENV: "production" } as CommerceEnv,
      new Date("2026-09-05T05:00:00Z"),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("keeps supplier searches within daily budget and reuses recent successful runs", async () => {
    const { db, sql, actor } = database();
    await saveSetting(
      db,
      "supplier_research",
      { enabled: true, maxDailyRuns: 1, refreshDays: 7 },
      actor,
    );
    const id = String(
      sql.prepare("SELECT id FROM products WHERE product_type='music_box' LIMIT 1").get()!.id,
    );
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          web: {
            results: [
              {
                title: "Wooden hand crank music box",
                url: "https://www.alibaba.com/product-detail/test.html",
                description: "Wooden music box USD 8.50 per item",
              },
            ],
          },
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const env = { DB: db, BRAVE_SEARCH_API_KEY: "test" } as CommerceEnv;
    expect((await researchProduct(env, id)).count).toBe(1);
    await expect(researchProduct(env, id)).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(
      sql.prepare("SELECT price_text,price_status FROM supplier_suggestions").get(),
    ).toMatchObject({ price_text: "USD 8.50", price_status: "unverified" });
  });
  it("rejects spoofed supplier URLs and normalizes duplicate tracking links", () => {
    expect(marketplaceForUrl("https://alibaba.com.evil.test/x")).toBeNull();
    expect(marketplaceForUrl("https://user:secret@alibaba.com/x")).toBeNull();
    const rows = rankSupplierResults("music box", [
      {
        title: "Music box",
        description: "USD 12.50",
        url: "https://alibaba.com/product/x?utm_source=a",
      },
      {
        title: "Music box",
        description: "USD 12.50",
        url: "https://alibaba.com/product/x?utm_source=b",
      },
    ]);
    expect(rows).toHaveLength(1);
  });
  it("validates owner settings and year boundaries", () => {
    expect(reportSettingsSchema.safeParse({ enabled: true, recipients: [] }).success).toBe(false);
    expect(
      reportSettingsSchema.safeParse({ recipients: ["TEST@example.com", "test@example.com"] })
        .success,
    ).toBe(false);
    expect(previousMonth(new Date("2026-01-01T12:00:00Z"))).toBe("2025-12");
  });
});
