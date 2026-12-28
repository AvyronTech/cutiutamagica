import type { CommerceEnv } from "../integrations/provider-runtime";
import { credentialStatuses } from "./growth-settings";

export type Connection = {
  id: string;
  provider: string;
  owner: string;
  label: string;
  authMethod: string;
  secretReference: string | null;
  status: string;
  scopesJson: string;
  lastVerifiedAt: string | null;
  expiresAt: string | null;
  notes: string | null;
};
const rank = (provider: string) =>
  (
    ({
      trendyol: 0,
      emag: 1,
      smartship: 2,
      stripe: 3,
      oblio: 4,
      browser_control: 5,
      cloudflare_workers_ai: 6,
      google_search_console: 7,
      olx: 98,
      okazii: 99,
    }) as Record<string, number>
  )[provider] ?? 50;
export function byChannel(a: { code: string }, b: { code: string }) {
  return rank(a.code) - rank(b.code);
}
const collectorStatusSql = `SELECT finished_at,status,records_failed FROM sync_jobs
  WHERE channel_id='channel_emag' AND requested_by='emag-collector' AND job_type='import_orders' AND direction='inbound' AND finished_at IS NOT NULL ORDER BY finished_at DESC LIMIT 1`;
export async function accountInventory(
  env: CommerceEnv,
  rows: Connection[],
  ua: string,
  now = Date.now(),
) {
  const [credentials, results] = await Promise.all([
    credentialStatuses(env),
    env.DB.batch<Record<string, string | number | null>>([
      env.DB.prepare(collectorStatusSql),
      env.DB.prepare(
        "SELECT enabled,verified_at,last_order_sync_at,last_error_code FROM trendyol_sync_state WHERE id=1",
      ),
      env.DB.prepare(
        "SELECT provider,status,last_healthcheck_at FROM provider_configurations WHERE environment='production' AND capability='marketplace_sync' AND provider IN ('emag','trendyol')",
      ),
      env.DB.prepare(
        "SELECT provider,updated_at FROM integration_credentials WHERE provider IN ('emag','trendyol')",
      ),
      env.DB.prepare(
        "SELECT json_extract(value_json,'$.workersAi.enabled') AS editorial FROM operational_settings WHERE key='agent.marketing_orders'",
      ),
      env.DB.prepare("SELECT enabled,ai_enabled FROM chat_settings WHERE id='default'"),
      env.DB.prepare(
        "SELECT provider,status FROM integration_accounts WHERE id IN ('integration_emag_production','integration_trendyol_production')",
      ),
    ]),
  ]);
  const [job] = results[0].results,
    [trend] = results[1].results,
    [agent] = results[4].results,
    [chat] = results[5].results;
  const date = (v: unknown) => (typeof v === "string" && Number.isFinite(Date.parse(v)) ? v : null);
  const stamp = (v: unknown) => (date(v) ? Date.parse(String(v)) : 0);
  const api = (p: string) => credentials.find((c) => c.provider === p);
  const uaOpera = /\b(?:OPR|OPiOS|Opera)\//i.test(ua);
  function inspect(row: Connection) {
    const summary = (
      state: "ok" | "review" | "info" | "off",
      label: string,
      detail: string,
      verified: unknown = null,
      synced: unknown = null,
    ) => ({ state, label, detail, verified: date(verified), synced: date(synced) });
    if (row.status === "revoked") return summary("off", "Revocat", "Accesul a fost revocat.");
    if (row.status === "expired" || (row.expiresAt && stamp(row.expiresAt) <= now))
      return summary("review", "Expirat", "Reautorizează accesul înainte de utilizare.");
    if (
      row.owner === "cutiuta_magica" &&
      row.authMethod === "device_session" &&
      ["ollama_local", "comfyui_local"].includes(row.provider) &&
      row.id === "connection_ai_" + row.provider
    ) {
      // The runner sends a signed heartbeat at most four minutes apart.
      const last = stamp(row.lastVerifiedAt);
      const recent =
        row.status === "active" && last > 0 && last <= now && now - last <= 2 * 240_000;
      return summary(
        recent ? "ok" : "review",
        recent
          ? "Semnal recent"
          : row.status === "degraded"
            ? "Serviciu indisponibil"
            : "Fără semnal recent",
        recent
          ? "Agentul local a confirmat disponibilitatea serviciului."
          : "Verifică serviciul pe calculatorul dedicat și semnalul semnat al agentului local.",
        row.lastVerifiedAt,
      );
    }
    if (row.status === "degraded")
      return summary(
        "review",
        "De verificat",
        "Ultima verificare a conexiunii a semnalat o eroare.",
        row.lastVerifiedAt,
      );
    const own = row.owner === "cutiuta_magica";
    if (own && row.id === "account_opera_cutiuta_magica" && row.authMethod === "device_session") {
      return uaOpera
        ? summary(
            "ok",
            "Sesiune Opera",
            "Dashboard deschis în Opera. Accesul la alte site-uri se verifică separat.",
          )
        : summary(
            "info",
            "Verificare în browser",
            "Deschide această pagină în Opera. Profilul și controlul la distanță nu sunt confirmate de server.",
          );
    }
    if (own && row.id === "account_workers_ai_cutiuta_magica" && row.authMethod === "manual") {
      const bound = typeof env.AI?.run === "function";
      return bound
        ? summary(
            "info",
            "Conectat la Worker",
            [
              "Asistent editorial " + (agent?.editorial === 1 ? "activat în setări" : "oprit"),
              "chat " +
                (chat?.enabled === 1 && chat?.ai_enabled === 1 ? "activat în setări" : "oprit"),
            ].join(" · ") + ". Disponibilitatea modelului și cota nu au fost testate.",
          )
        : summary("review", "Legătură absentă", "Verifică configurarea AI în Worker.");
    }
    const p = row.provider ?? "";
    if (
      own &&
      (p === "emag" || p === "trendyol") &&
      row.id === "account_" + p + "_cutiuta_magica" &&
      row.authMethod === "api_key"
    ) {
      const credential = api(p),
        provider = results[2].results.find((r) => r.provider === p);
      const account = results[6].results.find((r) => r.provider === p);
      if ([provider?.status, account?.status].some((s) => s === "disabled" || s === "revoked"))
        return summary("off", "Dezactivat", "Verifică accesul în Canale de vânzare.");
      const changed = stamp(results[3].results.find((r) => r.provider === p)?.updated_at);
      const directFailed =
        provider?.status === "degraded" && stamp(provider.last_healthcheck_at) >= changed;
      if (
        p === "emag" &&
        env.EMAG_COLLECTOR_SECRET &&
        job &&
        stamp(job.finished_at) > 0 &&
        stamp(job.finished_at) >= changed
      ) {
        const stale = now - stamp(job.finished_at) > 60 * 60 * 1000;
        const partial = job.status !== "succeeded" || Number(job.records_failed) > 0;
        return summary(
          partial || stale || directFailed ? "review" : "ok",
          partial ? "Import de verificat" : stale ? "Sincronizare întârziată" : "Colector activ",
          (partial
            ? "Ultimul import a semnalat erori."
            : stale
              ? "A trecut peste o oră de la ultima rulare."
              : "Import de comenzi prin colectorul dedicat.") +
            (directFailed
              ? " Verificarea directă din Worker a eșuat."
              : " Accesul direct din Worker se verifică separat."),
          provider?.last_healthcheck_at,
          job.finished_at,
        );
      }
      if (!credential?.configured)
        return summary(
          "review",
          "Lipsește accesul API",
          "Configurează datele contului în Canale de vânzare.",
        );
      if (credential.status === "failed" || directFailed)
        return summary(
          "review",
          "Verificare nereușită",
          "Verifică identitatea și drepturile API.",
          credential.checkedAt,
        );
      if (
        p === "trendyol" &&
        trend &&
        stamp(trend.verified_at) > 0 &&
        stamp(trend.verified_at) >= changed
      ) {
        const problem = Boolean(trend.last_error_code);
        return summary(
          problem ? "review" : "ok",
          problem ? "Sincronizare de verificat" : "API verificat",
          problem
            ? "Ultima sincronizare a raportat o eroare."
            : trend.enabled === 1
              ? "Sincronizarea comenzilor este activată."
              : "Sincronizarea automată este oprită.",
          trend.verified_at,
          trend.last_order_sync_at,
        );
      }
      return credential.status === "verified" && credential.checkedAt
        ? summary(
            "ok",
            "API verificat",
            "Verificare de citire. Importul se urmărește separat.",
            credential.checkedAt,
          )
        : summary(
            "review",
            "De verificat",
            "Date configurate. Verifică accesul API în Canale de vânzare.",
          );
    }
    if (own && row.id === "account_gsc_cutiuta_magica" && row.authMethod === "oauth") {
      const google = api("google");
      return google?.configured && google.status === "verified" && google.checkedAt
        ? summary("ok", "Citire verificată", "Proprietatea cutiutamagica.eu.", google.checkedAt)
        : summary(
            "review",
            google?.configured ? "Acces neconfirmat" : "OAuth neconfigurat",
            "Verifică accesul de citire în Surse de trafic.",
          );
    }
    if (row.authMethod === "device_session" && row.status === "active" && row.lastVerifiedAt)
      return summary(
        "info",
        "Verificare anterioară",
        "Sesiunea actuală nu a fost verificată.",
        row.lastVerifiedAt,
      );
    if (row.status === "active" && row.lastVerifiedAt)
      return summary("ok", "Verificat", row.notes ?? "", row.lastVerifiedAt);
    if (row.authMethod === "manual") return summary("info", "Manual", row.notes ?? "");
    return summary("review", "Neconfirmat", row.notes ?? "Accesul nu este confirmat.");
  }
  return rows
    .map((row) => ({ ...row, health: inspect(row) }))
    .sort(
      (a, b) =>
        Number(a.owner !== "cutiuta_magica") - Number(b.owner !== "cutiuta_magica") ||
        rank(String(a.provider)) - rank(String(b.provider)) ||
        Number(b.authMethod === "api_key") - Number(a.authMethod === "api_key"),
    );
}
