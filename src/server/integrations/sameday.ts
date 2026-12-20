import { SAMEDAY_TRACKING_URL } from "@/lib/sameday-eawb";
import type { SmartShipTracking } from "./smartship";
import {
  fetchWithTimeout,
  ProviderError,
  readProviderJson,
  type CommerceEnv,
} from "./provider-runtime";

const api = "https://api.sameday.ro";
export const samedayAwbPattern = /^[A-Z0-9][A-Z0-9-]{4,39}$/;
export const SAMEDAY_PAGE_SIZE = 100;
export const SAMEDAY_WINDOW_SECONDS = 7200;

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
    /* Missing or invalid secret leaves this connector inactive. */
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
const invalid = () =>
  new ProviderError(
    "Răspuns SAMEDAY incomplet sau necorespunzător AWB-ului.",
    "SAMEDAY_INVALID_RESPONSE",
  );

// Only the documented status-sync fields needed for reconciliation are retained.
// This endpoint supplies neither declared COD nor confirmation of COD collection.
export interface SamedayStatusEvent {
  parcelAwbNumber: string;
  statusId: number;
  statusLabel: string;
  statusState: string;
  statusDate: string;
  transitLocation: string;
  inReturn: boolean;
}
export function parseSamedayStatusPage(payload: unknown, page: number): SamedayStatusEvent[] {
  const root = object(payload);
  if (
    root?.currentPage !== page ||
    root.perPage !== SAMEDAY_PAGE_SIZE ||
    !Array.isArray(root.data) ||
    root.data.length > SAMEDAY_PAGE_SIZE
  )
    throw invalid();
  return root.data.map((value) => {
    const row = object(value);
    const statusDate = timestamp(row?.statusDate);
    if (
      !row ||
      !samedayAwbPattern.test(string(row.parcelAwbNumber)) ||
      !Number.isSafeInteger(row.statusId) ||
      !string(row.statusLabel) ||
      !statusDate ||
      typeof row.inReturn !== "boolean"
    )
      throw invalid();
    return {
      parcelAwbNumber: string(row.parcelAwbNumber),
      statusId: row.statusId as number,
      statusLabel: string(row.statusLabel).slice(0, 300),
      statusState: string(row.statusState).slice(0, 300),
      statusDate,
      transitLocation: string(row.transitLocation).slice(0, 150),
      inReturn: row.inReturn,
    };
  });
}
export async function authenticateSameday(env: CommerceEnv): Promise<string> {
  const credentials = samedayCredentials(env);
  if (!credentials)
    throw new ProviderError(
      "Accesul API SAMEDAY nu este configurat. Verifică expedierea în eAWB.",
      "SAMEDAY_NOT_CONFIGURED",
      409,
    );
  const response = await fetchWithTimeout(
    `${api}/api/authenticate`,
    {
      method: "POST",
      redirect: "manual",
      headers: {
        "X-AUTH-USERNAME": credentials.username,
        "X-AUTH-PASSWORD": credentials.password,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "remember_me=1",
    },
    8_000,
  );
  if (!response.ok)
    throw new ProviderError(
      "Autentificarea API SAMEDAY a eșuat.",
      "SAMEDAY_AUTH_FAILED",
      502,
      response.status >= 500,
    );
  const token = string(object(await readProviderJson(response, 16_384))?.token);
  if (!token || token.length > 8192)
    throw new ProviderError("Token SAMEDAY invalid.", "SAMEDAY_AUTH_FAILED");
  return token;
}
export async function getSamedayStatusPage(
  token: string,
  start: number,
  end: number,
  page: number,
) {
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start < 0 ||
    end <= start ||
    end - start > SAMEDAY_WINDOW_SECONDS ||
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 10000
  )
    throw invalid();
  const url = new URL(`${api}/api/client/status-sync`);
  url.search = new URLSearchParams({
    startTimestamp: String(start),
    endTimestamp: String(end),
    page: String(page),
    countPerPage: String(SAMEDAY_PAGE_SIZE),
  }).toString();
  const response = await fetchWithTimeout(
    url,
    { headers: { "X-AUTH-TOKEN": token, Accept: "application/json" }, redirect: "manual" },
    8_000,
  );
  if (!response.ok)
    throw new ProviderError(
      "Evenimentele nu au putut fi verificate prin API SAMEDAY.",
      "SAMEDAY_TRACKING_FAILED",
      502,
      response.status >= 500 || response.status === 429,
    );
  const events = parseSamedayStatusPage(await readProviderJson(response, 512_000), page);
  // Refuse an inconsistent response instead of advancing the durable cursor.
  if (
    events.some(
      (event) =>
        Date.parse(event.statusDate) / 1000 < start || Date.parse(event.statusDate) / 1000 > end,
    )
  )
    throw invalid();
  return events;
}

export interface SamedayTracking extends SmartShipTracking {
  expectedCodBani: number | null;
  deliveredAt: string | null;
  pickupAt: string | null;
}
const pickup =
  /^(coletul a fost ridicat de catre curier din punctul de predare|coletul a fost ridicat ambalat de catre curier|coletul a fost ridicat|colet preluat|preluat de curier|coletul a ajuns in depozitul central|coletul este in drum spre depozitul central|coletul este in drum spre depozitul local|coletul a fost incarcat in punctul de livrare|coletul este in depozitul local|coletul a ajuns in agentia locala si urmeaza sa fie pregatit de livrare|coletul se afla in depozitul central si urmeaza sa fie procesat|coletul se afla in depozitul local si urmeaza a fi procesat in curand|curierul urmeaza sa efectueze livrarea in curand|in tranzit|in livrare)$/;
const label =
  /^(awb emis|document de transport emis|comanda curier primita|expedierea a fost inregistrata|coletul tau va intra curand in posesia noastra|am inregistrat plata pentru serviciul de livrare|ai depus coletul in punctul de predare)$/;
const delivery = /^(coletul a fost livrat cu succes|colet livrat)$/;
const returned =
  /^(ti-am returnat coletul cu succes|coletul a fost returnat in tara din care a fost ridicat|retur livrat|colet returnat)$/;
const refused =
  /^(coletul a fost refuzat la livrare|refuzat la livrare|refuz primire|destinatarul a refuzat coletul)$/;
const uncollected =
  /^(termenul de pastrare a coletului in punctul de ridicare a expirat|colet neridicat din easybox|expirat termen de ridicare)$/;
const matches = (event: SamedayStatusEvent, regex: RegExp) =>
  regex.test(normalized(event.statusLabel));

export function samedayParcelIndex(awb: string, parcel: string): number | null {
  if (!samedayAwbPattern.test(awb) || !parcel.startsWith(awb)) return null;
  const suffix = parcel.slice(awb.length);
  return /^\d{3}$/.test(suffix) && Number(suffix) > 0 ? Number(suffix) : null;
}
export function parseSamedaySyncTracking(
  events: SamedayStatusEvent[],
  awb: string,
  parcelCount = 1,
): SamedayTracking {
  if (
    !samedayAwbPattern.test(awb) ||
    !Number.isSafeInteger(parcelCount) ||
    parcelCount < 1 ||
    parcelCount > 999
  )
    throw invalid();
  const history = events
    .filter((event) => {
      const index = samedayParcelIndex(awb, event.parcelAwbNumber);
      return index !== null && index <= parcelCount;
    })
    .sort((a, b) => a.statusDate.localeCompare(b.statusDate) || a.statusId - b.statusId);
  if (!history.length)
    throw new ProviderError(
      "Nu există încă evenimente API pentru acest AWB în intervalele sincronizate.",
      "SAMEDAY_NO_EVENTS",
      409,
    );
  const latest = Array.from({ length: parcelCount }, (_, i) =>
    history.filter((e) => samedayParcelIndex(awb, e.parcelAwbNumber) === i + 1).at(-1),
  );
  const current = history.at(-1)!;
  const delivered = (event: SamedayStatusEvent | undefined) =>
    !!event && !event.inReturn && event.statusId === 9 && matches(event, delivery);
  const deliveredAt = latest.every(delivered)
    ? latest
        .map((e) => e!.statusDate)
        .sort()
        .at(-1)!
    : null;
  // Easyway status 145 is sender deposit in the first-mile locker (verified
  // against the account's eAWB history). Its generic API label incorrectly says
  // courier collection; wait for an actual subsequent network scan instead.
  const carrierPickup = (event: SamedayStatusEvent) =>
    !event.inReturn && event.statusId !== 145 && matches(event, pickup);
  const pickupAt = history.find(carrierPickup)?.statusDate ?? null;
  const failureReason = history
    .slice()
    .reverse()
    .find((e) => matches(e, refused) || matches(e, uncollected));
  const activeFailure = failureReason && !deliveredAt;
  let status: SamedayTracking["status"];
  if (
    latest.every(
      (e) =>
        !!e && (matches(e, returned) || (e.inReturn && e.statusId === 9 && matches(e, delivery))),
    )
  )
    status = "returned";
  else if (activeFailure) status = "exception";
  else if (deliveredAt) status = "delivered";
  else if (carrierPickup(current) || delivered(current)) status = "in_transit";
  else if (current.statusId === 145 || matches(current, label)) status = "label_created";
  else
    throw new ProviderError(
      "Status SAMEDAY nerecunoscut; necesită verificare în eAWB.",
      "SAMEDAY_UNKNOWN_STATUS",
      409,
    );
  return {
    awb,
    status,
    expectedCodBani: null,
    deliveredAt,
    pickupAt,
    refused: !!activeFailure && matches(failureReason, refused),
    failureReason: activeFailure
      ? matches(failureReason, refused)
        ? "refused"
        : "uncollected"
      : null,
    statusDescription: current.statusLabel,
    carrier: "SAMEDAY Easybox",
    trackingUrl: SAMEDAY_TRACKING_URL,
    events: history.map((event) => ({
      date: event.statusDate,
      eventId: `${event.parcelAwbNumber}:${event.statusId}`,
      description: event.statusLabel,
      locality: event.transitLocation,
    })),
  };
}
