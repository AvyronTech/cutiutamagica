import type { Product } from "@/data/products";
import { isValidGtin } from "./gtin";

/** A marketed, currently purchasable unit price is the price visible on the product page. */
export function visibleProductPrice(product: {
  availability: Product["availability"];
  price?: number | null;
}): number | undefined {
  return product.availability === "available" &&
    typeof product.price === "number" &&
    Number.isFinite(product.price) &&
    product.price > 0
    ? product.price
    : undefined;
}

export function publishedGtin(value?: string | null): string | undefined {
  return value && isValidGtin(value) ? value : undefined;
}
