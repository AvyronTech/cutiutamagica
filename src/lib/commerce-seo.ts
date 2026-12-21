import type { Product } from "@/data/products";
import { isValidGtin } from "./gtin";
import { productPath } from "./product-url";

type PublicOfferData = {
  availability: Product["availability"];
  offerListed?: boolean;
  price?: number | null;
  currency?: string;
};

/** An active website offer retains its public price during a stock outage. */
export function visibleProductPrice(product: PublicOfferData): number | undefined {
  const listed = product.offerListed ?? product.availability === "available";
  return listed &&
    product.availability !== "coming_soon" &&
    typeof product.price === "number" &&
    Number.isFinite(product.price) &&
    product.price > 0
    ? product.price
    : undefined;
}

export function publicProductOffer(
  product: PublicOfferData & { sku: string; slug?: string; id: string },
) {
  const price = visibleProductPrice(product);
  if (price === undefined) return undefined;
  const slug = product.slug ?? product.id;
  return {
    id: product.sku || slug,
    url: `https://cutiutamagica.eu${productPath(slug)}`,
    price,
    currency: product.currency || "RON",
    inStock: product.availability === "available",
  };
}

export function publishedGtin(value?: string | null): string | undefined {
  return value && isValidGtin(value) ? value : undefined;
}

export function productMechanismLabel(type?: string): string | undefined {
  switch (type) {
    case "manual_crank":
      return "Manual, cu manivelă";
    case "spring":
      return "Mecanism cu arc";
    case "digital":
      return "Mecanism digital";
    default:
      return undefined;
  }
}
