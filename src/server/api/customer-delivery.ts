import { z } from "zod";
import {
  customerDeliveryPath,
  type SavedLocker,
  type SavedLockerProvider,
} from "@/lib/customer-delivery";
import {
  currentReviewer,
  reviewFailure,
  reviewJson,
  reviewRate,
  sameOrigin,
} from "../review-accounts";
import { boundedJson } from "./bounded-json";
import { fetchWithTimeout, readProviderJson, digestHex } from "../integrations/provider-runtime";
import { listSmartShipEasyboxes } from "../integrations/smartship";
import { safeErrorMetadata } from "../security/logging";

const providerSchema = z.enum(["sameday", "fanbox"]);
const querySchema = z.string().trim().min(2).max(100);
const searchKey = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
const fanPoint = z.object({
  id: z.string().regex(/^[A-Z0-9-]{3,32}$/),
  name: z.string().min(1).max(250),
  address: z.string().min(1).max(500),
  latitude: z.coerce.number().min(40).max(50),
  longitude: z.coerce.number().min(18).max(31),
});
export function normalizeFanPoints(data: unknown): SavedLocker[] {
  const parsed = z
    .object({ data: z.object({ fanbox: z.array(z.unknown()).default([]) }) })
    .parse(data);
  return parsed.data.fanbox.flatMap((raw) => {
    const item = fanPoint.safeParse(raw);
    if (!item.success) return [];
    const { id, name, address, latitude, longitude } = item.data;
    const [county, city] = address.split(",").map((p) => p.trim());
    if (!county || !city) return [];
    const postalCode = address.match(/\b\d{6}\b/)?.[0] ?? null;
    return [
      {
        provider: "fanbox",
        id,
        name,
        address,
        county,
        city,
        postalCode,
        latitude,
        longitude,
        supportsCashOnDelivery: null,
      },
    ];
  });
}
async function directory(
  env: Env,
  provider: SavedLockerProvider,
  query: string,
): Promise<SavedLocker[]> {
  if (provider === "sameday") {
    const tokens = searchKey(query).split(/\s+/).filter(Boolean);
    return (await listSmartShipEasyboxes(env))
      .filter((l) =>
        tokens.every((t) => searchKey([l.city, l.county, l.name, l.address].join(" ")).includes(t)),
      )
      .slice(0, 100)
      .map((l) => ({ ...l, provider: "sameday", id: String(l.id) }));
  }
  // Public directory used by the official FAN Courier map. No credentials or customer information sent.
  const cacheKey = `fanbox:map:v1:${await digestHex("SHA-256", searchKey(query))}`;
  const cached = (await env.CACHE.get(cacheKey, "json")) as SavedLocker[] | null;
  if (Array.isArray(cached)) return cached;
  const url = new URL("https://api.fancourier.ro/reports/map/pickup-points");
  url.searchParams.set("searchBy", query);
  url.searchParams.append("types[]", "2");
  const response = await fetchWithTimeout(
    url,
    { method: "GET", headers: { accept: "application/json" } },
    8000,
  );
  if (!response.ok) throw reviewFailure("Lista FANbox nu poate fi încărcată momentan.", 502);
  const points = normalizeFanPoints(await readProviderJson(response, 4_000_000)).slice(0, 100);
  await env.CACHE.put(cacheKey, JSON.stringify(points), { expirationTtl: 600 });
  return points;
}
export async function getSavedLockers(db: D1Database, accountId: string): Promise<SavedLocker[]> {
  const rows = await db
    .prepare(
      `SELECT provider,locker_id AS id,locker_name AS name,address,city,county,postal_code AS postalCode,latitude,longitude,cod_supported AS cod FROM customer_saved_lockers WHERE review_account_id=?1 ORDER BY provider`,
    )
    .bind(accountId)
    .all<Omit<SavedLocker, "supportsCashOnDelivery"> & { cod: number | null }>();
  return rows.results.map(({ cod, ...locker }) => ({
    ...locker,
    supportsCashOnDelivery: cod === null ? null : cod === 1,
  }));
}
export async function handleCustomerDelivery(request: Request, env: Env): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== customerDeliveryPath) return null;
  try {
    const account = await currentReviewer(request, env);
    if (!account) throw reviewFailure("Autentificare necesară.", 401);
    if (request.method === "GET") {
      if (!url.searchParams.has("q"))
        return reviewJson({ data: await getSavedLockers(env.DB, account.id) });
      await reviewRate(env, [`locker-search:${account.id}`], 60);
      const provider = providerSchema.parse(url.searchParams.get("provider"));
      const q = querySchema.parse(url.searchParams.get("q"));
      return reviewJson({ data: await directory(env, provider, q) });
    }
    sameOrigin(request);
    if (request.method === "PUT") {
      await reviewRate(env, [`locker-write:${account.id}`], 15);
      const value = z
        .object({
          provider: providerSchema,
          id: z.string().regex(/^[A-Za-z0-9-]{1,32}$/),
          query: querySchema,
        })
        .parse(await boundedJson(request, 1024));
      const chosen = (await directory(env, value.provider, value.query)).find(
        (l) => l.id === value.id,
      );
      if (!chosen)
        throw reviewFailure("Punctul nu mai este disponibil. Alege din lista actualizată.", 409);
      await env.DB.prepare(
        `INSERT INTO customer_saved_lockers(review_account_id,provider,locker_id,locker_name,address,city,county,postal_code,latitude,longitude,cod_supported) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)
        ON CONFLICT(review_account_id,provider) DO UPDATE SET locker_id=excluded.locker_id,locker_name=excluded.locker_name,address=excluded.address,city=excluded.city,county=excluded.county,postal_code=excluded.postal_code,latitude=excluded.latitude,longitude=excluded.longitude,cod_supported=excluded.cod_supported,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
      )
        .bind(
          account.id,
          chosen.provider,
          chosen.id,
          chosen.name,
          chosen.address,
          chosen.city,
          chosen.county,
          chosen.postalCode,
          chosen.latitude,
          chosen.longitude,
          chosen.supportsCashOnDelivery === null ? null : Number(chosen.supportsCashOnDelivery),
        )
        .run();
      return reviewJson({ data: chosen });
    }
    if (request.method === "DELETE") {
      const provider = providerSchema.parse(url.searchParams.get("provider"));
      await env.DB.prepare(
        "DELETE FROM customer_saved_lockers WHERE review_account_id=?1 AND provider=?2",
      )
        .bind(account.id, provider)
        .run();
      return reviewJson({ data: { deleted: true } });
    }
    throw reviewFailure("Metodă nepermisă.", 405);
  } catch (error) {
    const status =
      error instanceof z.ZodError
        ? 400
        : error && typeof error === "object" && "statusCode" in error
          ? Number(error.statusCode)
          : error && typeof error === "object" && "status" in error
            ? Number(error.status)
            : 500;
    if (status >= 500) console.error("customer.delivery_failed", safeErrorMetadata(error));
    return reviewJson(
      {
        error: {
          message:
            status >= 500
              ? "Punctele de livrare nu pot fi încărcate momentan."
              : error instanceof z.ZodError
                ? "Verifică datele introduse."
                : (error as Error).message,
        },
      },
      status,
    );
  }
}
