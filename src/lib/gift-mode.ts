import { z } from "zod";
const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine(
      (v) =>
        Array.from(v).every((c) => c.charCodeAt(0) >= 32 || [9, 10, 13].includes(c.charCodeAt(0))),
      "Text invalid",
    );
export const giftDraftSchema = z
  .object({
    enabled: z.boolean(),
    directDelivery: z.boolean(),
    dedication: text(800),
    recipient: z
      .object({
        name: text(120),
        phone: text(30),
        address: text(300),
        city: text(120),
        county: text(120),
        postalCode: text(20),
        sector: z.number().int().min(0).max(6),
      })
      .strict(),
  })
  .strict();
export type GiftDraft = z.infer<typeof giftDraftSchema>;
export const emptyGift = (): GiftDraft => ({
  enabled: false,
  directDelivery: false,
  dedication: "",
  recipient: { name: "", phone: "", address: "", city: "", county: "", postalCode: "", sector: 0 },
});
/** Billing/buyer details never change when the shipping destination changes. */
export function giftShippingCustomer<
  T extends GiftDraft["recipient"] & { email: string; notes: string },
>(customer: T, gift?: GiftDraft) {
  return gift?.enabled && gift.directDelivery ? { ...customer, ...gift.recipient } : customer;
}
