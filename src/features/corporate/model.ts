import { z } from "zod";

export const CORPORATE_PRICE_BANI = 14900;
export const CORPORATE_FREE_SHIPPING_MIN = 10;
export const CORPORATE_DISCOUNT_MIN = 20;
export const CORPORATE_DISCOUNT_PERCENT = 10;
export const CORPORATE_MAX_QUANTITY = 250;
export const corporateModels = ["corporate", "sunshine", "got-winter"] as const;
export const corporateMelodies = ["sunshine", "kitten"] as const;
export const corporateFinishes = ["beige", "black"] as const;
export function corporateQuote(quantity: number) {
  const subtotal = quantity * CORPORATE_PRICE_BANI;
  const discount =
    quantity >= CORPORATE_DISCOUNT_MIN ? (subtotal * CORPORATE_DISCOUNT_PERCENT) / 100 : 0;
  return {
    subtotal,
    discount,
    merchandise: subtotal - discount,
    freeShipping: quantity >= CORPORATE_FREE_SHIPPING_MIN,
  };
}
const text = (max: number) => z.string().trim().max(max);
export const corporateNamesSchema = z
  .object({ name: text(70), lines: z.array(text(75)).max(5) })
  .strict();
export const corporateRequestSchema = z
  .object({
    id: z.string().uuid(),
    model: z.enum(corporateModels),
    finish: z.enum(corporateFinishes),
    melody: z.enum(corporateMelodies),
    quantity: z.number().int().min(1).max(CORPORATE_MAX_QUANTITY),
    frame: z
      .object({
        x: z.number().min(-100).max(100),
        y: z.number().min(-100).max(100),
        scale: z.number().min(0.5).max(2),
      })
      .strict(),
    names: z.record(z.string().regex(/^[1-9]\d{0,2}$/), corporateNamesSchema),
    authorizedArtwork: z.literal(true),
    company: text(160).min(2),
    taxId: text(32),
    contact: text(120).min(2),
    email: text(254).email(),
    phone: text(32).regex(/^\+?[\d ().-]{8,32}$/),
    town: text(100).min(2),
    county: text(100).min(2),
    address: text(240),
    date: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]),
    notes: text(1500),
    lang: z.enum(["ro", "en"]),
  })
  .strict()
  .refine((value) => Object.keys(value.names).every((n) => Number(n) <= value.quantity));
export type CorporateRequest = z.infer<typeof corporateRequestSchema>;
export type CorporateNames = z.infer<typeof corporateNamesSchema>;
export type CorporateStatus = "requested" | "review" | "approved" | "declined" | "ordered";
export type CorporateProject = {
  id: string;
  created_at: string;
  updated_at: string;
  status: CorporateStatus;
  details_json: string;
  logo_key: string | null;
  order_id: string | null;
  shipping_bani: number | null;
};
