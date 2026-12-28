import type { AdminProduct } from "./admin-contracts";

// Shared by inventory and promotions only. Preserve catalogue and order history.
export const excludedWorkspaceSlugs = ["hp-always", "starwars-dad", "fairy"] as const;
const excluded = new Set<string>(excludedWorkspaceSlugs);
type StockEntry = Pick<AdminProduct, "slug" | "stock" | "inventoryTracked">;
function rank(product: StockEntry) {
  return !product.inventoryTracked ? 2 : (product.stock ?? 0) > 0 ? 0 : 1;
}
export function visibleInventoryProducts<T extends StockEntry>(products: T[]) {
  return products.filter((p) => !excluded.has(p.slug)).sort((a, b) => rank(a) - rank(b));
}
