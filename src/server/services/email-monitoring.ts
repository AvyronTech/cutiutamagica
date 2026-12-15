import { z } from "zod";
import { fetchWithTimeout, type CommerceEnv } from "../integrations/provider-runtime";
import { credential } from "./growth-settings";

export const resendFreeLimits = { daily: 100, monthly: 3000 };
export const resendStoreLimits = { daily: 95, monthly: 2900 };

export async function resendStoreUsage(db: D1Database) {
  const count = await db
    .prepare(
      `SELECT COUNT(CASE WHEN updated_at>=strftime('%Y-%m-%dT00:00:00Z','now') THEN 1 END) AS daily,
       COUNT(*) AS monthly FROM provider_operations
       WHERE provider='resend' AND operation_type='email.send' AND status='succeeded'
       AND updated_at>=strftime('%Y-%m-01T00:00:00Z','now')`,
    )
    .first<{ daily: number; monthly: number }>();
  return { daily: count?.daily ?? 0, monthly: count?.monthly ?? 0 };
}

const usageWindow = z.object({
  used: z.number().int().nonnegative(),
  limit: z.number().int().nonnegative().nullable(),
  resets_at: z.iso.datetime(),
});
export const resendUsageResponse = z.object({
  emails: z.object({ daily: usageWindow, monthly: usageWindow }),
});

export async function resendAccountUsage(env: CommerceEnv) {
  if (env.APP_ENV !== "production") return null;
  const cacheKey = "email:resend-account-usage:v1";
  try {
    const cached = await env.CACHE.get<{ emails: unknown | null }>(cacheKey, "json");
    if (cached) return resendUsageResponse.safeParse(cached).data?.emails ?? null;
  } catch {
    // The local usage ledger is still available when KV is unavailable.
  }
  let emails: z.infer<typeof resendUsageResponse>["emails"] | null = null;
  try {
    const key = await credential(env, "resend");
    if (!key) return null;
    const response = await fetchWithTimeout(
      "https://api.resend.com/usage",
      { headers: { authorization: `Bearer ${key}` } },
      3500,
    );
    if (response.ok)
      emails = resendUsageResponse.safeParse(await response.json()).data?.emails ?? null;
  } catch {
    // A send-only key or an unavailable provider leaves the D1 estimate visible.
  }
  await env.CACHE.put(cacheKey, JSON.stringify({ emails }), { expirationTtl: 300 }).catch(
    () => undefined,
  );
  return emails;
}

const summaryTypes = {
  "customer.confirmation": "Confirmarea comenzii",
  "customer.shipped": "Preluarea de către curier",
  "customer.review": "Invitația la recenzie",
} as const;

export async function customerEmailSummary(db: D1Database) {
  const [sendResult, jobsResult] = await db.batch<Record<string, string | number | null>>([
    db.prepare(`SELECT stage,
      COUNT(DISTINCT CASE WHEN status='succeeded' THEN idempotency_key END) AS accepted,
      COUNT(DISTINCT CASE WHEN email_delivery_status='delivered' THEN idempotency_key END) AS delivered,
      COUNT(DISTINCT CASE WHEN email_delivery_status IN ('bounced','complained') THEN idempotency_key END) AS rejected
      FROM (SELECT CASE
        WHEN idempotency_key GLOB 'order-confirmation/*' THEN 'customer.confirmation'
        WHEN idempotency_key GLOB 'order-shipped/*' THEN 'customer.shipped'
        WHEN idempotency_key GLOB 'order-review/*' THEN 'customer.review' END AS stage,
        idempotency_key,status,email_delivery_status
      FROM provider_operations WHERE provider IN ('resend','cloudflare_email')
        AND operation_type='email.send' AND updated_at>=strftime('%Y-%m-%dT%H:%M:%fZ','now','-30 days'))
      WHERE stage IS NOT NULL GROUP BY stage`),
    db.prepare(`SELECT destination AS stage,
      COUNT(CASE WHEN status IN ('pending','processing') THEN 1 END) AS pending,
      COUNT(CASE WHEN status='dead_letter' THEN 1 END) AS issues,
      COUNT(CASE WHEN status='completed' AND last_error_code IS NOT NULL THEN 1 END) AS skipped,
      MIN(CASE WHEN status='pending' THEN available_at END) AS nextAt
      FROM outbox_events WHERE destination IN ('customer.confirmation','customer.shipped','customer.review')
        AND (status IN ('pending','processing') OR created_at>=strftime('%Y-%m-%dT%H:%M:%fZ','now','-30 days'))
      GROUP BY destination`),
  ]);
  return Object.entries(summaryTypes).map(([stage, label]) => {
    const sends = sendResult.results.find((row) => row.stage === stage);
    const jobs = jobsResult.results.find((row) => row.stage === stage);
    return {
      stage,
      label,
      accepted: Number(sends?.accepted ?? 0),
      delivered: Number(sends?.delivered ?? 0),
      rejected: Number(sends?.rejected ?? 0),
      pending: Number(jobs?.pending ?? 0),
      issues: Number(jobs?.issues ?? 0) + Number(sends?.rejected ?? 0),
      skipped: Number(jobs?.skipped ?? 0),
      nextAt: typeof jobs?.nextAt === "string" ? jobs.nextAt : null,
    };
  });
}
