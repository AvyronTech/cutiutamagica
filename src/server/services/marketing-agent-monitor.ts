type MonitorSettings = {
  enabled: boolean;
  intervalMinutes: number;
  staleAfterHours: number;
};

type MonitorSnapshot = {
  activeSocialAccounts: number;
  activeMetricoolConnections: number;
  googleCredentialStatus: string | null;
  lastGscImportAt: string | null;
  failedSocialPosts: number;
  failedExchanges: number;
  failedRetentionItems: number;
  pendingApprovals: number;
  unverifiedScheduledPosts: number;
};

export type MarketingAgentBlocker =
  | "social_connector_unverified"
  | "gsc_credential_unverified"
  | "gsc_data_stale"
  | "schedule_state_unverified"
  | "failed_operations";

const fallbackSettings: MonitorSettings = {
  enabled: true,
  intervalMinutes: 60,
  staleAfterHours: 26,
};

function boundedInteger(value: unknown, minimum: number, maximum: number, fallback: number) {
  return Number.isInteger(value) && Number(value) >= minimum && Number(value) <= maximum
    ? Number(value)
    : fallback;
}

function parseMonitorSettings(valueJson: string | null): MonitorSettings {
  if (!valueJson) return fallbackSettings;
  try {
    const root = JSON.parse(valueJson) as { monitoring?: Record<string, unknown> };
    const monitoring = root.monitoring ?? {};
    return {
      enabled: typeof monitoring.enabled === "boolean" ? monitoring.enabled : true,
      intervalMinutes: boundedInteger(monitoring.intervalMinutes, 15, 1_440, 60),
      staleAfterHours: boundedInteger(monitoring.staleAfterHours, 1, 168, 26),
    };
  } catch {
    return fallbackSettings;
  }
}

export function evaluateMarketingAgentHealth(
  snapshot: MonitorSnapshot,
  staleAfterHours: number,
  now: Date,
): MarketingAgentBlocker[] {
  const blockers: MarketingAgentBlocker[] = [];
  if (snapshot.activeSocialAccounts + snapshot.activeMetricoolConnections === 0) {
    blockers.push("social_connector_unverified");
  }
  if (snapshot.googleCredentialStatus !== "verified") {
    blockers.push("gsc_credential_unverified");
  } else {
    const importedAt = snapshot.lastGscImportAt ? Date.parse(snapshot.lastGscImportAt) : Number.NaN;
    if (
      !Number.isFinite(importedAt) ||
      now.getTime() - importedAt > staleAfterHours * 60 * 60 * 1_000
    ) {
      blockers.push("gsc_data_stale");
    }
  }
  if (snapshot.failedSocialPosts + snapshot.failedExchanges + snapshot.failedRetentionItems > 0) {
    blockers.push("failed_operations");
  }
  if (snapshot.unverifiedScheduledPosts > 0) blockers.push("schedule_state_unverified");
  return blockers;
}

function bucharestDay(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Bucharest",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "00";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

const blockerCopy: Record<MarketingAgentBlocker, { title: string; message: string }> = {
  social_connector_unverified: {
    title: "Conectorii sociali necesită verificare",
    message:
      "Verifică identitatea și accesul API în Rețele sociale și postări. Sesiunea Metricool din browser nu acordă acces serverului.",
  },
  gsc_credential_unverified: {
    title: "Accesul GSC nu este verificat intern",
    message:
      "În Seiful de conturi, verifică accesul Google de citire la sc-domain:cutiutamagica.eu. Apoi importă datele din Surse de trafic.",
  },
  gsc_data_stale: {
    title: "Datele GSC trebuie reîmprospătate",
    message: "Ultimul import Search Console a depășit pragul de prospețime al agentului.",
  },
  failed_operations: {
    title: "Agentul are operațiuni eșuate",
    message:
      "Există publicări sau schimburi AVYRON eșuate. Verifică jurnalul înaintea unei reîncercări.",
  },
  schedule_state_unverified: {
    title: "Programări sociale fără confirmare externă",
    message:
      "Cel puțin o postare este marcată local ca programată fără chitanță externă. Reconcilierea Metricool trebuie refăcută înaintea publicării.",
  },
};

export async function processMarketingAgentMonitoring(db: D1Database, now = new Date()) {
  const [settingRow, lastRun] = await Promise.all([
    db
      .prepare("SELECT value_json FROM operational_settings WHERE key = 'agent.marketing_orders'")
      .first<{ value_json: string }>(),
    db
      .prepare(
        `SELECT completed_at
           FROM ai_runs
           WHERE agent_id = 'agent_marketing_orders' AND trigger_type = 'scheduled'
           ORDER BY created_at DESC LIMIT 1`,
      )
      .first<{ completed_at: string | null }>(),
  ]);
  const settings = parseMonitorSettings(settingRow?.value_json ?? null);
  if (!settings.enabled) return { skipped: true, reason: "disabled" as const };

  const lastRunAt = lastRun?.completed_at ? Date.parse(lastRun.completed_at) : Number.NaN;
  if (
    Number.isFinite(lastRunAt) &&
    now.getTime() - lastRunAt < settings.intervalMinutes * 60 * 1_000
  ) {
    return { skipped: true, reason: "interval" as const };
  }

  const expiredApprovals = await expireStaleApprovalRequests(db, now);

  const [
    social,
    metricool,
    google,
    gsc,
    failedSocial,
    failedExchanges,
    failedRetention,
    approvals,
    unverifiedScheduled,
  ] = await Promise.all([
    db
      .prepare(
        "SELECT COUNT(*) AS total FROM social_accounts a JOIN social_api_connections c ON c.account_id=a.id WHERE a.status='active' AND c.status='active' AND c.verified_at IS NOT NULL AND NULLIF(a.external_account_id,'') IS NOT NULL AND (c.expires_at IS NULL OR julianday(c.expires_at)>julianday('now'))",
      )
      .first<{ total: number }>(),
    db
      .prepare(
        `SELECT COUNT(*) AS total FROM account_connections
           WHERE owner = 'cutiuta_magica' AND provider = 'metricool' AND status = 'active'
             AND auth_method IN ('oauth','api_key','service_token') AND last_verified_at IS NOT NULL
             AND (expires_at IS NULL OR julianday(expires_at)>julianday('now'))`,
      )
      .first<{ total: number }>(),
    db
      .prepare("SELECT check_status FROM integration_credentials WHERE provider = 'google'")
      .first<{ check_status: string }>(),
    db
      .prepare(
        `SELECT MAX(imported_at) AS last_imported_at FROM traffic_daily_metrics
           WHERE source = 'gsc' AND property_id = 'sc-domain:cutiutamagica.eu'`,
      )
      .first<{ last_imported_at: string | null }>(),
    db
      .prepare("SELECT COUNT(*) AS total FROM social_posts WHERE status = 'failed'")
      .first<{ total: number }>(),
    db
      .prepare(
        `SELECT COUNT(*) AS total FROM agent_exchange_items
           WHERE agent_id = 'agent_marketing_orders' AND status IN ('failed','uncertain')`,
      )
      .first<{ total: number }>(),
    db
      .prepare("SELECT COUNT(*) AS total FROM storage_retention_items WHERE status = 'failed'")
      .first<{ total: number }>(),
    db
      .prepare("SELECT COUNT(*) AS total FROM approval_requests WHERE status = 'pending'")
      .first<{ total: number }>(),
    db
      .prepare(
        "SELECT COUNT(*) AS total FROM v_social_publication_state WHERE publication_state='schedule_unverified'",
      )
      .first<{ total: number }>(),
  ]);

  const snapshot: MonitorSnapshot = {
    activeSocialAccounts: Number(social?.total ?? 0),
    activeMetricoolConnections: Number(metricool?.total ?? 0),
    googleCredentialStatus: google?.check_status ?? null,
    lastGscImportAt: gsc?.last_imported_at ?? null,
    failedSocialPosts: Number(failedSocial?.total ?? 0),
    failedExchanges: Number(failedExchanges?.total ?? 0),
    failedRetentionItems: Number(failedRetention?.total ?? 0),
    pendingApprovals: Number(approvals?.total ?? 0),
    unverifiedScheduledPosts: Number(unverifiedScheduled?.total ?? 0),
  };
  const blockers = evaluateMarketingAgentHealth(snapshot, settings.staleAfterHours, now);
  const runId = crypto.randomUUID();
  const createdAt = now.toISOString();
  const expiry = new Date(now.getTime() + 48 * 60 * 60 * 1_000).toISOString();
  const notificationStatements = blockers.map((blocker) => {
    const copy = blockerCopy[blocker];
    return db
      .prepare(
        `INSERT OR IGNORE INTO admin_notifications (
           id, notification_type, severity, title, message, entity_type, entity_id,
           deduplication_key, action_url, created_at, expires_at
         ) VALUES (?1, 'integration', 'warning', ?2, ?3, 'ai_agent',
           'agent_marketing_orders', ?4, ?7, ?5, ?6)
           ON CONFLICT(deduplication_key) DO UPDATE SET expires_at=excluded.expires_at,
             created_at=excluded.created_at,read_at=NULL,action_url=excluded.action_url,message=excluded.message
           WHERE admin_notifications.dismissed_at IS NULL AND admin_notifications.expires_at<=excluded.created_at`,
      )
      .bind(
        crypto.randomUUID(),
        copy.title,
        copy.message,
        `marketing-agent:${blocker}:${bucharestDay(now)}`,
        createdAt,
        expiry,
        blocker === "gsc_credential_unverified"
          ? "/admin/accounts"
          : blocker === "gsc_data_stale"
            ? "/admin/traffic-sources"
            : blocker === "failed_operations"
              ? "/admin/ai"
              : "/admin/social",
      );
  });

  await db.batch([
    db
      .prepare(
        `INSERT INTO ai_runs (
           id, agent_id, trigger_type, input_json, output_json, status, token_count,
           estimated_cost_microunits, started_at, completed_at, created_at
         ) VALUES (?1, 'agent_marketing_orders', 'scheduled', ?2, ?3, 'completed',
           0, 0, ?4, ?4, ?4)`,
      )
      .bind(
        runId,
        JSON.stringify({ operation: "flow_monitor", settings }),
        JSON.stringify({ snapshot, blockers, expiredApprovals, externalCalls: 0 }),
        createdAt,
      ),
    db
      .prepare(
        `UPDATE admin_notifications SET expires_at=?1
      WHERE entity_type='ai_agent' AND entity_id='agent_marketing_orders'
      AND dismissed_at IS NULL AND expires_at>?1
      AND deduplication_key GLOB 'marketing-agent:*:????-??-??'
      AND substr(deduplication_key,17,length(deduplication_key)-27)
        IN (SELECT value FROM json_each(?2))`,
      )
      .bind(
        createdAt,
        JSON.stringify(
          Object.keys(blockerCopy).filter(
            (key) => !blockers.includes(key as MarketingAgentBlocker),
          ),
        ),
      ),
    ...notificationStatements,
  ]);

  return { skipped: false, runId, snapshot, blockers, expiredApprovals };
}
import { expireStaleApprovalRequests } from "./approval-orchestrator";
