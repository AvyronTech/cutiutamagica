import { afterEach, describe, expect, it, vi } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { syncSamedayStatuses, getSamedayTracking } from "./sameday-sync";
import type { CommerceEnv } from "../integrations/provider-runtime";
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
  vi.restoreAllMocks();
  for (const db of databases.splice(0)) db.close();
});

function fixture() {
  const { db, sql } = database();
  const now = Date.parse("2026-12-19T16:00:00Z");
  vi.spyOn(Date, "now").mockReturnValue(now);
  sql.exec(`INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,subtotal_bani,total_bani,customer_name,customer_phone_e164) VALUES('qa','QA','qa','qa','channel_website',13099,13099,'Client QA','+40700000000');
  INSERT INTO shipments(id,order_id,provider,awb,status,created_at) VALUES('shipment','qa','sameday_eawb','QA-AWB-001','label_created','2026-12-19T13:00:00Z');`);
  const env = {
    DB: db,
    SAMEDAY_API_CREDENTIALS: JSON.stringify({ username: "test", password: "test" }),
  } as CommerceEnv;
  const row = {
    parcelAwbNumber: "QA-AWB-001001",
    statusId: 9,
    statusLabel: "Coletul a fost livrat cu succes.",
    statusState: "The parcel has been successfully delivered",
    statusDate: "2026-12-19T15:19:33+02:00",
    transitLocation: "",
    inReturn: false,
  };
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    if (url.pathname === "/api/authenticate")
      return new Response(JSON.stringify({ token: "test-token" }));
    const start = Number(url.searchParams.get("startTimestamp")),
      end = Number(url.searchParams.get("endTimestamp"));
    const t = Date.parse(row.statusDate) / 1000;
    return new Response(
      JSON.stringify({
        currentPage: Number(url.searchParams.get("page")),
        perPage: 100,
        data: t >= start && t <= end ? [row, { ...row, parcelAwbNumber: "OTHER-AWB001" }] : [],
      }),
    );
  });
  vi.stubGlobal("fetch", fetchMock);
  return { db, sql, env, fetchMock, row };
}
describe("durable account-wide SAMEDAY synchronization", () => {
  it("replays bounded windows, stores only known AWBs and deduplicates overlaps", async () => {
    const { env, sql, fetchMock } = fixture();
    expect(await syncSamedayStatuses(env)).toMatchObject({ reason: "current" });
    expect(sql.prepare("SELECT COUNT(*) n FROM shipment_events").get()).toMatchObject({ n: 1 });
    const calls = fetchMock.mock.calls.length;
    expect(await syncSamedayStatuses(env)).toMatchObject({ reason: "recent_or_busy" });
    expect(fetchMock).toHaveBeenCalledTimes(calls);
    expect(await getSamedayTracking(env, "QA-AWB-001")).toMatchObject({
      status: "delivered",
      deliveredAt: "2026-12-19T13:19:33.000Z",
      expectedCodBani: null,
    });
    sql.prepare("DELETE FROM operational_settings WHERE key='sameday.status_sync'").run();
    await syncSamedayStatuses(env);
    expect(sql.prepare("SELECT COUNT(*) n FROM shipment_events").get()).toMatchObject({ n: 1 });
    expect(
      JSON.stringify(sql.prepare("SELECT metadata_json FROM shipment_events").get()),
    ).not.toContain("password");
  });
  it("does not advance past a provider error and resumes the same interval", async () => {
    const { env, sql, fetchMock } = fixture();
    fetchMock
      .mockImplementationOnce(async () => new Response(JSON.stringify({ token: "test-token" })))
      .mockImplementationOnce(async () => new Response("unavailable", { status: 503 }));
    await expect(syncSamedayStatuses(env)).rejects.toThrow();
    const state = JSON.parse(
      String(
        sql
          .prepare("SELECT value_json FROM operational_settings WHERE key='sameday.status_sync'")
          .get()!.value_json,
      ),
    );
    expect(state).toMatchObject({
      start: Date.parse("2026-12-19T12:59:00Z") / 1000,
      page: 1,
      leaseUntil: 0,
      lastError: "SAMEDAY_TRACKING_FAILED",
    });
    expect(await syncSamedayStatuses(env)).toMatchObject({ reason: "current" });
  });
  it("resumes full-page pagination before advancing the time window", async () => {
    const { env, sql, fetchMock, row } = fixture();
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.pathname === "/api/authenticate")
        return new Response(JSON.stringify({ token: "test-token" }));
      const page = Number(url.searchParams.get("page"));
      return new Response(
        JSON.stringify({
          currentPage: page,
          perPage: 100,
          data: page === 1 ? Array.from({ length: 100 }, () => row) : [],
        }),
      );
    });
    expect(await syncSamedayStatuses(env, 1)).toMatchObject({ pages: 1, reason: "catching_up" });
    const state = JSON.parse(
      String(
        sql
          .prepare("SELECT value_json FROM operational_settings WHERE key='sameday.status_sync'")
          .get()!.value_json,
      ),
    );
    expect(state.page).toBe(2);
    expect(sql.prepare("SELECT COUNT(*) n FROM shipment_events").get()).toMatchObject({ n: 1 });
    await expect(syncSamedayStatuses(env, 5)).rejects.toThrow();
  });
  it("recovers an AWB registered after its delivery without rewinding the account cursor", async () => {
    const { env, sql, fetchMock } = fixture();
    const now = Math.floor(Date.now() / 1000);
    sql.exec(`UPDATE orders SET placed_at='2026-12-19T12:00:00Z' WHERE id='qa';
      UPDATE shipments SET created_at='2026-12-19T15:40:00Z' WHERE id='shipment';`);
    const cursor = { start: now - 300, end: now, page: 1, checkedAt: now };
    sql
      .prepare(
        "INSERT INTO operational_settings(key,value_json,updated_at) VALUES('sameday.status_sync',?,CURRENT_TIMESTAMP)",
      )
      .run(JSON.stringify(cursor));
    expect(await getSamedayTracking(env, "QA-AWB-001")).toMatchObject({ status: "delivered" });
    expect(fetchMock).toHaveBeenCalledTimes(3); // authentication and two bounded pages
    expect(sql.prepare("SELECT COUNT(*) n FROM shipment_events").get()).toEqual({ n: 1 });
    expect(
      JSON.parse(
        String(
          sql
            .prepare("SELECT value_json FROM operational_settings WHERE key='sameday.status_sync'")
            .get()!.value_json,
        ),
      ),
    ).toEqual(cursor);
    await getSamedayTracking(env, "QA-AWB-001");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
  it("keeps secrets absent and rejects unknown AWBs without outbound traffic", async () => {
    const { env, fetchMock } = fixture();
    expect(await syncSamedayStatuses({ ...env, SAMEDAY_API_CREDENTIALS: undefined })).toMatchObject(
      { reason: "not_configured" },
    );
    await expect(getSamedayTracking(env, "OTHER-AWB")).rejects.toThrow(/asociat/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
