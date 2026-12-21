import { giftShippingCustomer } from "@/lib/gift-mode";
import { normalizeMagicItems } from "@/lib/magic-cart";
import type { WebsiteOrderInput } from "@/lib/order-contracts";
import { digestHex } from "../integrations/provider-runtime";
export async function shippingFingerprint(
  input: Pick<
    WebsiteOrderInput,
    | "gift"
    | "purchaseSource"
    | "billingCountry"
    | "customer"
    | "items"
    | "paymentMethod"
    | "shippingOption"
    | "promotionCode"
    | "easyboxLockerId"
  >,
  totalBani: number,
) {
  const items = new Map<string, number>();
  for (const item of input.items)
    items.set(item.productId, (items.get(item.productId) ?? 0) + item.quantity);
  const c = giftShippingCustomer(input.customer, input.gift);
  return digestHex(
    "SHA-256",
    JSON.stringify({
      items: [...items].sort(([a], [b]) => a.localeCompare(b)),
      ...(input.items.some((i) => i.extras?.length)
        ? { extras: normalizeMagicItems(input.items).map((i) => [i.productId, i.extras ?? []]) }
        : {}),
      totalBani,
      ...(input.purchaseSource === "gift_direct"
        ? {
            purchaseSource: input.purchaseSource,
            billingCountry: input.billingCountry,
            cards: input.gift?.cards?.length ?? 0,
          }
        : {}),
      customer: [c.name, c.email, c.phone, c.address, c.city, c.county, c.postalCode]
        .map((v) => v.trim().toLowerCase())
        .concat(String(c.sector)),
      payment: input.paymentMethod,
      shipping: input.shippingOption,
      easyboxLockerId: input.easyboxLockerId ?? null,
      promotionCode: input.promotionCode ?? null,
      ...(input.items.some((item) => item.fragranceUnits?.length)
        ? {
            fragranceUnits: normalizeMagicItems(input.items).map((item) => [
              item.productId,
              item.fragranceUnits,
            ]),
          }
        : {}),
    }),
  );
}
