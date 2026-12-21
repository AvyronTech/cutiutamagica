import { giftCountries } from "./gift-cards";
import { giftDraftSchema, giftShippingCustomer } from "./gift-mode";
import { EXTRA_MAGIC_IDS } from "./magic-cart";
import { paymentProviders } from "./checkout-settings";
import { z } from "zod";
import { MAX_CART_QUANTITY, MAX_ITEM_QUANTITY } from "@/lib/pricing";
import { PAYMENT_METHODS, SHIPPING_OPTIONS } from "@/lib/commerce-operations-contracts";
import { deliverySector, isBucharest, sectorFromPostalCode } from "@/lib/bucharest-sector";

export const websiteOrderInputSchema = z
  .object({
    idempotencyKey: z.string().uuid(),
    purchaseSource: z.enum(["workshop_direct", "gift_direct"]).optional(),
    billingCountry: z
      .string()
      .refine((value) => giftCountries.includes(value))
      .optional(),
    website: z.string().max(0).optional().default(""),
    customer: z.object({
      name: z.string().trim().min(2).max(120),
      email: z.string().trim().email().max(254),
      phone: z.string().trim().min(8).max(30),
      address: z.string().trim().min(5).max(300),
      city: z.string().trim().min(2).max(120),
      county: z.string().trim().max(120).optional().default(""),
      postalCode: z.string().trim().max(20).optional().default(""),
      sector: z.number().int().min(0).max(6).optional().default(0),
      notes: z.string().trim().max(1_000),
    }),
    gift: giftDraftSchema.optional(),
    paymentMethod: z.enum(PAYMENT_METHODS),
    shippingOption: z.enum(SHIPPING_OPTIONS),
    paymentProvider: z.enum(paymentProviders).optional(),
    shippingQuoteId: z.string().uuid().optional(),
    easyboxLockerId: z.number().int().positive().max(2_147_483_647).optional(),
    promotionCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{4,40}$/)
      .optional(),
    expectedTotalBani: z.number().int().nonnegative().max(100_000_000).optional(),
    declineReviewEmail: z.boolean().optional(),
    checkoutConsentAccepted: z.literal(true),
    checkoutConsentVersion: z.string().trim().min(1).max(30),
    items: z
      .array(
        z.object({
          productId: z.string().trim().min(1).max(120),
          quantity: z.number().int().min(1).max(MAX_ITEM_QUANTITY),
          extras: z
            .array(
              z
                .object({
                  id: z.enum(EXTRA_MAGIC_IDS),
                  units: z.array(z.number().int().min(0).max(4)).min(1).max(5),
                })
                .strict(),
            )
            .max(4)
            .optional(),
          fragranceUnits: z
            .array(
              z
                .number()
                .int()
                .min(0)
                .max(MAX_ITEM_QUANTITY - 1),
            )
            .max(MAX_ITEM_QUANTITY)
            .optional(),
        }),
      )
      .min(1)
      .max(40),
  })
  .superRefine((value, context) => {
    if (
      value.purchaseSource === "workshop_direct" &&
      (value.items.length !== 1 ||
        !value.items[0]?.productId.startsWith("studio-") ||
        value.items[0]?.quantity !== 1)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["items"],
        message: "Comanda din atelier trebuie să conțină o singură configurație.",
      });
    }
    if (value.purchaseSource === "gift_direct") {
      if (
        !value.gift?.enabled ||
        !value.gift.directDelivery ||
        value.paymentMethod !== "card" ||
        value.paymentProvider !== "stripe" ||
        !value.billingCountry ||
        !/^(?:0\d{9}|40\d{9}|\+[1-9]\d{7,14})$/.test(
          value.customer.phone.replace(/[\s().-]/g, ""),
        ) ||
        value.items.some(
          (item) =>
            !["kitten", "sunshine"].includes(item.productId) &&
            !item.productId.startsWith("studio-"),
        ) ||
        value.items.some(
          (item) =>
            item.extras?.length || (item.productId.startsWith("studio-") && item.quantity !== 1),
        ) ||
        !["home_delivery", "easybox"].includes(value.shippingOption)
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["purchaseSource"],
          message: "Verifică selecția cadoului și plata online.",
        });
      }
      if (
        (value.gift?.cards?.length ?? 0) > value.items.reduce((sum, item) => sum + item.quantity, 0)
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["gift", "cards"],
          message: "Alege cel mult o felicitare pentru fiecare cutiuță.",
        });
      }
    } else if (value.gift?.cards?.length || value.billingCountry) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["gift"],
        message:
          "Felicitările și adresa internațională sunt disponibile în configuratorul de cadouri.",
      });
    }
    if (value.gift?.enabled && value.gift.directDelivery) {
      const r = value.gift.recipient;
      if (
        r.name.length < 2 ||
        !/^(?:0\d{9}|\+40\d{9}|40\d{9})$/.test(r.phone.replace(/[\s().-]/g, "")) ||
        (value.shippingOption !== "easybox" &&
          (r.address.length < 5 || r.city.length < 2 || r.county.length < 2))
      )
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["gift", "recipient"],
          message: "Completează numele, telefonul și adresa destinatarului.",
        });
    }
    const delivery = giftShippingCustomer(value.customer, value.gift);
    if (
      value.shippingOption === "home_delivery" &&
      isBucharest(delivery.city, delivery.county) &&
      !deliverySector(delivery.city, delivery.county, delivery.sector, delivery.postalCode)
    )
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Alege sectorul pentru livrarea în București.",
        path: ["customer", "sector"],
      });
    const postalSector = sectorFromPostalCode(delivery.postalCode);
    if (
      value.shippingOption === "home_delivery" &&
      isBucharest(delivery.city, delivery.county) &&
      delivery.sector > 0 &&
      postalSector > 0 &&
      delivery.sector !== postalSector
    )
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Sectorul și codul poștal nu corespund.",
        path: ["customer", "postalCode"],
      });
    if (value.shippingOption === "easybox" && !value.easyboxLockerId)
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Alege un easybox înainte de finalizarea comenzii.",
        path: ["easyboxLockerId"],
      });
    if (value.shippingOption !== "easybox" && value.easyboxLockerId)
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Punctul easybox nu corespunde metodei de livrare.",
        path: ["easyboxLockerId"],
      });
    if (
      value.paymentMethod === "card" &&
      value.paymentProvider === "revolut_pay" &&
      !/^\d{6}$/.test(value.customer.postalCode)
    )
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Completează codul poștal pentru plata prin Revolut.",
        path: ["customer", "postalCode"],
      });
    const counts = new Map<string, number>();
    value.items.forEach((item, index) => {
      counts.set(item.productId, (counts.get(item.productId) ?? 0) + item.quantity);
      if (
        (item.extras ?? []).some(
          (e) =>
            e.units.some((u) => u >= item.quantity) || new Set(e.units).size !== e.units.length,
        ) ||
        new Set((item.extras ?? []).map((e) => e.id)).size !== (item.extras?.length ?? 0) ||
        (item.fragranceUnits ?? []).some((unit) => unit >= item.quantity) ||
        new Set(item.fragranceUnits).size !== (item.fragranceUnits?.length ?? 0)
      )
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Selecția opțiunilor suplimentare nu corespunde exemplarelor.",
          path: ["items", index, "fragranceUnits"],
        });
    });
    if ([...counts.values()].some((quantity) => quantity > MAX_ITEM_QUANTITY))
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Cantitatea unui model depășește limita permisă.",
        path: ["items"],
      });
    const totalQuantity = value.items.reduce((sum, item) => sum + item.quantity, 0);
    if (totalQuantity > MAX_CART_QUANTITY) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Cantitatea totală din coș este prea mare.",
        path: ["items"],
      });
    }
  });

export type WebsiteOrderInput = z.infer<typeof websiteOrderInputSchema>;

export type DeliveryQuoteRequest = Pick<
  WebsiteOrderInput,
  | "gift"
  | "purchaseSource"
  | "billingCountry"
  | "paymentProvider"
  | "customer"
  | "items"
  | "paymentMethod"
  | "shippingOption"
  | "promotionCode"
  | "easyboxLockerId"
>;

export function canQuoteDelivery(request: DeliveryQuoteRequest) {
  return websiteOrderInputSchema.safeParse({
    ...request,
    idempotencyKey: "00000000-0000-4000-8000-000000000000",
    checkoutConsentAccepted: true,
    checkoutConsentVersion: "quote",
  }).success;
}

export interface CommerceAnalyticsItem {
  item_id: string;
  item_name: string;
  price: number;
  quantity: number;
}

export interface WebsiteOrderPublicResult {
  orderId: string;
  orderNumber: string;
  publicToken: string;
  subtotal: number;
  discount: number;
  total: number;
  currency: string;
  shipping: number;
  shippingPending: boolean;
  /** Public commercial line data, calculated and frozen by checkout. */
  analyticsItems?: CommerceAnalyticsItem[];
}
