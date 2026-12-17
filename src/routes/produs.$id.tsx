import { catalogProducts } from "@/lib/catalog-products";
import { productIdFromPublicSlug, productPath } from "@/lib/product-url";
import { getStorePricing } from "@/lib/store-pricing.functions";
import { createFileRoute, notFound, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/produs/$id")({
  loader: async ({ params, location }) => {
    const pricing = await getStorePricing();
    const id = productIdFromPublicSlug(params.id.toLowerCase());
    const exists = catalogProducts(pricing.catalog).some((product) => product.id === id);
    if (exists) throw redirect({ href: productPath(id) + location.searchStr, statusCode: 301 });
    throw notFound();
  },
});
