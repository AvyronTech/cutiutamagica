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
export const EXTRA_MAGIC_IDS = [
  "studio-wrap",
  "extra-priority",
  "extra-body",
  "extra-mechanism",
] as const;
export type ExtraMagicId = (typeof EXTRA_MAGIC_IDS)[number];
export type ExtraMagicSelection = { id: ExtraMagicId; units: number[] };
export type ExtraMagicOption = {
  id: ExtraMagicId;
  name: string;
  price: number;
  available: boolean;
  physical: boolean;
  stock: Record<string, number>;
  bodies?: string[];
};
export function extraMagicSelections(value: unknown, quantity: number): ExtraMagicSelection[] {
  if (!Array.isArray(value)) return [];
  return EXTRA_MAGIC_IDS.flatMap((id) => {
    const units = fragranceUnits(
      value.filter((v) => v?.id === id).flatMap((v) => v.units ?? []),
      quantity,
    );
    return units.length ? [{ id, units }] : [];
  });
}
export function extraMagicTotal(
  items: ReadonlyArray<{ extras?: ExtraMagicSelection[] }>,
  options: ExtraMagicOption[],
) {
  return options.reduce((total, option) => {
    const count = items.reduce(
      (sum, item) => sum + (item.extras?.find((e) => e.id === option.id)?.units.length ?? 0),
      0,
    );
    return total + option.price * (option.id === "extra-priority" ? Math.min(1, count) : count);
  }, 0);
}
export function normalizeMagicItems(
  items: ReadonlyArray<{
    productId: string;
    quantity: number;
    fragranceUnits?: number[];
    extras?: ExtraMagicSelection[];
  }>,
) {
  const merged = new Map<
    string,
    {
      productId: string;
      quantity: number;
      fragranceUnits: number[];
      extras?: ExtraMagicSelection[];
    }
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
    const appended = extraMagicSelections(item.extras, item.quantity).map((e) => ({
      ...e,
      units: e.units.map((u) => u + line.quantity),
    }));
    const combined = extraMagicSelections(
      [...(line.extras ?? []), ...appended],
      line.quantity + item.quantity,
    );
    if (combined.length) line.extras = combined;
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

/** Bind recovery benefits to the full selection, including unit-level extras. */
export function recoverySelectionKey(items: Parameters<typeof normalizeMagicItems>[0]) {
  return JSON.stringify(
    normalizeMagicItems(items).map((i) => [
      i.productId,
      i.quantity,
      ...(i.fragranceUnits.length || i.extras?.length
        ? [{ fragranceUnits: i.fragranceUnits, extras: i.extras ?? [] }]
        : []),
    ]),
  );
}
