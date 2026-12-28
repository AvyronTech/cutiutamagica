import { storeText } from "@/i18n/storefront";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Gift,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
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
  const topics = [
    {
      Icon: CalendarDays,
      title: "Te-ai răzgândit?",
      text: "Pentru produsele eligibile, poți comunica retragerea în 14 zile de la primirea produsului prin formularul de mai jos. Trimite cutiuța înapoi în cel mult 14 zile de la notificare. Costul direct al returului îți revine, de regulă, ție.",
    },
    {
      Icon: RotateCcw,
      title: "Când primești banii înapoi",
      text: "Restituim suma și costul livrării standard în cel mult 14 zile de la notificare. Putem aștepta primirea produsului sau a dovezii de expediere, în funcție de care ajunge prima.",
    },
    {
      Icon: Gift,
      title: "Cutiuțe personalizate",
      text:
        benefit ??
        "Produsele executate clar după specificațiile clientului pot intra în excepția legală. Analizăm individual fiecare cerere.",
    },
    {
      Icon: ShieldCheck,
      title: "Dacă produsul nu corespunde comenzii",
      text: "Pentru consumatori se aplică garanția legală de conformitate de minimum doi ani. Repararea sau înlocuirea se finalizează într-un termen rezonabil, stabilit în scris, de cel mult 15 zile calendaristice de la informare.",
    },
  ];

  return (
    <div className="return-page">
      <header className="return-scene">
        <picture aria-hidden="true">
          <source media="(max-width: 600px)" type="image/avif" srcSet="/scenes/retur-480.avif" />
          <source type="image/avif" srcSet="/scenes/retur-960.avif" />
          <img
            src="/produse/sunshine/2.webp"
            alt=""
            width="960"
            height="540"
            fetchPriority="high"
            decoding="async"
          />
        </picture>
        <div className="return-scene__copy">
          <h1>{storeText("Retur și garanție")}</h1>
          <p>
            {storeText(
              "Ai primit cutiuța și dorești să o returnezi sau ai nevoie de ajutor cu mecanismul ei?",
            )}
          </p>
          <a className="return-scene__action" href="#formular-retur">
            {storeText("Deschide formularul")} <ArrowDown size={16} aria-hidden />
          </a>
        </div>
      </header>

      <section id="retur" className="return-policy" aria-labelledby="return-policy-title">
        <div className="return-policy__heading">
          <h2 id="return-policy-title">{storeText("Cum returnezi o cutiuță")}</h2>
          <Link to="/termeni-de-utilizare">
            {storeText("Termeni și condiții")} <ArrowUpRight size={14} aria-hidden />
          </Link>
        </div>
        <div className="return-policy__intro">
          <p>
            {storeText(
              "Poate te-ai răzgândit sau cutiuța a ajuns cu o problemă. În ambele situații, poți porni de la aceeași cerere online și alege tipul de solicitare potrivit comenzii tale.",
            )}
          </p>
          <p>
            {storeText(
              "Ține la îndemână numărul comenzii din e-mailul de confirmare. Formularul de la finalul paginii te ghidează în trei pași, de la datele comenzii la detaliile de predare.",
            )}
          </p>
          <p>
            {storeText(
              "După trimitere, vei vedea numărul de înregistrare al cererii și vei putea descărca o copie a confirmării.",
            )}
          </p>
        </div>
        <div className="return-policy__grid">
          {topics.map(({ Icon, title, text }) => (
            <details key={title} className="return-topic">
              <summary>
                <span className="return-topic__icon">
                  <Icon size={18} aria-hidden />
                </span>
                <span>{storeText(title)}</span>
                <ChevronDown className="return-topic__chevron" size={16} aria-hidden />
              </summary>
              <p>{storeText(text)}</p>
            </details>
          ))}
        </div>
      </section>

      <section id="formular-retur" aria-label={storeText("Formular de retur și garanție")}>
        <ReturnForm />
      </section>
    </div>
  );
}
