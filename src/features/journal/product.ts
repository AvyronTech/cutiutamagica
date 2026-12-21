import type { QueryClient } from "@tanstack/react-query";
import { catalogProducts } from "@/lib/catalog-products";
import { loadStorefrontPricing } from "@/lib/storefront-pricing";
import type { JournalArticle } from "./types";

/** Catalogul comercial rămâne autoritativ; articolul este lizibil și la o eroare temporară. */
export async function journalProduct(article: JournalArticle, queryClient: QueryClient) {
  if (article.cta.kind !== "product") return undefined;
  const productId = article.cta.productId;
  const pricing = await loadStorefrontPricing(queryClient).catch(() => null);
  return pricing
    ? (catalogProducts(pricing.catalog).find((product) => product.id === productId) ?? null)
    : undefined;
}
