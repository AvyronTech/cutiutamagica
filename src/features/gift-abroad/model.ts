import { isAvailable, type Product } from "@/data/products";
import { magicBundlePrice } from "@/lib/magic-cart";
import { MAX_ITEM_QUANTITY } from "@/lib/pricing";
export const giftModels = ["sunshine", "kitten"] as const;
export type GiftModel = (typeof giftModels)[number];
export const giftModelName = (id: string, en: boolean) =>
  id === "kitten" ? (en ? "Kitten and Moon" : "Pisicuță și Lună") : "You Are My Sunshine";
export const giftQuantityLimit = (product: Product) =>
  isAvailable(product) && product.price != null
    ? Math.min(MAX_ITEM_QUANTITY, product.purchaseLimit ?? MAX_ITEM_QUANTITY)
    : 0;
export function giftStandardPrice(
  product: Product,
  quantity: number,
  eligibleQty: number,
  promotion: { unitPrice: number; minQuantity: number } | null,
) {
  return magicBundlePrice(
    Math.round((product.price ?? 0) * 100),
    quantity,
    promotion && eligibleQty >= promotion.minQuantity
      ? Math.round(promotion.unitPrice * 100)
      : null,
    true,
    product.bundleRules,
    product.id,
  ).unitBani;
}
