import type { Product } from "@/data/products";

export function melodyKey(title: string): string {
  return title.normalize("NFC").trim().replace(/[’‘]/g, "'").replace(/\s+/g, " ").toLowerCase();
}

export function melodyGroups(products: readonly Product[]) {
  const groups = new Map<string, { key: string; title: string; products: Product[] }>();
  for (const product of products) {
    if (!product.melody?.trim()) continue;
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
