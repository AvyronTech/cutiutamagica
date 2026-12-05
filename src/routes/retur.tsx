import { storeText } from "@/i18n/storefront";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ReturnForm } from "@/components/site/ReturnForm";
import { getPublicReturnBenefit } from "@/lib/legal.functions";
import "@/components/site/returns.css";
import { seoHead } from "@/lib/seo-head";

export const Route = createFileRoute("/retur")({
  loader: () => getPublicReturnBenefit(),
  head: () =>
    seoHead({
      title: "Retur și garanție | Cutiuța Magică",
      description:
        "Consultă condițiile de retur și garanție pentru cutiuța ta muzicală și trimite online o cerere de retur.",
      path: "/retur",
      image: "/partajare/retur.jpg",
      imageAlt: "Cutiuța muzicală deschisă, cu melodia You Are My Sunshine și manivela în lateral",
    }),
  component: ReturnsPage,
});
function ReturnsPage() {
  const benefit = Route.useLoaderData();
  return (
    <div className="mx-auto max-w-4xl space-y-10 px-4 py-10 md:py-16">
      <header className="return-scene return-scene-policy policy-retur">
        <div>
          <h1>{storeText("Retur și garanție")}</h1>
          <p>
            {storeText(
              "Ai primit cutiuța și dorești să o returnezi sau ai nevoie de ajutor cu mecanismul ei?",
            )}
          </p>
          <a className="underline" href="#formular-retur">
            {storeText("Solicită un retur sau o verificare în garanție")}
          </a>
        </div>
      </header>
      <section id="retur" className="scroll-mt-24 space-y-5 border-t border-border pt-8">
        <h2 className="font-display text-3xl">{storeText("Cum returnezi o cutiuță")}</h2>
        <div>
          <h3 className="font-display text-xl">{storeText("Te-ai răzgândit?")}</h3>
          <p>
            {storeText(
              "Poți comunica retragerea în 14 zile de la primirea produsului prin formularul de mai jos. Trimite cutiuța înapoi în cel mult 14 zile de la notificare. Costul direct al returului îți revine, de regulă, ție.",
            )}
          </p>
        </div>
        <div>
          <h3 className="font-display text-xl">{storeText("Când primești banii înapoi")}</h3>
          <p>
            {storeText(
              "Restituim suma și costul livrării standard în cel mult 14 zile de la notificare. Putem aștepta primirea produsului sau a dovezii de expediere, în funcție de care ajunge prima.",
            )}
          </p>
        </div>
        <div>
          <h3 className="font-display text-xl">{storeText("Cutiuțe personalizate")}</h3>
          <p>
            {storeText(
              benefit ??
                "Produsele executate clar după specificațiile clientului pot intra în excepția legală. Analizăm individual fiecare cerere.",
            )}
          </p>
        </div>
        <div>
          <h3 className="font-display text-xl">
            {storeText("Dacă produsul nu corespunde comenzii")}
          </h3>
          <p>
            {storeText(
              "Pentru consumatori se aplică garanția legală de conformitate de minimum doi ani. Repararea sau înlocuirea se finalizează într-un termen rezonabil, stabilit în scris, de cel mult 15 zile calendaristice de la informare.",
            )}
          </p>
        </div>
        <Link to="/termeni-de-utilizare" className="underline">
          {storeText("Consultă termenii și condițiile")}
        </Link>
      </section>
      <section
        id="formular-retur"
        aria-label={storeText("Formular de retur și garanție")}
        className="scroll-mt-24 border-t border-border pt-8"
      >
        <ReturnForm />
      </section>
    </div>
  );
}
