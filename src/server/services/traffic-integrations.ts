import { z } from "zod";
import { analyticsPeriod } from "@/lib/analytics-report";
import { trafficSettingsSchema, type CredentialProvider } from "@/lib/growth-contracts";
import { checkoutSettingsSchema } from "@/lib/checkout-settings";
import { credential, readSetting, hasGoogleTrafficRefresh } from "./growth-settings";
import {
  ProviderError,
  fetchWithTimeout,
  readProviderJson,
  type CommerceEnv,
} from "@/server/integrations/provider-runtime";
import { verifyStripeMerchantAccount } from "@/server/integrations/stripe";
import { verifyOblioSetup } from "@/server/integrations/oblio";

// Separate Worker secrets from customer sign-in. Never persist an access token
// issued for a sync, and request only the read permission for the chosen report.
async function googleTrafficToken(env: CommerceEnv, source: "ga4" | "gsc") {
  if (!hasGoogleTrafficRefresh(env)) return credential(env, "google");
  const scope =
    "https://www.googleapis.com/auth/" +
    (source === "gsc" ? "webmasters.readonly" : "analytics.readonly");
  const response = await fetchWithTimeout("https://oauth2.googleapis.com/token", {
    method: "POST",
    redirect: "manual",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_TRAFFIC_CLIENT_ID!,
      client_secret: env.GOOGLE_TRAFFIC_CLIENT_SECRET!,
      refresh_token: env.GOOGLE_TRAFFIC_REFRESH_TOKEN!,
      grant_type: "refresh_token",
      scope,
    }),
  });
  if (!response.ok) {
    if (source === "gsc" && [400, 401, 403].includes(response.status))
      await recordConnectionCheck(
        env,
        "google",
        "failed",
        "Accesul de citire nu a putut fi reînnoit.",
      );
    throw new Error("Accesul Google nu a putut fi reînnoit. Verifică autorizarea de citire.");
  }
  const data = z
    .object({ access_token: z.string().min(1), scope: z.string().optional() })
    .parse(await readProviderJson(response));
  if (data.scope && !data.scope.split(" ").includes(scope))
    throw new Error("Permisiunea Google de citire lipsește.");
  return data.access_token;
}
const gscSite = "sc-domain:cutiutamagica.eu";
const gscAccess = z.object({
  siteUrl: z.literal(gscSite),
  permissionLevel: z.enum(["siteOwner", "siteFullUser", "siteRestrictedUser"]),
});
const providerAliases: Partial<Record<CredentialProvider, string>> = {
  stripe_webhook: "stripe",
  revolut: "revolut_business",
};

async function recordConnectionCheck(
  env: CommerceEnv,
  provider: CredentialProvider,
  status: "unverified" | "verified" | "failed",
  errorMessage: string | null = null,
) {
  const checkedAt = new Date().toISOString();
  const providerName = providerAliases[provider] ?? provider;
  const providerStatus =
    status === "verified" ? "active" : status === "failed" ? "degraded" : "ready_for_test";
  const accountStatus =
    status === "verified" ? "active" : status === "failed" ? "degraded" : "setup_required";
  await env.DB.batch([
    ...(provider === "google"
      ? [
          env.DB.prepare(
            `UPDATE account_connections SET status=?1,last_verified_at=CASE WHEN ?1='active' THEN ?2 ELSE last_verified_at END,updated_at=?2
      WHERE owner='cutiuta_magica' AND provider='google_search_console' AND id='account_gsc_cutiuta_magica' AND status!='revoked'`,
          ).bind(accountStatus, checkedAt),
        ]
      : []),
    env.DB.prepare(
      "UPDATE integration_credentials SET checked_at=?2,check_status=?3 WHERE provider=?1",
    ).bind(provider, checkedAt, status),
    env.DB.prepare(
      `UPDATE provider_configurations
       SET status = CASE WHEN status = 'disabled' THEN status ELSE ?2 END,
           last_healthcheck_at = ?3,
           last_error_code = CASE WHEN ?2 = 'degraded' THEN 'CONNECTION_CHECK_FAILED' ELSE NULL END,
           last_error_message = ?4,
           updated_at = ?3
       WHERE provider = ?1`,
    ).bind(providerName, providerStatus, checkedAt, errorMessage),
    env.DB.prepare(
      `UPDATE financial_accounts
       SET status = CASE WHEN status = 'disabled' THEN status ELSE ?2 END,
           last_synced_at = CASE WHEN ?2 = 'active' THEN ?3 ELSE last_synced_at END,
           updated_at = ?3 WHERE provider = ?1`,
    ).bind(providerName, accountStatus, checkedAt),
    env.DB.prepare(
      `UPDATE delivery_provider_accounts
       SET status = CASE WHEN status = 'disabled' THEN status ELSE ?2 END,
           last_healthcheck_at = ?3,
           last_error_message = ?4,
           updated_at = ?3 WHERE provider = ?1`,
    ).bind(providerName, accountStatus, checkedAt, errorMessage),
    env.DB.prepare(
      `UPDATE connector_secret_refs
       SET status = 'configured',
           last_verified_at = CASE WHEN ?2 = 'verified' THEN ?3 ELSE last_verified_at END,
           updated_at = ?3 WHERE provider = ?1`,
    ).bind(providerName, status, checkedAt),
  ]);
}

export async function checkConnection(env: CommerceEnv, provider: CredentialProvider) {
  const key =
    provider === "google" ? await googleTrafficToken(env, "gsc") : await credential(env, provider);
  if (!key) throw new Error("Cheia sau tokenul nu este configurat.");
  if (provider === "trendyol") {
    try {
      const { verifyTrendyolConnection } = await import("./trendyol-sync");
      const result = await verifyTrendyolConnection(env);
      await recordConnectionCheck(env, provider, "verified");
      return result;
    } catch {
      const message =
        "Verificarea API Trendyol RO nu a reușit. Verifică datele contului și permisiunile în portal.";
      await recordConnectionCheck(env, provider, "failed", message);
      return { ok: false, message };
    }
  }
  if (provider === "oblio") {
    const settings = await readSetting(env.DB, "commerce.checkout", checkoutSettingsSchema);
    const [entity, series] = await Promise.all([
      env.DB.prepare("SELECT tax_id FROM legal_entities WHERE id='legal_entity_main'").first<{
        tax_id: string;
      }>(),
      env.DB.prepare(
        "SELECT prefix,next_number FROM invoice_series WHERE document_type='invoice' ORDER BY updated_at DESC LIMIT 1",
      ).first<{ prefix: string; next_number: number }>(),
    ]);
    if (!settings.oblioEmail || !entity?.tax_id || !series?.prefix) {
      await recordConnectionCheck(env, provider, "unverified");
      return {
        ok: false,
        message:
          "Completează e-mailul contului Oblio, CUI-ul și seria de facturi înainte de verificare.",
      };
    }
    try {
      await verifyOblioSetup(env, {
        accountEmail: settings.oblioEmail,
        taxId: entity.tax_id,
        series: series.prefix,
        expectedNextNumber: series.next_number,
      });
      await recordConnectionCheck(env, provider, "verified");
      return {
        ok: true,
        message:
          "Contul Oblio, firma, seria și cota pentru neplătitor de TVA sunt verificate fără emiterea unei facturi.",
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Contul Oblio nu a putut fi verificat.";
      await recordConnectionCheck(env, provider, "failed", message);
      return { ok: false, message };
    }
  }
  if (provider === "stripe_webhook" || provider === "smartship_cod_iban") {
    await recordConnectionCheck(env, provider, "unverified");
    return {
      ok: false,
      message:
        provider === "smartship_cod_iban"
          ? "IBAN-ul este stocat criptat. SmartShip îl validează la prima cotație ramburs; verifică titularul contului înainte de activare."
          : "Secretul webhook Stripe este stocat. Semnătura va fi validată la primul eveniment primit de la Stripe.",
    };
  }
  if (provider === "stripe") {
    try {
      const accountId = await verifyStripeMerchantAccount(env, key);
      await recordConnectionCheck(env, provider, "verified");
      return { ok: true, message: `Contul Stripe Cutiuța Magică (${accountId}) este verificat.` };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Contul Stripe nu a putut fi verificat.";
      await recordConnectionCheck(env, provider, "failed", message);
      return { ok: false, message };
    }
  }
  if (provider === "emag" || provider === "revolut_merchant") {
    let message: string;
    try {
      if (provider === "emag") {
        const { emagCredentials, emagRequest } = await import("@/server/integrations/emag");
        await emagRequest(await emagCredentials(env), "courier_accounts/read", {});
        await recordConnectionCheck(env, provider, "verified");
        return { ok: true, message: "Accesul API eMAG a fost verificat prin lista de curieri." };
      }
      const { verifyRevolutMerchantWebhook } =
        await import("@/server/integrations/revolut-merchant");
      if (await verifyRevolutMerchantWebhook(env)) {
        await recordConnectionCheck(env, provider, "verified");
        return {
          ok: true,
          message:
            "Accesul Revolut Merchant și înregistrarea webhookului sunt verificate. Acceptarea plăților se validează separat.",
        };
      }
      message =
        "Accesul Revolut Merchant funcționează. Lipsește webhookul ORDER_COMPLETED al magazinului.";
    } catch (error) {
      message =
        provider === "emag"
          ? error instanceof ProviderError && error.code === "EMAG_IP_NOT_ALLOWED"
            ? "eMAG a respins IP-ul Workerului. Verifică separat importul prin colector în Conturi și dispozitive."
            : "Verificarea directă din Worker a eșuat. Verifică drepturile API și starea colectorului în Conturi și dispozitive."
          : "Revolut Merchant nu a confirmat accesul. Verifică cheia, permisiunile și mediul.";
    }
    await recordConnectionCheck(env, provider, "failed", message);
    return { ok: false, message };
  }
  const endpoints: Partial<Record<CredentialProvider, string>> = {
    smartship: "https://api.smartship.ro/account/balance",
    revolut: "https://b2b.revolut.com/api/1.0/accounts",
    resend: "https://api.resend.com/domains",
    resend_marketing: "https://api.resend.com/contacts?limit=1",
    google: `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(gscSite)}`,
    google_merchant: "https://merchantapi.googleapis.com/accounts/v1/accounts?pageSize=1",
  };
  const endpoint = endpoints[provider];
  if (!endpoint) {
    await recordConnectionCheck(env, provider, "unverified");
    return {
      ok: false,
      message:
        "Verificarea se face prin prima căutare, import sau cotație reușită. Cheia este salvată, conexiunea încă neverificată.",
    };
  }
  let response: Response;
  try {
    response = await fetchWithTimeout(endpoint, {
      headers: provider === "smartship" ? { "x-api-key": key } : { authorization: `Bearer ${key}` },
      redirect: "manual",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Conexiunea nu a putut fi verificată.";
    await recordConnectionCheck(env, provider, "failed", message);
    throw error;
  }
  const payload = await readProviderJson(response).catch(() => null);
  if (provider === "resend" && [401, 403].includes(response.status)) {
    // A sending-only key cannot list domains. Prove it through a successful
    // branded message instead of granting broad Resend account access.
    const sent = await env.DB.prepare(
      `SELECT 1 AS ok FROM provider_operations
       WHERE provider='resend' AND operation_type='email.send'
         AND entity_type='email_test' AND status='succeeded'
         AND created_at >= COALESCE(
           (SELECT updated_at FROM integration_credentials WHERE provider='resend'),
           '9999-12-31'
         )
       LIMIT 1`,
    ).first<{ ok: number }>();
    await recordConnectionCheck(env, provider, sent ? "verified" : "unverified");
    return {
      ok: Boolean(sent),
      message: sent
        ? "Cheia Resend cu drept de trimitere a fost verificată printr-un mesaj de test."
        : "Cheia are doar drept de trimitere. Trimite un test Resend către administrator, apoi verifică din nou conexiunea.",
    };
  }
  const resendDomain =
    provider === "resend"
      ? z
          .object({
            data: z.array(z.object({ name: z.string(), status: z.string() })).default([]),
          })
          .safeParse(payload)
          .data?.data.find((domain) => domain.name === "cutiutamagica.eu")
      : undefined;
  const ok =
    response.ok &&
    payload != null &&
    (provider !== "google" || gscAccess.safeParse(payload).success) &&
    (provider === "smartship"
      ? z.object({ status: z.literal(200) }).safeParse(payload).success
      : provider === "resend"
        ? resendDomain?.status === "verified"
        : true);
  const failureMessage = ok
    ? null
    : provider === "google" && response.ok
      ? "Accesul la sc-domain:cutiutamagica.eu nu a fost confirmat."
      : `HTTP ${response.status}`;
  await recordConnectionCheck(env, provider, ok ? "verified" : "failed", failureMessage);
  if (provider === "google")
    return {
      ok,
      message: ok
        ? "Acces confirmat pentru sc-domain:cutiutamagica.eu."
        : `Verificarea Search Console a eșuat. ${failureMessage}`,
    };
  return {
    ok,
    message: ok
      ? provider === "resend"
        ? "Resend și domeniul cutiutamagica.eu sunt verificate."
        : "Acces API verificat. Activarea serviciilor se configurează separat."
      : provider === "resend" && response.ok
        ? "Cheia Resend este validă, dar domeniul cutiutamagica.eu nu apare ca verificat. Verifică SPF și DKIM."
        : `Conexiune nereușită (HTTP ${response.status}). Verifică permisiunile și valabilitatea tokenului.`,
  };
}
const gaResponse = z.object({
  rowCount: z.number().int().nonnegative().optional(),
  rows: z
    .array(
      z.object({
        dimensionValues: z.array(z.object({ value: z.string().regex(/^\d{8}$/) })).length(1),
        metricValues: z.array(z.object({ value: z.string().regex(/^\d+$/) })).length(2),
      }),
    )
    .max(100)
    .optional(),
});
const gscResponse = z.object({
  rows: z
    .array(
      z.object({
        keys: z.array(z.iso.date()).length(1),
        clicks: z.number().int().nonnegative(),
        impressions: z.number().int().nonnegative(),
        position: z.number().finite().nonnegative().optional(),
      }),
    )
    .max(100)
    .optional(),
});
export async function syncTraffic(env: CommerceEnv, source: "ga4" | "gsc") {
  const settings = await readSetting(env.DB, "traffic", trafficSettingsSchema);
  const property = source === "ga4" ? settings.gaPropertyId : settings.gscProperty;
  if (!property) throw new Error("Salvează identificatorul proprietății înainte de import.");
  const key = await googleTrafficToken(env, source);
  if (!key)
    throw new Error("Configurează tokenul Google cu acces readonly la proprietățile selectate.");
  const now = new Date();
  // Backfill the largest dashboard range. Yesterday may still be missing
  // from GSC final data. Never invent zeroes to fill those days.
  const startDate = analyticsPeriod(90, now).startDay;
  const endDate = new Date(now.getTime() - 86400000).toISOString().slice(0, 10);
  const url =
    source === "ga4"
      ? `https://analyticsdata.googleapis.com/v1beta/properties/${property}:runReport`
      : `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(property)}/searchAnalytics/query`;
  const body =
    source === "ga4"
      ? {
          dateRanges: [{ startDate, endDate }],
          dimensions: [{ name: "date" }],
          metrics: [{ name: "sessions" }, { name: "screenPageViews" }],
          limit: "100",
          keepEmptyRows: true,
        }
      : { startDate, endDate, dimensions: ["date"], rowLimit: 100, dataState: "final" };
  const response = await fetchWithTimeout(url, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify(body),
    redirect: "manual",
  });
  if (source === "gsc" && property === gscSite && [401, 403].includes(response.status))
    await recordConnectionCheck(env, "google", "failed", `HTTP ${response.status}`);
  if (!response.ok)
    throw new Error(
      `Import Google nereușit (HTTP ${response.status}). Tokenul poate fi expirat sau fără permisiuni.`,
    );
  const data = await readProviderJson(response);
  const metrics: Array<{ day: string; metric: string; value: number }> = [];
  if (source === "ga4") {
    const ga = gaResponse.parse(data);
    if (ga.rowCount !== undefined && ga.rowCount !== (ga.rows?.length ?? 0))
      throw new Error("Raportul GA4 este incomplet.");
    for (const row of ga.rows ?? []) {
      const raw = row.dimensionValues[0]?.value ?? "";
      const day = `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
      ["sessions", "page_views"].forEach((metric, i) =>
        metrics.push({ day, metric, value: Number(row.metricValues[i]?.value) }),
      );
    }
  } else
    for (const row of gscResponse.parse(data).rows ?? []) {
      metrics.push(
        { day: row.keys[0], metric: "clicks", value: row.clicks },
        { day: row.keys[0], metric: "impressions", value: row.impressions },
        ...(row.position === undefined
          ? []
          : [
              { day: row.keys[0], metric: "position_impressions", value: row.impressions },
              {
                day: row.keys[0],
                metric: "weighted_position",
                value: row.position * row.impressions,
              },
            ]),
      );
    }
  if (
    metrics.some(
      (m) =>
        !z.iso.date().safeParse(m.day).success ||
        m.day < startDate ||
        m.day > endDate ||
        !Number.isFinite(m.value) ||
        m.value < 0,
    )
  )
    throw new Error("Răspuns Google invalid.");
  const keys = new Set(metrics.map((m) => m.day + ":" + m.metric));
  if (keys.size !== metrics.length) throw new Error("Raportul conține zile duplicate.");
  const stamp = now.toISOString();
  // A single atomic upsert avoids per-metric D1 calls and retains history
  // if the provider returns empty or partial data. A measured zero is valid.
  if (metrics.length) {
    await env.DB.prepare(
      `INSERT INTO traffic_daily_metrics(source,property_id,day,metric,value,imported_at)
       SELECT ?1,?2,json_extract(j.value,'$.day'),json_extract(j.value,'$.metric'),json_extract(j.value,'$.value'),?3
       FROM json_each(?4) j WHERE 1
       ON CONFLICT(source,property_id,day,metric) DO UPDATE SET value=excluded.value,imported_at=excluded.imported_at
       WHERE excluded.imported_at>=traffic_daily_metrics.imported_at`,
    )
      .bind(source, property, stamp, JSON.stringify(metrics))
      .run();
  }
  if (source === "gsc" && property === gscSite)
    await recordConnectionCheck(env, "google", "verified");
  const dates = [...new Set(metrics.map((m) => m.day))].sort();
  return {
    count: metrics.length,
    days: dates.length,
    firstDay: dates[0] ?? null,
    lastDay: dates.at(-1) ?? null,
    updatedAt: metrics.length ? stamp : null,
  };
}
