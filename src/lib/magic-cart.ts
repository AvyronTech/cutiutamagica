/** Permanent same-model pricing, shared by storefront, quotes and order placement. All values are RON bani. */
export const ATELIER_FRAGRANCE_BANI = 1_500;
export function magicBundlePrice(
  baseUnitBani: number,
  quantity: number,
  offerUnitBani?: number | null,
  eligible = true,
) {
  const base = Math.max(0, Math.round(baseUnitBani));
  const percent = eligible && quantity >= 3 ? 15 : eligible && quantity === 2 ? 10 : 0;
  const bundleUnit = Math.round((base * (100 - percent)) / 100);
  const offer =
    eligible && offerUnitBani != null && Number.isFinite(offerUnitBani) && offerUnitBani >= 0
      ? Math.round(offerUnitBani)
      : base;
  const unitBani = Math.min(base, bundleUnit, offer);
  const bundle =
    percent && unitBani === bundleUnit && bundleUnit < base
      ? percent === 10
        ? "duo"
        : "trio"
      : null;
  return {
    unitBani,
    percent: bundle ? percent : 0,
    bundle,
    discountBani: (base - unitBani) * quantity,
    bundleDiscountBani: bundle ? (base - unitBani) * quantity : 0,
    legacyDiscountBani: !bundle ? (base - unitBani) * quantity : 0,
  };
}
export function fragranceUnits(value: unknown, quantity: number): number[] {
  return Array.isArray(value)
    ? [
        ...new Set(
          value.filter(
            (unit): unit is number => Number.isInteger(unit) && unit >= 0 && unit < quantity,
          ),
        ),
      ].sort((a, b) => a - b)
    : [];
}
export function normalizeMagicItems(
  items: ReadonlyArray<{ productId: string; quantity: number; fragranceUnits?: number[] }>,
) {
  const merged = new Map<
    string,
    { productId: string; quantity: number; fragranceUnits: number[] }
  >();
  for (const item of items) {
    const line = merged.get(item.productId) ?? {
      productId: item.productId,
      quantity: 0,
      fragranceUnits: [],
    };
    line.fragranceUnits.push(
      ...fragranceUnits(item.fragranceUnits, item.quantity).map((unit) => line.quantity + unit),
    );
    line.quantity += item.quantity;
    merged.set(item.productId, line);
  }
  return [...merged.values()].sort((a, b) => a.productId.localeCompare(b.productId));
}

/** Deterministic integer allocation; the last line absorbs rounding, never services. */
export function allocateMerchandiseDiscount(totals: number[], discount: number) {
  const sum = totals.reduce((a, b) => a + b, 0);
  let remaining = Math.min(sum, Math.max(0, Math.round(discount))),
    remainingBase = sum;
  return totals.map((total) => {
    const applied = remainingBase
      ? Math.min(total, Math.round((remaining * total) / remainingBase))
      : 0;
    remaining -= applied;
    remainingBase -= total;
    return applied;
  });
}
