import { createFileRoute, Link } from "@tanstack/react-router";
import { MelodySample } from "@/components/site/MelodySample";
import { catalogProducts } from "@/lib/catalog-products";
import { productLink } from "@/lib/product-url";
import { seoHead } from "@/lib/seo-head";
import { loadStorefrontPricing } from "@/lib/storefront-pricing";
import { isEnglishStore, storeText } from "@/i18n/storefront";

export const Route = createFileRoute("/melodii")({
  loader: async ({ context }) => {
    const { catalog } = await loadStorefrontPricing(context.queryClient);
    return catalogProducts(catalog).filter(
      (product) => product.melody && product.availability !== "coming_soon",
    );
  },
  head: () =>
    seoHead({
      path: "/melodii",
      title: isEnglishStore()
        ? "Music box melodies | Cutiuța Magică"
        : "Melodii ale cutiuțelor muzicale | Cutiuța Magică",
      description: isEnglishStore()
        ? "Find the melody of each music box in the collection and listen to a sample when available."
        : "Descoperă melodia fiecărei cutiuțe din colecție și ascultă un fragment audio atunci când este disponibil.",
      image: "/partajare/produse.jpg",
      sharedImage: true,
    }),
  component: MelodiesPage,
});

function MelodiesPage() {
  const products = Route.useLoaderData();
  const english = isEnglishStore();
  return (
    <section aria-labelledby="melodies-title" className="mx-auto max-w-3xl px-6 py-24">
      <h1 id="melodies-title" className="font-display text-4xl md:text-5xl">
        {english ? "Music box melodies" : "Melodii"}
      </h1>
      <p className="mt-3 text-muted-foreground">
        {english
          ? "Find the melody and its music box. Audio samples appear when available."
          : "Descoperă melodia și cutiuța care o redă. Fragmentele audio apar când sunt disponibile."}
      </p>
      <ul className="mt-8 divide-y divide-border">
        {products.map((product) => (
          <li key={product.id} className="py-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="font-display text-xl">{storeText(product.melody!)}</h2>
              <Link {...productLink(product.id)} className="text-sm underline underline-offset-4">
                {storeText(product.name)}
              </Link>
            </div>
            <MelodySample slug={product.id} melody={product.melody!} showTitle={false} />
          </li>
        ))}
      </ul>
      <Link to="/produse" className="mt-8 inline-block underline underline-offset-4">
        {english ? "Browse music boxes" : "Vezi cutiuțele"}
      </Link>
    </section>
  );
}
