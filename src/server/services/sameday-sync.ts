import { SAMEDAY_EAWB_PROVIDER } from "@/lib/sameday-eawb";
import {
  authenticateSameday,
  getSamedayStatusPage,
  parseSamedaySyncTracking,
  samedayCredentials,
  samedayParcelIndex,
  SAMEDAY_PAGE_SIZE,
  SAMEDAY_WINDOW_SECONDS,
  type SamedayStatusEvent,
} from "../integrations/sameday";
import { digestHex, ProviderError, type CommerceEnv } from "../integrations/provider-runtime";

const settingKey = "sameday.status_sync";
type Cursor = {
  start: number;
  end: number;
  page: number;
  leaseUntil?: number;
  leaseToken?: string;
  checkedAt?: number;
  lastError?: string | null;
};

// One account-wide cursor, using the existing operational settings and shipment
// event store. No credentials, full provider pages or unrelated AWBs are stored.
export async function syncSamedayStatuses(env: CommerceEnv, maxPages = 4) {
  if (!samedayCredentials(env)) return { pages: 0, events: 0, reason: "not_configured" };
  if (!Number.isSafeInteger(maxPages) || maxPages < 1 || maxPages > 4)
    throw new Error("Lot SAMEDAY invalid.");
  const known = await env.DB.prepare(
    `SELECT id,awb,parcel_count,created_at FROM shipments WHERE provider=?1 AND awb IS NOT NULL AND status NOT IN ('cancelled','returned') ORDER BY created_at LIMIT 500`,
  )
    .bind(SAMEDAY_EAWB_PROVIDER)
    .all<{ id: string; awb: string; parcel_count: number; created_at: string }>();
  if (!known.results.length) return { pages: 0, events: 0, reason: "no_shipments" };
  const now = Math.floor(Date.now() / 1000),
    lease = crypto.randomUUID();
  const initialStart = Math.max(0, Math.floor(Date.parse(known.results[0].created_at) / 1000) - 60);
  if (!Number.isSafeInteger(initialStart)) throw new Error("Data expedierii SAMEDAY lipsește.");
  await env.DB.prepare(
    `INSERT OR IGNORE INTO operational_settings(key,value_json,updated_at) VALUES(?1,?2,?3)`,
  )
    .bind(
      settingKey,
      JSON.stringify({
        start: initialStart,
        end: Math.min(initialStart + SAMEDAY_WINDOW_SECONDS, now),
        page: 1,
      }),
      new Date().toISOString(),
    )
    .run();
  const acquired = await env.DB.prepare(
    `UPDATE operational_settings SET value_json=json_set(value_json,'$.leaseToken',?2,'$.leaseUntil',?3),version=version+1,updated_at=?4 WHERE key=?1 AND COALESCE(json_extract(value_json,'$.leaseUntil'),0)<?5 AND (COALESCE(json_extract(value_json,'$.checkedAt'),0)<?6 OR json_extract(value_json,'$.end')<?7) RETURNING value_json`,
  )
    .bind(settingKey, lease, now + 180, new Date().toISOString(), now, now - 60, now - 300)
    .first<{ value_json: string }>();
  if (!acquired) return { pages: 0, events: 0, reason: "recent_or_busy" };
  let state: Cursor;
  let pages = 0,
    events = 0;
  try {
    state = JSON.parse(acquired.value_json) as Cursor;
    if (
      ![state.start, state.end, state.page].every(Number.isSafeInteger) ||
      state.start < 0 ||
      state.page < 1 ||
      state.end - state.start > SAMEDAY_WINDOW_SECONDS
    )
      throw new Error("Cursor SAMEDAY invalid.");
    const token = await authenticateSameday(env);
    for (; pages < maxPages && state.start < now; pages++) {
      if (state.page === 1) state.end = Math.min(state.start + SAMEDAY_WINDOW_SECONDS, now);
      if (state.end <= state.start) break;
      const rows = await getSamedayStatusPage(token, state.start, state.end, state.page);
      const writes: D1PreparedStatement[] = [];
      const matched: Array<{
        id: string;
        shipmentId: string;
        event: SamedayStatusEvent & { source: string };
      }> = [];
      for (const row of rows) {
        const shipment = known.results.find((s) => {
          const index = samedayParcelIndex(s.awb, row.parcelAwbNumber);
          return index !== null && index <= s.parcel_count;
        });
        if (!shipment) continue;
        const key = await digestHex(
          "SHA-256",
          JSON.stringify([
            shipment.id,
            row.parcelAwbNumber,
            row.statusId,
            row.statusDate,
            row.statusLabel,
            row.inReturn,
          ]),
        );
        matched.push({
          id: `sameday-api:${key}`,
          shipmentId: shipment.id,
          event: { ...row, source: "sameday.status-sync" },
        });
        events++;
      }
      if (matched.length)
        writes.push(
          env.DB.prepare(
            `INSERT OR IGNORE INTO shipment_events(id,shipment_id,provider_event_id,status,description,location,occurred_at,metadata_json)
      SELECT json_extract(j.value,'$.id'),json_extract(j.value,'$.shipmentId'),json_extract(j.value,'$.id'),'sameday_api_status',json_extract(j.value,'$.event.statusLabel'),json_extract(j.value,'$.event.transitLocation'),json_extract(j.value,'$.event.statusDate'),json_extract(j.value,'$.event')
      FROM json_each(?1) j WHERE EXISTS(SELECT 1 FROM operational_settings WHERE key=?2 AND json_extract(value_json,'$.leaseToken')=?3)`,
          ).bind(JSON.stringify(matched), settingKey, lease),
        );
      if (rows.length === SAMEDAY_PAGE_SIZE) state.page++;
      else {
        state.start = state.end - 300;
        state.page = 1;
      }
      const caughtUp = rows.length < SAMEDAY_PAGE_SIZE && state.end >= now;
      writes.push(
        env.DB.prepare(
          `UPDATE operational_settings SET value_json=?2,version=version+1,updated_at=?3 WHERE key=?1 AND json_extract(value_json,'$.leaseToken')=?4 RETURNING key`,
        ).bind(
          settingKey,
          JSON.stringify({ ...state, lastError: null }),
          new Date().toISOString(),
          lease,
        ),
      );
      const result = await env.DB.batch(writes);
      if (!result.at(-1)?.results.length)
        throw new Error("Sincronizarea SAMEDAY a fost preluată de altă execuție.");
      if (caughtUp) {
        pages++;
        break;
      }
    }
    await env.DB.prepare(
      `UPDATE operational_settings SET value_json=json_set(value_json,'$.leaseUntil',0,'$.checkedAt',?3,'$.lastError',NULL),updated_at=?4 WHERE key=?1 AND json_extract(value_json,'$.leaseToken')=?2`,
    )
      .bind(settingKey, lease, now, new Date().toISOString())
      .run();
    return { pages, events, reason: state.end >= now ? "current" : "catching_up" };
  } catch (error) {
    const code = error instanceof ProviderError ? error.code : "SAMEDAY_SYNC_FAILED";
    await env.DB.prepare(
      `UPDATE operational_settings SET value_json=json_set(value_json,'$.leaseUntil',0,'$.lastError',?3),updated_at=?4 WHERE key=?1 AND json_extract(value_json,'$.leaseToken')=?2`,
    )
      .bind(settingKey, lease, code, new Date().toISOString())
      .run();
    await env.DB.prepare(
      `INSERT OR IGNORE INTO admin_notifications(id,notification_type,severity,title,message,entity_type,entity_id,deduplication_key,action_url) VALUES(?1,'shipping','warning','SAMEDAY · sincronizare întreruptă','Evenimentele se reiau de la ultimul interval salvat. Verifică accesul API și actualizează trackingul.','integration','sameday',?1,'/admin/shipping')`,
    )
      .bind(`sameday-sync:${code}:${new Date().toISOString().slice(0, 10)}`)
      .run();
    throw error;
  }
}

export async function getSamedayTracking(env: CommerceEnv, awb: string) {
  if (!samedayCredentials(env))
    throw new ProviderError(
      "Accesul API SAMEDAY nu este configurat. Verifică expedierea în eAWB.",
      "SAMEDAY_NOT_CONFIGURED",
      409,
    );
  const shipment = await env.DB.prepare(
    `SELECT id,parcel_count FROM shipments WHERE provider=?1 AND awb=?2`,
  )
    .bind(SAMEDAY_EAWB_PROVIDER, awb)
    .first<{ id: string; parcel_count: number }>();
  if (!shipment)
    throw new ProviderError(
      "AWB-ul SAMEDAY nu este asociat magazinului.",
      "SAMEDAY_INVALID_AWB",
      400,
    );
  await syncSamedayStatuses(env);
  const rows = await env.DB.prepare(
    `SELECT metadata_json FROM shipment_events WHERE shipment_id=?1 AND status='sameday_api_status' ORDER BY occurred_at DESC LIMIT 1000`,
  )
    .bind(shipment.id)
    .all<{ metadata_json: string }>();
  const events = rows.results.map((row) => JSON.parse(row.metadata_json) as SamedayStatusEvent);
  return parseSamedaySyncTracking(events, awb, shipment.parcel_count);
}
