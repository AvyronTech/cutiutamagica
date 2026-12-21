import type { QueryClient } from "@tanstack/react-query";
import { getStorePricing } from "./store-pricing.functions";
import { PRODUCT_PATH_PREFIX } from "./product-url";

export const storefrontPricingKey = ["storefront-pricing"] as const;

/** Only pages that render catalog data or prices need catalog data during SSR. */
export function needsStorefrontPricing(pathname: string): boolean {
  return (
    pathname === "/asistent-cadouri" ||
    pathname === "/en/gift-finder" ||
    pathname === "/felicitari-personalizate" ||
    pathname === "/en/greeting-card-maker" ||
    pathname === "/" ||
    pathname === "/produse" ||
    pathname === "/melodii" ||
    pathname === "/en/melodies" ||
    pathname === "/comanda" ||
    pathname === "/cadouri-din-strainatate" ||
    pathname === "/en/send-a-gift-to-romania" ||
    pathname === "/arhiva-colectiilor" ||
    pathname === "/en/collection-archive" ||
    pathname === "/ghid-cadouri-personalizate" ||
    pathname === "/en/gift-guides" ||
    pathname.startsWith(PRODUCT_PATH_PREFIX) ||
    (pathname.startsWith("/cadouri/") && pathname !== "/cadouri/")
  );
}

/** The router owns this QueryClient per request; parent and child share one read. */
export function loadStorefrontPricing(client: QueryClient) {
  return client.fetchQuery({
    queryKey: storefrontPricingKey,
    queryFn: () => getStorePricing(),
    staleTime: 30_000,
  });
}
