import { isAvailable, type Product } from "@/data/products";
/** Budgets are per box in RON, independent of the optional display currency. */
export function productsUnderBudget(products: Product[], limitRon: number) {
  return products.filter(
    (product) =>
      isAvailable(product) &&
      typeof product.price === "number" &&
      Number.isFinite(product.price) &&
      product.price > 0 &&
      Math.round(product.price * 100) < limitRon * 100,
  );
}
