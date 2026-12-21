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

/** Keep confirmed atelier snapshots byte-for-byte unchanged. The separately invoiced gift fragrance
 * is joined from its service line only for individual production instructions. */
export const workshopCartSelectionsSql = `CASE WHEN oi.studio_configuration_id IS NOT NULL THEN coalesce((SELECT service.personalization_json FROM order_items service WHERE service.order_id=oi.order_id AND service.service_offering_id='studio-fragrance' AND json_extract(service.personalization_json,'$.parentLine')=oi.id AND json_type(service.personalization_json,'$.magicCart')='object' LIMIT 1),oi.personalization_json) ELSE oi.personalization_json END`;
