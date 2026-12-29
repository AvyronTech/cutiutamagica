import { MAX_ITEM_QUANTITY } from "@/lib/pricing";

export type ProductGalleryImage = {
  src: string;
  label: string;
  position?: string;
};

export type ProductLimitedEdition = {
  /** Numărul total al pieselor din serie; nu reprezintă stocul rămas. */
  totalUnits: number;
};

const limitedEditions: Readonly<Record<string, ProductLimitedEdition>> = {
  "hp-keeper": { totalUnits: 120 },
  "got-winter": { totalUnits: 120 },
};

export function productLimitedEdition(productId: string) {
  return limitedEditions[productId];
}

export type Product = {
  bundleRules?: import("@/lib/bundle-offers").BundleRule[];
  editorial?: ProductEditorial | null;
  dimensions?: string | null;
  discovery?: import("@/lib/product-discovery").ProductDiscovery | null;
  scene?: import("@/lib/product-themes").ProductScene;
  id: string;
  shortName?: string;
  collection?: "story" | "emotion" | "dedicated";
  sortOrder?: number;
  featured?: boolean;
  preorderEnabled?: boolean;
  purchaseLimit?: number;
  /** Suggest online prepayment for a made-to-order product; this does not change payment eligibility. */
  prepaymentRecommended?: boolean;
  releaseNote?: string;
  limitedEdition?: ProductLimitedEdition;
  seoTitle?: string;
  seoDescription?: string;
  sku: string;
  updatedAt: string;
  name: string;
  tagline: string;
  melody?: string;
  mechanismType?: string;
  offerListed?: boolean;
  currency?: string;
  category: string;
  material?: string;
  brand?: string;
  image: string;
  gallery: ProductGalleryImage[];
  description: string;
  story: string;
  details: string[];
  searchTerms: string[];
  price?: number;
  gtin?: string;
  mpn?: string;
  originalPrice?: number | null;
  /** „available” se poate comanda; „coming_soon” apare în catalog, dar nu intră în coș. */
  availability: ProductAvailability;
  /** Anunțul de pe platforma externă din care au fost preluate titlul, pozele și descrierea. */
  source?: { platform: "vinted"; url: string };
};

export type ProductEditorial = {
  story: string;
  melody: string;
  use: string;
  gift: string;
  closing: string;
};

export type ProductAvailability = "available" | "coming_soon" | "out_of_stock";

export const MAX_QTY = MAX_ITEM_QUANTITY;

export const isAvailable = (product: Pick<Product, "availability">) =>
  product.availability === "available";
