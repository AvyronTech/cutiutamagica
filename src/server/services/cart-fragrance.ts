import { ATELIER_FRAGRANCE_BANI } from "@/lib/magic-cart";
export async function readCartFragrance(db: D1Database) {
  const row = await db
    .prepare(
      `SELECT s.id,s.name,b.code,b.unit_amount_bani price,s.tax_rate_bps tax,s.status,json_extract(s.metadata_json,'$.instruction') instruction,b.status price_status,json_extract(s.metadata_json,'$.safetyVerified') safety_verified FROM service_offerings s JOIN billing_prices b ON b.id=s.id||'-ron' AND b.service_offering_id=s.id WHERE s.id='studio-fragrance'`,
    )
    .first<{
      id: string;
      name: string;
      code: string;
      price: number;
      tax: number;
      status: string;
      instruction: string | null;
      price_status: string;
      safety_verified: number;
    }>();
  return row
    ? {
        ...row,
        available:
          row.status === "active" &&
          row.price_status === "active" &&
          row.safety_verified === 1 &&
          row.price === ATELIER_FRAGRANCE_BANI,
      }
    : null;
}

/** Attach only the selected physical unit's immutable cart service to its existing production snapshot. */
export function withCartFragrance<
  T extends { snapshot: string; unit: number; cartSelections?: string },
>(unit: T): T {
  if (!unit.cartSelections) return unit;
  const selection = JSON.parse(unit.cartSelections).magicCart;
  const extras = [
    ...(selection?.fragrance &&
    Array.isArray(selection.fragranceUnits) &&
    selection.fragranceUnits.includes(unit.unit - 1)
      ? [selection.fragrance]
      : []),
    ...(Array.isArray(selection?.extraMagic)
      ? selection.extraMagic.filter((e: { units?: number[] }) => e.units?.includes(unit.unit - 1))
      : []),
  ];
  if (!extras.length) return unit;
  const snap = JSON.parse(unit.snapshot);
  return {
    ...unit,
    snapshot: JSON.stringify({ ...snap, extras: [...(snap.extras ?? []), ...extras] }),
  };
}
