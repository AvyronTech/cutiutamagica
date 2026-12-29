import { magicBundlePrice } from "./magic-cart";
import type { Product } from "@/data/products";

export function currentPriceBani(product: Pick<Product, "price">): number {
  return Math.max(0, Math.round((product.price ?? 0) * 100));
}

export function referencePriceBani(product: Pick<Product, "price" | "originalPrice">): number {
  const current = currentPriceBani(product);
  const reference = Math.round((product.originalPrice ?? 0) * 100);
  return reference > current ? reference : current;
}

export function productSavingsBani(product: Pick<Product, "price" | "originalPrice">): number {
  return Math.max(0, referencePriceBani(product) - currentPriceBani(product));
}

export function hasProductDiscount(product: Pick<Product, "price" | "originalPrice">): boolean {
  return productSavingsBani(product) > 0;
}

export type QuantityPromotion = { unitPrice: number; minQuantity: number };

/** Preview only. Checkout revalidates the current catalog and eligible cart quantity. */
export function productSelectionPrice(
  product: Pick<Product, "price" | "originalPrice"> & Partial<Pick<Product, "bundleRules" | "id">>,
  quantity = 1,
  promotion?: QuantityPromotion | null,
  bundleEligible = true,
) {
  const qty = Number.isFinite(quantity) ? Math.max(1, Math.floor(quantity)) : 1;
  const baseUnit = currentPriceBani(product);
  const promoUnit =
    promotion &&
    Number.isFinite(promotion.unitPrice) &&
    promotion.unitPrice >= 0 &&
    promotion.minQuantity >= 1 &&
    qty >= promotion.minQuantity
      ? Math.round(promotion.unitPrice * 100)
      : baseUnit;
  const bundle = magicBundlePrice(
    baseUnit,
    qty,
    promoUnit,
    bundleEligible,
    product.bundleRules,
    product.id,
  );
  const unitBani = bundle.unitBani;
  const currentBani = unitBani * qty;
  const referenceBani = referencePriceBani(product) * qty;
  return {
    ...bundle,
    quantity: qty,
    unitBani,
    currentBani,
    referenceBani,
    savingsBani: referenceBani - currentBani,
    volumeSavingsBani: (baseUnit - unitBani) * qty,
  };
}

export function calculateProductDiscountTotals(
  lines: ReadonlyArray<{
    product: Pick<Product, "price" | "originalPrice">;
    quantity: number;
  }>,
) {
  const totals = lines.reduce(
    (sum, line) => {
      const quantity = Math.max(0, Math.floor(line.quantity));
      sum.currentSubtotalBani += currentPriceBani(line.product) * quantity;
      sum.referenceSubtotalBani += referencePriceBani(line.product) * quantity;
      return sum;
    },
    { currentSubtotalBani: 0, referenceSubtotalBani: 0 },
  );

  return {
    ...totals,
    productDiscountBani: totals.referenceSubtotalBani - totals.currentSubtotalBani,
  };
}
