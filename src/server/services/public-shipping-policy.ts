import type { PublicShippingPolicy } from "@/lib/shipping-seo";

export async function readPublicShippingPolicy(
  db: D1Database,
): Promise<PublicShippingPolicy | null> {
  const row = await db
    .prepare(
      `SELECT currency,free_over_bani,standard_price_bani,locker_price_bani,easybox_enabled,allowed_countries_json,validation_status
     FROM shipping_policy_configs WHERE code='RO_STANDARD'`,
    )
    .first<{
      currency: string;
      free_over_bani: number | null;
      standard_price_bani: number | null;
      locker_price_bani: number | null;
      easybox_enabled: number;
      allowed_countries_json: string;
      validation_status: string;
    }>();
  if (!row || row.validation_status !== "verified" || row.currency !== "RON") return null;
  try {
    const countries: unknown = JSON.parse(row.allowed_countries_json);
    if (!Array.isArray(countries) || !countries.includes("RO")) return null;
  } catch {
    return null;
  }
  const freeOver = row.free_over_bani;
  const lockerPrice = row.locker_price_bani;
  const easybox =
    row.easybox_enabled === 1 &&
    lockerPrice !== null &&
    Number.isSafeInteger(lockerPrice) &&
    lockerPrice >= 0;
  return {
    country: "RO",
    currency: "RON",
    freeOverRon:
      freeOver != null && Number.isSafeInteger(freeOver) && freeOver >= 0 ? freeOver / 100 : null,
    standardEstimateBani:
      row.standard_price_bani != null &&
      Number.isSafeInteger(row.standard_price_bani) &&
      row.standard_price_bani >= 0
        ? row.standard_price_bani
        : null,
    easybox,
    lockerPriceBani: easybox ? lockerPrice : null,
  };
}
