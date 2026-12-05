import { useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import "@/components/site/returns.css";
import { safeJsonLd } from "@/lib/product-discovery";
import { waLink } from "@/lib/whatsapp";
import { seoHead } from "@/lib/seo-head";
import { getPublicShippingPolicy } from "@/lib/shipping-policy.functions";
import { freeShippingLabel, shippingServices } from "@/lib/shipping-seo";

export const Route = createFileRoute("/livrare")({
  component: DeliveryPage,
  loader: () => getPublicShippingPolicy(),
  head: ({ loaderData }) => {
    const seo = seoHead({
      title: "Livrarea comenzii | Cutiuța Magică",
      description:
        "Află cum primești cutiuța muzicală prin curier sau la easybox, cum verifici costul transportului și cum urmărești coletul.",
      path: "/livrare",
      image: "/scenes/footer-atelier.webp",
      imageAlt: "O cutiuță muzicală pregătită cu grijă pentru livrare",
    });
    return {
      ...seo,
      scripts: [
        {
          type: "application/ld+json",
          children: safeJsonLd({
            "@context": "https://schema.org",
            "@type": "WebPage",
            "@id": "https://cutiutamagica.eu/livrare#page",
            url: "https://cutiutamagica.eu/livrare",
            name: "Livrarea comenzii — Cutiuța Magică",
            description:
              "Informații despre livrarea cutiuțelor muzicale, ofertele de curierat și ridicarea din SAMEDAY easybox.",
            inLanguage: "ro-RO",
            isPartOf: { "@id": "https://cutiutamagica.eu/#website" },
          }),
        },
        ...(shippingServices(loaderData ?? null).length
          ? [
              {
                type: "application/ld+json",
                children: safeJsonLd({
                  "@context": "https://schema.org",
                  "@type": "OnlineStore",
                  "@id": "https://cutiutamagica.eu/#organization",
                  hasShippingService: shippingServices(loaderData ?? null),
                }),
              },
            ]
          : []),
      ],
    };
  },
});

function DeliveryPage() {
  const navigate = useNavigate();
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash === "retur" || hash === "formular-retur")
      void navigate({ to: "/retur", hash, replace: true });
  }, [navigate]);
  const freeLabel = freeShippingLabel(Route.useLoaderData());
  return (
    <div className="mx-auto max-w-4xl space-y-10 px-4 py-10 md:py-16">
      <header className="return-scene return-scene-policy policy-livrare">
        <div>
          <h1>Livrarea comenzii</h1>
          <p>Alege livrarea la adresă sau la easybox și află cum urmărești coletul.</p>
        </div>
      </header>
      <section id="livrare" className="scroll-mt-24 space-y-4">
        <h2 className="font-display text-3xl">Cum ajunge cutiuța la tine</h2>
        <p>
          În România poți alege curier la adresă sau un punct SAMEDAY easybox disponibil pe hartă.
          Vezi costul și estimarea curierului în checkout, înainte de confirmare. Pentru modelele
          realizate la comandă, timpul de pregătire se confirmă separat.
        </p>
        <p>
          Prima comandă în magazin are transport gratuit în România pentru clienții conectați în
          cont. Folosește aceeași adresă de e-mail în checkout.
        </p>
        {freeLabel && <p>{freeLabel}. Pragul se aplică valorii produselor după reduceri.</p>}
        <p>
          Verificăm mecanismul și protejăm cutiuța pentru transport. După predarea coletului
          primești detaliile de urmărire disponibile.
        </p>
        <a
          className="underline"
          href={waLink("Bună! Aș vrea să verific o livrare programată pentru o cutiuță muzicală.")}
        >
          Verifică disponibilitatea unei livrări programate
        </a>
      </section>
      <Link to="/retur" className="underline">
        Retur și garanție
      </Link>
    </div>
  );
}
