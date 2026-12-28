import type { AdminProduct } from "./admin-contracts";

// Scope only the inventory workspace. Historical order items and catalogue
// records must remain available for returns, reports and reconciliation.
const excluded = new Set(["hp-always", "starwars-dad", "fairy"]);
type StockEntry = Pick<AdminProduct, "slug" | "stock" | "inventoryTracked">;
function rank(product: StockEntry) {
  return !product.inventoryTracked ? 2 : (product.stock ?? 0) > 0 ? 0 : 1;
}
export function visibleInventoryProducts<T extends StockEntry>(products: T[]) {
  return products.filter((p) => !excluded.has(p.slug)).sort((a, b) => rank(a) - rank(b));
}
