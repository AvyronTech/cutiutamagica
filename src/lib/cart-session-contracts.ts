import { giftDraftSchema } from "./gift-mode";
import { extraMagicSelectionSchema, EXTRA_MAGIC_IDS } from "./magic-cart";
import { z } from "zod";
export const cartDraftCustomerSchema = z
  .object({
    name: z.string().max(120),
    email: z.string().max(254),
    phone: z.string().max(30),
    address: z.string().max(300),
    city: z.string().max(120),
    county: z.string().max(120),
    postalCode: z.string().max(20),
    sector: z.number().int().min(0).max(6),
    notes: z.string().max(1000),
  })
  .partial()
  .strict();
const lockerSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().max(300),
  address: z.string().max(500),
  city: z.string().max(120),
  county: z.string().max(120),
  postalCode: z.string().max(20).nullable().optional(),
  latitude: z.number(),
  longitude: z.number(),
  supportsCashOnDelivery: z.boolean().nullable(),
});
export const checkoutDraftSchema = z
  .object({
    customer: cartDraftCustomerSchema.optional(),
    gift: giftDraftSchema.optional(),
    recoveryConsent: z.boolean().optional(),
    language: z.enum(["ro", "en"]).optional(),
    paymentMethod: z.enum(["card", "cash_on_delivery", "bank_transfer"]).optional(),
    paymentProvider: z.enum(["stripe", "netopia", "revolut_pay"]).optional(),
    shippingOption: z.enum(["home_delivery", "easybox"]).optional(),
    shippingCourier: z.string().max(120).optional(),
    easyboxLocker: lockerSchema.nullable().optional(),
    promotionCode: z.string().max(40).optional(),
  })
  .strict();
export type CheckoutDraft = z.infer<typeof checkoutDraftSchema>;
export const sessionCartItemSchema = z
  .object({
    productId: z.string().min(1).max(120),
    quantity: z.number().int().min(1).max(5),
    extras: z.array(extraMagicSelectionSchema).max(EXTRA_MAGIC_IDS.length).optional(),
    fragranceUnits: z.array(z.number().int().min(0).max(4)).max(5).optional(),
  })
  .strict();
const counter = z.number().int().min(0).max(86400);
export const cartVisitSchema = z
  .object({
    views: counter.min(1),
    productViews: counter,
    adds: counter,
    plays: counter,
    seconds: counter,
  })
  .strict()
  .refine((v) => v.productViews <= v.views);
export type CartVisit = z.infer<typeof cartVisitSchema>;
export const cartSessionPatchSchema = z
  .object({
    clientId: z.string().uuid(),
    visit: cartVisitSchema.nullable().optional(),
    sequence: z.number().int().min(1).max(1_000_000_000),
    cart: z.array(sessionCartItemSchema).max(40).optional(),
    checkout: checkoutDraftSchema.optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.cart === undefined && data.checkout === undefined)
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Progres lipsă" });
    if (
      data.cart &&
      (data.cart.reduce((n, i) => n + i.quantity, 0) > 40 ||
        new Set(data.cart.map((i) => i.productId)).size !== data.cart.length ||
        data.cart.some(
          (i) =>
            (i.extras ?? []).some(
              (e) =>
                e.units.some((u) => u >= i.quantity) || new Set(e.units).size !== e.units.length,
            ) ||
            new Set((i.extras ?? []).map((e) => e.id)).size !== (i.extras?.length ?? 0) ||
            (i.fragranceUnits ?? []).some((u) => u >= i.quantity) ||
            new Set(i.fragranceUnits).size !== (i.fragranceUnits?.length ?? 0),
        ))
    )
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Coș invalid", path: ["cart"] });
  });
export type SessionCartItem = z.infer<typeof sessionCartItemSchema>;
export type CartSessionSnapshot = {
  checkout: CheckoutDraft | null;
  cart: SessionCartItem[];
  revision: number;
  accountId: string | null;
  expiresAt: string | null;
};
