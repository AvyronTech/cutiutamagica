import { defaultBundles, unitForRule, type BundleRule } from "./bundle-offers";
import { z } from "zod";
import { MAGIC_CARD_ID, unitCardSchema, type UnitCard } from "./magic-card-order";
/** Configurable same-model pricing, shared by storefront, quotes and order placement. All values are RON bani. */
export const ATELIER_FRAGRANCE_BANI = 1_500;
export function magicBundlePrice(
  baseUnitBani: number,
  quantity: number,
  offerUnitBani?: number | null,
  eligible = true,
  rules: readonly BundleRule[] = defaultBundles,
  slug?: string,
) {
  const base = Math.max(0, Math.round(baseUnitBani));
  let winner: BundleRule | undefined;
  let bundleUnit = base;
  if (eligible)
    for (const rule of rules) {
      if (
        !rule.enabled ||
        (rule.product && rule.product !== slug) ||
        quantity < rule.min ||
        (rule.id === "duo" && quantity !== 2)
      )
        continue;
      const unit = unitForRule(base, rule);
      if (unit < bundleUnit) {
        winner = rule;
        bundleUnit = unit;
      }
    }
  const offer =
    eligible && offerUnitBani != null && Number.isFinite(offerUnitBani) && offerUnitBani >= 0
      ? Math.round(offerUnitBani)
      : base;
  const unitBani = Math.min(base, bundleUnit, offer);
  const bundle = unitBani === bundleUnit ? (winner?.id ?? null) : null;
  return {
    unitBani,
    percent: bundle && winner?.type === "percent" ? winner.value : 0,
    bundleName: bundle ? winner?.name : null,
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
  MAGIC_CARD_ID,
] as const;
export type ExtraMagicId = (typeof EXTRA_MAGIC_IDS)[number];
export type ExtraMagicSelection = { id: ExtraMagicId; units: number[]; designs?: UnitCard[] };
export const extraMagicSelectionSchema = z
  .object({
    id: z.enum(EXTRA_MAGIC_IDS),
    units: z.array(z.number().int().min(0).max(4)).min(1).max(5),
    designs: z.array(unitCardSchema).max(5).optional(),
  })
  .strict()
  .superRefine((entry, context) => {
    const designs = entry.designs ?? [];
    if (
      entry.id === MAGIC_CARD_ID
        ? designs.length !== entry.units.length ||
          new Set(designs.map((d) => d.unit)).size !== designs.length ||
          designs.some((d) => !entry.units.includes(d.unit))
        : designs.length > 0
    )
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Configurația felicitării nu corespunde cutiuței.",
      });
  });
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
  return EXTRA_MAGIC_IDS.flatMap<ExtraMagicSelection>((id) => {
    const units = fragranceUnits(
      value.filter((v) => v?.id === id).flatMap((v) => v.units ?? []),
      quantity,
    );
    if (id === MAGIC_CARD_ID) {
      const designs = units.flatMap((unit) => {
        const raw = value
          .filter((v) => v?.id === id)
          .flatMap((v) => (Array.isArray(v.designs) ? v.designs : []))
          .reverse()
          .find((d) => d?.unit === unit);
        const parsed = unitCardSchema.safeParse(raw);
        return parsed.success ? [parsed.data] : [];
      });
      return designs.length ? [{ id, units: designs.map((d) => d.unit), designs }] : [];
    }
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
      ...(e.designs
        ? { designs: e.designs.map((d) => ({ ...d, unit: d.unit + line.quantity })) }
        : {}),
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
