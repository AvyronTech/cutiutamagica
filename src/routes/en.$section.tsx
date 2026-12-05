import { createFileRoute, notFound } from "@tanstack/react-router";
import { EnglishStorePage, englishHead } from "@/components/site/EnglishStorePage";
import { englishStore, type EnglishPath } from "@/data/english-store";
import { loadStorefrontPricing } from "@/lib/storefront-pricing";
export const Route = createFileRoute("/en/$section")({
  loader: async ({ params, context }) => {
    const path = ("/en/" + params.section) as EnglishPath;
    if (!Object.hasOwn(englishStore, path)) throw notFound();
    return {
      path,
      catalog:
        path === "/en/music-boxes"
          ? (await loadStorefrontPricing(context.queryClient)).catalog
          : [],
    };
  },
  head: ({ loaderData }) => (loaderData ? englishHead(loaderData.path) : {}),
  component: Page,
});
function Page() {
  return <EnglishStorePage {...Route.useLoaderData()} />;
}
