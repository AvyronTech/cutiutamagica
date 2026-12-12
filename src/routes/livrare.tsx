import { storeSchema } from "@/i18n/store-schema";
import { isEnglishStore, storeText } from "@/i18n/storefront";
import { useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import "@/components/site/delivery.css";
import {
  ArrowRight,
  CreditCard,
  MapPin,
  PackageCheck,
  PackageOpen,
  Route as RouteIcon,
  ShieldCheck,
  Truck,
} from "lucide-react";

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
        "Livrare în România prin curier la adresă sau SAMEDAY easybox. Află cum alegi curierul, cât costă transportul și cum plătești online ori la primire.",
      path: "/livrare",
      image: "/partajare/livrare.jpg",
      imageAlt: "O cutiuță muzicală pregătită cu grijă pentru livrare",
    });
    return {
      ...seo,
      scripts: [
        {
          type: "application/ld+json",
          children: storeSchema({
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
                children: storeSchema({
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
  const policy = Route.useLoaderData();
  const freeLabel =
    isEnglishStore() && policy?.freeOverRon != null
      ? policy.freeOverRon === 0
        ? "Free shipping in Romania"
        : `Free shipping on orders from RON ${policy.freeOverRon.toLocaleString("en-GB")}`
      : freeShippingLabel(policy);
  return (
    <div className="shipping-guide-page">
      <div className="shipping-guide-content">
        <header className="shipping-guide-hero">
          <picture aria-hidden="true">
            <source
              media="(max-width: 600px)"
              type="image/avif"
              srcSet="/scenes/livrare-480.avif"
            />
            <source type="image/avif" srcSet="/scenes/livrare-960.avif" />
            <img
              src="/scenes/footer-atelier-960.webp"
              width="960"
              height="540"
              alt=""
              fetchPriority="high"
            />
          </picture>
          <div className="shipping-guide-hero-copy">
            <span className="shipping-guide-eyebrow">
              <PackageOpen size={16} aria-hidden="true" />
              {storeText("Din atelier, spre tine")}
            </span>
            <h1>{storeText("Livrarea comenzii")}</h1>
            <p>{storeText("Un dar mic. Un drum pregătit cu grijă.")}</p>
            <span>
              {storeText(
                "Alege cum primești cutiuța, verifică transportul și urmărește-i povestea până la tine.",
              )}
            </span>
          </div>
          <div className="shipping-guide-hero-route" aria-hidden="true">
            <PackageCheck />
            <i />
            <Truck />
            <i />
            <MapPin />
          </div>
        </header>
        <nav className="shipping-guide-jump" aria-label={storeText("Informații despre livrare")}>
          <a href="#variante-livrare">{storeText("Cum primești")}</a>
          <a href="#cost-livrare">{storeText("Cost și beneficii")}</a>
          <a href="#plata-livrare">{storeText("Cum plătești")}</a>
          <a href="#urmarire-livrare">{storeText("Urmărește coletul")}</a>
        </nav>
        <section
          id="variante-livrare"
          className="shipping-guide-section"
          aria-labelledby="shipping-guide-options-title"
        >
          <div className="shipping-guide-heading">
            <span className="shipping-guide-eyebrow">{storeText("Pe ritmul tău")}</span>
            <h2 id="shipping-guide-options-title">{storeText("La ușa ta sau pe drumul tău")}</h2>
            <p>
              {storeText(
                "Livrăm în România. Alegi dintre serviciile disponibile pentru destinația ta, cu prețul afișat înainte de confirmarea comenzii.",
              )}
            </p>
          </div>
          <div className="shipping-guide-options">
            <article className="shipping-guide-panel">
              <Truck className="shipping-guide-icon" aria-hidden="true" />
              <h3>{storeText("Curier la adresă")}</h3>
              <p>
                {storeText(
                  "Acasă, la birou sau la adresa persoanei căreia îi faci o surpriză. Completează localitatea, județul, strada, numărul, codul poștal și un telefon de contact corect.",
                )}
              </p>
              <div className="shipping-guide-carriers" aria-label={storeText("Exemple de curieri")}>
                <span>FAN Courier</span>
                <span>SAMEDAY</span>
                <span>DPD</span>
                <span>Cargus</span>
              </div>
              <p className="shipping-guide-fine">
                {storeText(
                  "Curierii și serviciile disponibile diferă după destinație și oferta de transport. Alegi efectiv dintre ofertele afișate la checkout; nu toate companiile sunt disponibile pentru orice comandă.",
                )}
              </p>
              <ul>
                <li>
                  {storeText(
                    "FAN Courier: urmărești expedierea prin AWB și verifici notificarea pentru detaliile predării.",
                  )}
                </li>
                <li>
                  {storeText(
                    "SAMEDAY: notificările și opțiunile eligibile ale coletului pot fi consultate și în SAMEDAY App.",
                  )}
                </li>
                <li>
                  {storeText(
                    "DPD, Cargus și alte servicii: urmărești coletul prin detaliile transmise de curierul ales.",
                  )}
                </li>
              </ul>
            </article>
            <article className="shipping-guide-panel shipping-guide-panel--locker">
              <MapPin className="shipping-guide-icon" aria-hidden="true" />
              <h3>SAMEDAY easybox</h3>
              <p>
                {storeText(
                  "Alegi un easybox disponibil din harta de la checkout. Când coletul ajunge, SAMEDAY îți trimite instrucțiunile de ridicare și codul de acces.",
                )}
              </p>
              <div className="shipping-guide-payment-note">
                <CreditCard size={21} aria-hidden="true" />
                <p>
                  {storeText(
                    "La SAMEDAY easybox poți plăti rambursul cu cardul la ridicarea coletului. Nu se acceptă numerar. Rambursul trebuie să fie disponibil pentru punctul și oferta alese.",
                  )}
                </p>
              </div>
              <p>
                {storeText(
                  "Păstrează telefonul la îndemână și ridică pachetul în intervalul indicat în notificare. Accesul și eventualele prelungiri depind de amplasarea punctului și de opțiunile SAMEDAY.",
                )}
              </p>
              <a
                className="shipping-guide-source"
                href="https://sameday.ro/intrebari-frecvente/livrare-in-easybox/"
                target="_blank"
                rel="noopener noreferrer"
              >
                {storeText("Ghidul de ridicare SAMEDAY")} ↗
              </a>
              <details>
                <summary>{storeText("FANbox și alte puncte de ridicare")}</summary>
                <p>
                  {storeText(
                    "FANbox și punctele sau lockerele DPD sunt rețele diferite de easybox. În magazin poți selecta doar punctele disponibile în checkout. Dacă un curier oferă redirecționarea după expediere, o gestionezi prin notificarea sau aplicația sa, în condițiile coletului respectiv.",
                  )}
                </p>
              </details>
            </article>
          </div>
        </section>
        <section
          id="cost-livrare"
          className="shipping-guide-section shipping-guide-cost"
          aria-labelledby="shipping-guide-cost-title"
        >
          <div>
            <span className="shipping-guide-eyebrow">{storeText("Totul la vedere")}</span>
            <h2 id="shipping-guide-cost-title">
              {storeText("Costul livrării, înainte de comandă")}
            </h2>
            <p>
              {storeText(
                "Transportul se calculează în funcție de adresă sau easybox, conținutul comenzii, metoda de plată și oferta selectată. Vezi produsele, reducerile, livrarea și totalul înainte de a confirma.",
              )}
            </p>
            <p className="shipping-guide-fine">
              {storeText(
                "Estimarea curierului se referă la transport. Pregătirea coletului și zilele nelucrătoare pot influența momentul primirii; o dată estimată nu reprezintă o programare garantată.",
              )}
            </p>
          </div>
          <aside className="shipping-guide-benefits">
            <ShieldCheck aria-hidden="true" />
            <h3>{storeText("Mai mult loc pentru bucurie")}</h3>
            <p>
              {storeText(
                "Prima comandă eligibilă are transport gratuit în România pentru clienții conectați în cont. Folosește e-mailul contului la checkout; eligibilitatea se verifică înainte de confirmare.",
              )}
            </p>
            {freeLabel && (
              <p className="shipping-guide-free">
                <strong>{storeText(freeLabel)}</strong>
                <span>{storeText("Pragul se aplică valorii produselor după reduceri.")}</span>
              </p>
            )}
            <Link to="/cont">
              {storeText("Intră în contul tău")} <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </aside>
        </section>
        <section
          id="plata-livrare"
          className="shipping-guide-section"
          aria-labelledby="shipping-guide-payment-title"
        >
          <div className="shipping-guide-heading">
            <span className="shipping-guide-eyebrow">{storeText("Alegi și cum plătești")}</span>
            <h2 id="shipping-guide-payment-title">{storeText("Online sau la primire")}</h2>
          </div>
          <div className="shipping-guide-payment-grid">
            <article className="shipping-guide-panel">
              <CreditCard className="shipping-guide-icon" aria-hidden="true" />
              <h3>{storeText("Card online")}</h3>
              <p>
                {storeText(
                  "Alegi metoda activă din checkout și continui în pagina securizată de plată. Dacă ai achitat integral online, nu mai plătești contravaloarea comenzii la ridicare.",
                )}
              </p>
            </article>
            <article className="shipping-guide-panel">
              <Truck className="shipping-guide-icon" aria-hidden="true" />
              <h3>{storeText("Ramburs la curier")}</h3>
              <p>
                {storeText(
                  "Plătești la predarea coletului dacă oferta permite ramburs. Pregătește numerar; plata cu cardul este posibilă numai când expedierea și curierul o acceptă. Verifică instrucțiunile primite în ziua livrării.",
                )}
              </p>
            </article>
            <article className="shipping-guide-panel">
              <MapPin className="shipping-guide-icon" aria-hidden="true" />
              <h3>{storeText("Card la easybox")}</h3>
              <p>
                {storeText(
                  "Pentru ramburs la SAMEDAY easybox folosești cardul bancar la ridicare. Dacă punctul ales nu permite ramburs, selectează plata online sau un alt punct disponibil.",
                )}
              </p>
            </article>
          </div>
        </section>
        <section
          id="urmarire-livrare"
          className="shipping-guide-section"
          aria-labelledby="shipping-guide-tracking-title"
        >
          <div className="shipping-guide-heading">
            <span className="shipping-guide-eyebrow">
              {storeText("De la primul clic la prima melodie")}
            </span>
            <h2 id="shipping-guide-tracking-title">{storeText("Patru pași până la un zâmbet")}</h2>
          </div>
          <ol className="shipping-guide-steps">
            {[
              ["Alegi", "Completezi datele, alegi livrarea și verifici totalul comenzii."],
              ["Pregătim", "Verificăm mecanismul și protejăm cutiuța pentru transport."],
              [
                "Urmărești",
                "După predarea către curier, folosești AWB-ul și detaliile de urmărire disponibile în mesajul de expediere sau în cont.",
              ],
              [
                "Primești",
                "La adresă ori la easybox: verifici pachetul și te bucuri de prima rotire a manivelei.",
              ],
            ].map(([title, copy], i) => (
              <li key={title}>
                <span>0{i + 1}</span>
                <h3>{storeText(title)}</h3>
                <p>{storeText(copy)}</p>
              </li>
            ))}
          </ol>
        </section>
        <section
          className="shipping-guide-section shipping-guide-help"
          aria-labelledby="shipping-guide-help-title"
        >
          <div className="shipping-guide-heading">
            <RouteIcon className="shipping-guide-icon" aria-hidden="true" />
            <h2 id="shipping-guide-help-title">{storeText("Când drumul are o întrebare")}</h2>
          </div>
          <details>
            <summary>{storeText("Pot alege o livrare pentru o anumită zi?")}</summary>
            <p>
              {storeText(
                "Spune-ne data dorită înainte de comandă. Verificăm ce este posibil pentru destinația ta; nu promitem un interval pe care curierul nu îl poate confirma.",
              )}
            </p>
            <a
              href={waLink(
                "Bună! Aș vrea să verific o livrare programată pentru o cutiuță muzicală.",
              )}
            >
              {storeText("Verifică disponibilitatea unei livrări programate")} ↗
            </a>
          </details>
          <details>
            <summary>{storeText("Ce fac dacă nu pot ridica pachetul din easybox?")}</summary>
            <p>
              {storeText(
                "Consultă notificarea SAMEDAY pentru termenul exact și eventualele opțiuni de prelungire. Dacă termenul expiră, urmărește statusul și contactează-ne pentru a clarifica pașii următori.",
              )}
            </p>
          </details>
          <details>
            <summary>{storeText("Pot trimite cutiuța direct unei persoane dragi?")}</summary>
            <p>
              {storeText(
                "Da, folosește adresa destinatarului și un număr de telefon la care poate primi notificările de livrare. Pentru un cadou achitat de tine, alege plata online disponibilă la checkout.",
              )}
            </p>
          </details>
          <details>
            <summary>{storeText("Coletul întârzie sau a ajuns deteriorat?")}</summary>
            <p>
              {storeText(
                "Verifică mai întâi AWB-ul și notificările curierului. Scrie-ne numărul comenzii și ce ai observat; pentru un pachet deteriorat, păstrează ambalajul și fotografiile utile verificării.",
              )}
            </p>
            <Link to="/retur">
              {storeText("Retur și garanție")} <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </details>
        </section>
        <div className="shipping-guide-closing">
          <div>
            <h2>{storeText("Povestea începe cu alegerea ta.")}</h2>
            <p>
              {storeText(
                "Găsește cutiuța care spune ce simți. De restul drumului ne ocupăm cu grijă.",
              )}
            </p>
          </div>
          <Link to="/produse">
            {storeText("Alege cutiuța")} <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
