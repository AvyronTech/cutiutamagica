import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { MagicCartHeading, MagicCartLoading } from "@/components/checkout/MagicCartShell";
import { seoHead } from "@/lib/seo-head";
import magicCartStyles from "@/styles/magic-cart.css?url";

const MagicCart = lazy(() => import("@/components/checkout/MagicCart"));

export const Route = createFileRoute("/cos")({
  component: CartPage,
  head: () => {
    const seo = seoHead({
      title: "Coșul tău | Cutiuța Magică",
      description:
        "Cutiuțele alese, o melodie pentru fiecare poveste. Verifică produsele, cantitățile și beneficiile înainte de comandă.",
      path: "/cos",
      image: "/partajare/cos.jpg",
      robots: "noindex, nofollow",
    });
    return {
      ...seo,
      links: [...seo.links, { rel: "stylesheet", href: magicCartStyles }],
    };
  },
});

// The active basket lives in the browser. Serve the existing loading shell
// without evaluating delivery, checkout or account components in SSR.
function CartPage() {
  const shell = (
    <article className="magic-cart-page">
      <MagicCartHeading />
      <MagicCartLoading />
    </article>
  );
  return (
    <ClientOnly fallback={shell}>
      <Suspense fallback={shell}>
        <MagicCart />
      </Suspense>
    </ClientOnly>
  );
}
