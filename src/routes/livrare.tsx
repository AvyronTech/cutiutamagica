import { createFileRoute, Link } from "@tanstack/react-router";
import { ReturnForm } from "@/components/site/ReturnForm";
import { ReturnBenefit } from "@/components/workshop/ReturnBenefit";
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
      title: "Livrare, retur și garanție | Cutiuța Magică",
      description:
        "Consultă opțiunile de livrare, condițiile de retur și garanția cutiuței. Poți înregistra online o retragere sau o cerere de garanție.",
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
            name: "Livrare, retur și garanție — Cutiuța Magică",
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
  const freeLabel = freeShippingLabel(Route.useLoaderData());
  return (
    <div className="mx-auto max-w-4xl space-y-10 px-4 py-10 md:py-16">
      <header className="return-scene return-scene-policy">
        <div>
          <h1>Livrare, retur și garanție</h1>
          <p>
            Urmărește drumul cutiuței tale sau înregistrează o solicitare pentru o comandă primită.
          </p>
        </div>
      </header>
      <nav aria-label="Secțiunile paginii" className="flex flex-wrap gap-x-6 gap-y-3 underline">
        <a href="#livrare">Livrarea comenzii</a>
        <a href="#retur">Retur și garanție</a>
        <a href="#formular-retur">Retrageți-vă din contract aici</a>
      </nav>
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
      <section id="retur" className="scroll-mt-24 space-y-5 border-t border-border pt-8">
        <h2 className="font-display text-3xl">Retur și garanție</h2>
        <div>
          <h3 className="font-display text-xl">Te-ai răzgândit?</h3>
          <p>
            Poți comunica retragerea în 14 zile de la primirea produsului prin formularul de mai
            jos. Trimite cutiuța înapoi în cel mult 14 zile de la notificare. Costul direct al
            returului îți revine, de regulă, ție.
          </p>
        </div>
        <div>
          <h3 className="font-display text-xl">Când primești banii înapoi</h3>
          <p>
            Restituim suma și costul livrării standard în cel mult 14 zile de la notificare. Putem
            aștepta primirea produsului sau a dovezii de expediere, în funcție de care ajunge prima.
          </p>
        </div>
        <div>
          <h3 className="font-display text-xl">Cutiuțe personalizate</h3>
          <p>
            Produsele executate clar după specificațiile clientului pot intra în excepția legală.
            Analizăm individual fiecare cerere.
          </p>
          <ReturnBenefit />
        </div>
        <div>
          <h3 className="font-display text-xl">Dacă produsul nu corespunde comenzii</h3>
          <p>
            Pentru consumatori se aplică garanția legală de conformitate de minimum doi ani.
            Repararea sau înlocuirea se finalizează într-un termen rezonabil, stabilit în scris, de
            cel mult 15 zile calendaristice de la informare.
          </p>
        </div>
        <Link to="/termeni-de-utilizare" className="underline">
          Consultă termenii și condițiile
        </Link>
      </section>
      <section
        id="formular-retur"
        aria-label="Formular de retur și garanție"
        className="scroll-mt-24 border-t border-border pt-8"
      >
        <ReturnForm />
      </section>
    </div>
  );
}
