import { z } from "zod";
import { boundedBytes } from "./bounded-json";
import {
  constantTimeEqual,
  digestHex,
  hmacHex,
  ProviderError,
  type CommerceEnv,
} from "../integrations/provider-runtime";
import { emagCredentials, emagId } from "../integrations/emag";
import { importEmagOrder } from "../services/emag-orders";
import { rateLimit } from "../security/events";

export const emagCollectorPath = "/api/v1/admin/marketplace-fiscal/emag-collector";
const payloadSchema = z
  .object({
    account: z.string().email().max(254),
    readAt: z.string().datetime(),
    orders: z
      .array(
        z
          .object({
            order: z
              .object({ id: emagId, vendor_name: z.literal("Digital Ecotech Solutions") })
              .passthrough(),
            attachments: z
              .array(
                z
                  .object({ order_id: emagId.optional(), type: z.coerce.number().int() })
                  .passthrough(),
              )
              .max(40),
          })
          .strict(),
      )
      .max(8),
  })
  .strict();
const response = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "private, no-store" } });

/** A dedicated signed, inbound-only reader; never accepts SQL, URLs, credentials or provider writes. */
export async function handleEmagCollector(request: Request, env: CommerceEnv): Promise<Response> {
  const secret = env.EMAG_COLLECTOR_SECRET;
  if (!secret || secret.length < 32) return response({ error: { code: "NOT_FOUND" } }, 404);
  if (request.method !== "POST") return response({ error: { code: "METHOD_NOT_ALLOWED" } }, 405);
  try {
    const timestamp = request.headers.get("x-emag-timestamp") ?? "";
    const nonce = request.headers.get("x-emag-nonce") ?? "";
    const supplied = request.headers.get("x-emag-signature") ?? "";
    if (
      !/^\d{13}$/.test(timestamp) ||
      Math.abs(Date.now() - Number(timestamp)) > 120000 ||
      !/^[a-f0-9-]{36}$/.test(nonce) ||
      !/^[a-f0-9]{64}$/.test(supplied)
    )
      return response({ error: { code: "SIGNATURE_INVALID" } }, 401);
    if (request.headers.get("content-type") !== "application/json")
      return response({ error: { code: "INVALID_TYPE" } }, 415);
    const bytes = await boundedBytes(request, 512000);
    const hash = await digestHex("SHA-256", bytes.buffer);
    const signed = ["POST", emagCollectorPath, timestamp, nonce, hash].join("\n");
    if (!constantTimeEqual(await hmacHex(secret, signed), supplied))
      return response({ error: { code: "SIGNATURE_INVALID" } }, 401);
    // Authenticate before consuming database quota. The key permits only this bounded operation.
    await rateLimit(env.DB, "emag-collector", "reader", 12, 900);
    const payload = payloadSchema.parse(JSON.parse(new TextDecoder().decode(bytes)));
    const c = await emagCredentials(env);
    const accountState = await env.DB.prepare(
      "SELECT status FROM integration_accounts WHERE id='integration_emag_production'",
    ).first<{ status: string }>();
    if (accountState && ["disabled", "revoked"].includes(accountState.status))
      return response({ error: { code: "CONNECTOR_DISABLED" } }, 403);
    if (payload.account.toLowerCase() !== c.username.toLowerCase())
      return response({ error: { code: "ACCOUNT_MISMATCH" } }, 403);
    if (new Set(payload.orders.map((item) => item.order.id)).size !== payload.orders.length)
      return response({ error: { code: "DUPLICATE_ORDERS" } }, 400);
    if (Math.abs(Date.now() - Date.parse(payload.readAt)) > 120000)
      return response({ error: { code: "SNAPSHOT_EXPIRED" } }, 401);
    const fingerprint = await digestHex("SHA-256", c.username.toLowerCase());
    const prior = await env.DB.prepare(
      "SELECT account_fingerprint FROM emag_sync_state WHERE id=1",
    ).first<{ account_fingerprint: string }>();
    if (prior && prior.account_fingerprint !== fingerprint)
      return response({ error: { code: "ACCOUNT_MISMATCH" } }, 403);
    const now = new Date().toISOString();
    const eventId = `emag-collector-${nonce}`;
    const claim = await env.DB.prepare(
      `INSERT OR IGNORE INTO webhook_events(id,provider,external_event_id,event_type,signature_valid,payload_hash,status) VALUES(?,'emag_collector',?,'orders.read',1,?,'processing')`,
    )
      .bind(eventId, nonce, hash)
      .run();
    if (!claim.meta.changes) return response({ data: { replayed: true } });
    const results = [];
    let changed = 0,
      failed = 0;
    for (const item of payload.orders) {
      try {
        const before = await env.DB.prepare(
          "SELECT modified FROM emag_order_sources WHERE external_id=?",
        )
          .bind(item.order.id)
          .first<{ modified: string }>();
        const result = await importEmagOrder(
          env.DB,
          item.order,
          item.attachments.some(
            (a) => a.type === 1 && (a.order_id == null || a.order_id === item.order.id),
          ),
        );
        if (!before || before.modified !== item.order.modified) changed++;
        results.push({ id: item.order.id, ...result });
        await env.DB.prepare("DELETE FROM emag_sync_issues WHERE external_id=?")
          .bind(item.order.id)
          .run();
      } catch (error) {
        failed++;
        const code = error instanceof ProviderError ? error.code : "EMAG_IMPORT_REVIEW";
        await env.DB.prepare(
          `INSERT INTO emag_sync_issues(external_id,code,updated_at) VALUES(?,?,?) ON CONFLICT(external_id) DO UPDATE SET code=excluded.code,updated_at=excluded.updated_at`,
        )
          .bind(item.order.id, code, now)
          .run();
        results.push({ id: item.order.id, error: code });
      }
    }
    await env.DB.batch([
      env.DB.prepare(
        "UPDATE integration_credentials SET check_status='verified',checked_at=? WHERE provider='emag'",
      ).bind(now),
      env.DB.prepare(
        "UPDATE sales_channels SET status=CASE WHEN status='disabled' THEN status ELSE 'active' END,last_healthcheck_at=?,last_healthcheck_status='ok',updated_at=? WHERE code='emag'",
      ).bind(now, now),
      env.DB.prepare(
        "UPDATE integration_accounts SET status=CASE WHEN status='disabled' THEN status ELSE 'connected' END,last_healthcheck_at=?,last_success_at=?,last_error_code=NULL,last_error_message=NULL,updated_at=? WHERE id='integration_emag_production'",
      ).bind(now, now, now),
      env.DB.prepare(
        `INSERT INTO emag_sync_state(id,account_fingerprint,verified_at,last_sync_at) VALUES(1,?,?,?) ON CONFLICT(id) DO UPDATE SET verified_at=excluded.verified_at,last_sync_at=excluded.last_sync_at WHERE account_fingerprint=excluded.account_fingerprint`,
      ).bind(fingerprint, now, now),
      env.DB.prepare(`UPDATE webhook_events SET status=?,processed_at=? WHERE id=?`).bind(
        failed ? "failed" : "processed",
        now,
        eventId,
      ),
      env.DB.prepare(
        `INSERT INTO sync_jobs(id,channel_id,job_type,direction,status,requested_by,result_json,records_seen,records_changed,records_failed,started_at,finished_at) VALUES(?,'channel_emag','import_orders','inbound',?,'emag-collector',?,?,?,?,?,?)`,
      ).bind(
        eventId,
        failed ? "partial" : "succeeded",
        JSON.stringify({ results }),
        payload.orders.length,
        changed,
        failed,
        now,
        now,
      ),
      env.DB.prepare(
        `DELETE FROM webhook_events WHERE id IN (SELECT id FROM webhook_events WHERE provider='emag_collector' AND datetime(received_at)<datetime('now','-30 days') LIMIT 100)`,
      ),
    ]);
    return response({
      data: {
        results,
        recordsSeen: payload.orders.length,
        recordsChanged: changed,
        recordsFailed: failed,
      },
    });
  } catch (error) {
    const status =
      (error as { statusCode?: number; status?: number }).statusCode ??
      (error as { status?: number }).status ??
      400;
    return response(
      {
        error: { code: error instanceof ProviderError ? error.code : "COLLECTOR_REQUEST_REJECTED" },
      },
      status,
    );
  }
}
