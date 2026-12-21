import { z } from "zod";
import { giftCardTemplates } from "./gift-cards";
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
    language: z.enum(["ro", "en"]).optional(),
    cards: z
      .array(
        z
          .object({
            templateId: z.custom<(typeof giftCardTemplates)[number]["id"]>((value) =>
              giftCardTemplates.some((template) => template.id === value),
            ),
            message: text(300),
            language: z.enum(["ro", "en"]).optional(),
          })
          .strict(),
      )
      .max(40)
      .optional(),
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
