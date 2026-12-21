import type { Product } from "@/data/products";

// The two former chapter-04 catalog entries are no longer part of the upcoming
// collection. Until their catalog disposition is reconciled, neither is promoted here.
const retiredPreviews = new Set(["lotr-rings", "pirates"]);

export function melodyKey(title: string): string {
  return title.normalize("NFC").trim().replace(/[’‘]/g, "'").replace(/\s+/g, " ").toLowerCase();
}

export function melodyGroups(products: readonly Product[]) {
  const groups = new Map<string, { key: string; title: string; products: Product[] }>();
  for (const product of products) {
    if (retiredPreviews.has(product.id) || !product.melody?.trim()) continue;
    const key = melodyKey(product.melody);
    const group = groups.get(key);
    if (group) group.products.push(product);
    else
      groups.set(key, { key, title: product.melody.trim().normalize("NFC"), products: [product] });
  }
  return [...groups.values()];
}

export function sameMelodyModels(product: Product, products: readonly Product[]) {
  if (!product.melody) return [];
  return (
    melodyGroups(products).find((group) => group.key === melodyKey(product.melody!))?.products ?? []
  ).filter((model) => model.id !== product.id);
}
