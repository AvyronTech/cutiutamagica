import { createFileRoute } from "@tanstack/react-router";
import { GiftPage } from "@/features/magic/components/GiftPage";
import { MagicError, MagicUnavailable } from "@/features/magic/components/MagicShell";
import type { GiftProduct } from "@/features/magic/gift-engine";
import { hasSearchParameters } from "@/lib/seo-search-visibility";
import { magicHead } from "@/features/magic/seo";
import { loadStorefrontPricing } from "@/lib/storefront-pricing";

export const Route = createFileRoute("/asistent-cadouri")({
  loader: async ({ context }) => {
    const pricing = await loadStorefrontPricing(context.queryClient);
    // Only the fields the assistant shows leave the server: real names, prices, availability.
    const catalog: GiftProduct[] = pricing.catalog.map((product) => ({
      slug: product.slug,
      name: product.name,
      tagline: product.tagline,
      melody: product.melody,
      price: product.price,
      imageUrl: product.imageUrl,
      availability: product.availability,
      collection: product.collection,
    }));
    return { catalog, promotion: pricing.promotion };
  },
  head: ({ match }) =>
    magicHead("gifts", hasSearchParameters("/asistent-cadouri", Object.keys(match.search))),
  component: GiftRoute,
  notFoundComponent: MagicUnavailable,
  errorComponent: ({ reset }) => <MagicError reset={reset} />,
});

function GiftRoute() {
  const { catalog, promotion } = Route.useLoaderData();
  return <GiftPage catalog={catalog} promotion={promotion} />;
}
