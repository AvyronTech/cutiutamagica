import { SAMEDAY_TRACKING_URL } from "@/lib/sameday-eawb";
import type { SmartShipTracking } from "./smartship";
import {
  fetchWithTimeout,
  ProviderError,
  readProviderJson,
  type CommerceEnv,
} from "./provider-runtime";

const api = "https://api.sameday.ro";
const awbPattern = /^[A-Z0-9][A-Z0-9-]{4,39}$/;

export function samedayCredentials(
  env: CommerceEnv,
): { username: string; password: string } | null {
  try {
    const value = JSON.parse(env.SAMEDAY_API_CREDENTIALS ?? "null");
    if (
      typeof value?.username === "string" &&
      value.username.trim() &&
      typeof value.password === "string" &&
      value.password
    )
      return value;
  } catch {
    /* Invalid or missing secret: the connector stays inactive. */
  }
  return null;
}

const object = (value: unknown) =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
const string = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const normalized = (value: unknown) =>
  string(value)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[.!]$/, "");
const timestamp = (value: unknown) => {
  const date = Date.parse(string(value));
  return Number.isFinite(date) ? new Date(date).toISOString() : null;
};

export interface SamedayTracking extends SmartShipTracking {
  expectedCodBani: number;
  deliveredAt: string | null;
  pickupAt: string | null;
}

// SAMEDAY documents shipment summary booleans and status history, but the
// cashOnDelivery field represents the requested amount, not money received.
export function parseSamedayTracking(payload: unknown, awb: string): SamedayTracking {
  const root = object(payload);
  const summary = object(root?.expeditionSummary);
  const current = object(root?.expeditionStatus);
  const invalid = () =>
    new ProviderError(
      "Răspuns SAMEDAY incomplet sau necorespunzător AWB-ului.",
      "SAMEDAY_INVALID_RESPONSE",
    );
  if (
    !summary ||
    !current ||
    summary.awbNumber !== awb ||
    typeof summary.delivered !== "boolean" ||
    typeof summary.canceled !== "boolean" ||
    typeof summary.cashOnDelivery !== "number" ||
    !Number.isFinite(summary.cashOnDelivery) ||
    summary.cashOnDelivery < 0 ||
    !Array.isArray(root?.expeditionHistory) ||
    root.expeditionHistory.length > 200
  )
    throw invalid();
  const descriptions = (event: Record<string, unknown>) =>
    [event.status, event.statusLabel, event.statusState].map(normalized);
  const matches = (event: Record<string, unknown>, regex: RegExp) =>
    descriptions(event).some((value) => regex.test(value));
  const refused =
    /^(coletul a fost refuzat la livrare|refuzat la livrare|refuz primire|destinatarul a refuzat coletul)$/;
  const uncollected =
    /^(termenul de pastrare a coletului in punctul de ridicare a expirat|colet neridicat din easybox|expirat termen de ridicare)$/;
  const returned =
    /^(ti-am returnat coletul cu succes|coletul a fost returnat in tara din care a fost ridicat|retur livrat|colet returnat)$/;
  const pickup =
    /^(coletul a fost ridicat de catre curier din punctul de predare|coletul a fost ridicat ambalat de catre curier|coletul a fost ridicat|colet preluat|preluat de curier|coletul a ajuns in depozitul central|coletul este in drum spre depozitul central|coletul este in drum spre depozitul local|coletul a fost incarcat in punctul de livrare|coletul este in depozitul local|coletul a ajuns in agentia locala si urmeaza sa fie pregatit de livrare|in tranzit|in livrare)$/;
  const label =
    /^(awb emis|document de transport emis|comanda curier primita|expedierea a fost inregistrata|coletul tau va intra curand in posesia noastra|am inregistrat plata pentru serviciul de livrare)$/;
  const history = [...root.expeditionHistory, current]
    .map(object)
    .filter((event): event is Record<string, unknown> => !!event);
  const deliveredAt = timestamp(summary.deliveredAt);
  const pickupAt =
    history
      .filter((event) => matches(event, pickup))
      .map((event) => timestamp(event.statusDate))
      .filter((date): date is string => !!date)
      .sort()[0] ?? null;
  const failureReason = matches(current, refused)
    ? "refused"
    : matches(current, uncollected)
      ? "uncollected"
      : null;
  let status: SamedayTracking["status"];
  if (matches(current, returned)) status = "returned";
  else if (failureReason) status = "exception";
  else if (summary.canceled) status = "cancelled";
  else if (summary.delivered && deliveredAt) status = "delivered";
  else if (summary.delivered) throw invalid();
  else if (matches(current, pickup)) status = "in_transit";
  else if (matches(current, label)) status = "label_created";
  else
    throw new ProviderError(
      "Status SAMEDAY nerecunoscut; necesită verificare în eAWB.",
      "SAMEDAY_UNKNOWN_STATUS",
    );
  const events = history.flatMap((event) => {
    const date = timestamp(event.statusDate);
    const description = string(event.statusLabel) || string(event.status);
    if (!date || !description || !Number.isInteger(event.statusId)) return [];
    return [
      {
        date,
        eventId: String(event.statusId),
        description: description.slice(0, 300),
        locality: string(event.transitLocation || event.county).slice(0, 150),
      },
    ];
  });
  if (!timestamp(current.statusDate)) throw invalid();
  return {
    awb,
    status,
    expectedCodBani: Math.round(summary.cashOnDelivery * 100),
    deliveredAt,
    pickupAt,
    refused: failureReason === "refused",
    failureReason,
    statusDescription: string(current.statusLabel),
    carrier: "SAMEDAY Easybox",
    trackingUrl: SAMEDAY_TRACKING_URL,
    events,
  };
}

export async function getSamedayTracking(env: CommerceEnv, awb: string): Promise<SamedayTracking> {
  if (!awbPattern.test(awb))
    throw new ProviderError("AWB SAMEDAY invalid.", "SAMEDAY_INVALID_AWB", 400);
  const credentials = samedayCredentials(env);
  if (!credentials)
    throw new ProviderError(
      "Accesul API SAMEDAY nu este configurat. Verifică expedierea în eAWB.",
      "SAMEDAY_NOT_CONFIGURED",
      409,
    );
  const auth = await fetchWithTimeout(
    `${api}/api/authenticate`,
    {
      method: "POST",
      redirect: "error",
      headers: {
        "X-AUTH-USERNAME": credentials.username,
        "X-AUTH-PASSWORD": credentials.password,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "remember_me=1",
    },
    8_000,
  );
  if (!auth.ok)
    throw new ProviderError(
      "Autentificarea API SAMEDAY a eșuat.",
      "SAMEDAY_AUTH_FAILED",
      502,
      auth.status >= 500,
    );
  const token = string(object(await readProviderJson(auth, 16_384))?.token);
  if (!token || token.length > 8192)
    throw new ProviderError("Token SAMEDAY invalid.", "SAMEDAY_AUTH_FAILED");
  const response = await fetchWithTimeout(
    `${api}/api/client/awb/${encodeURIComponent(awb)}/status`,
    { headers: { "X-AUTH-TOKEN": token, Accept: "application/json" }, redirect: "error" },
    8_000,
  );
  if (!response.ok)
    throw new ProviderError(
      "AWB-ul nu a putut fi verificat prin API SAMEDAY.",
      "SAMEDAY_TRACKING_FAILED",
      502,
      response.status >= 500 || response.status === 429,
    );
  return parseSamedayTracking(await readProviderJson(response, 256_000), awb);
}
