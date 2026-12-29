import { z } from "zod";
import { MAX_ITEM_QUANTITY } from "./pricing";

// Integer values are percentage points or bani per eligible unit.
export const bundleRule = z
  .object({
    id: z.union([z.literal("duo"), z.literal("trio"), z.string().uuid()]),
    name: z.string().trim().min(2).max(56),
    min: z.number().int().min(1).max(MAX_ITEM_QUANTITY),
    type: z.enum(["percent", "fixed", "unit"]),
    value: z.number().int().positive().max(10000000),
    enabled: z.boolean(),
    product: z.string().trim().min(1).max(100).nullable(),
    start: z.string().date().nullable(),
    end: z.string().date().nullable(),
  })
  .strict()
  .superRefine((r, c) => {
    const issue = (message: string) => c.addIssue({ code: "custom", message });
    if (r.type === "percent" && r.value >= 100) issue("Reducerea trebuie să fie între 1 și 99%.");
    if (r.start && r.end && r.start > r.end) issue("Perioada este inversată.");
    if ((r.id === "duo" && r.min !== 2) || (r.id === "trio" && r.min !== 3))
      issue("Pragul pachetului este fix.");
  });
export type BundleRule = z.infer<typeof bundleRule>;
export const defaultBundles: BundleRule[] = [
  {
    id: "duo",
    name: "Magic Duo",
    min: 2,
    type: "percent",
    value: 10,
    enabled: true,
    product: null,
    start: null,
    end: null,
  },
  {
    id: "trio",
    name: "Magic Trio",
    min: 3,
    type: "percent",
    value: 15,
    enabled: true,
    product: null,
    start: null,
    end: null,
  },
];
export const bundleRules = z
  .array(bundleRule)
  .max(100)
  .refine(
    (rows) =>
      new Set(rows.map((r) => r.id)).size === rows.length &&
      ["duo", "trio"].every((id) => rows.some((r) => r.id === id)),
    "Pachete lipsă sau duplicate.",
  );
export const bundleEdit = z.object({ version: z.number().int().min(0), rule: bundleRule }).strict();
export const bucharestDay = (now = new Date()) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bucharest" }).format(now);
export function bundleState(r: BundleRule, today: string) {
  return !r.enabled
    ? "În pauză"
    : r.end && r.end < today
      ? "Expirată"
      : r.start && r.start > today
        ? "Programată"
        : "Activă";
}
export function unitForRule(base: number, r: BundleRule) {
  const candidate =
    r.type === "percent"
      ? Math.round((base * (100 - r.value)) / 100)
      : r.type === "unit"
        ? r.value
        : base - r.value;
  return candidate > 0 ? Math.min(candidate, base) : base;
}
