import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Eye, Heart, Music2, PackageCheck, Sparkles } from "lucide-react";
import workshopBg from "@/assets/poveste-workshop.webp";
import workshopBgSm from "@/assets/poveste-workshop-sm.webp";
import { EcosystemMarquees } from "@/components/site/EcosystemMarquees";
import { storeSchema } from "@/i18n/store-schema";
import { storeText } from "@/i18n/storefront";
import { seoHead } from "@/lib/seo-head";

export const Route = createFileRoute("/despre-noi")({
  component: AboutUs,
  head: () => {
    const seo = seoHead({
      title: "Despre noi | Povestea Cutiuței Magice",
      description:
        "Cine este în spatele magazinului Cutiuța Magică? Află cum alegem cutiuțele muzicale din lemn și cum ne poți contacta înainte de comandă.",
      path: "/despre-noi",
      image: "/partajare/despre-noi.jpg",
      imageAlt: "Atelierul Cutiuța Magică, locul unde o melodie devine cadou",
    });
    return {
      ...seo,
      scripts: [
        {
          type: "application/ld+json",
          children: storeSchema({
            "@context": "https://schema.org",
            "@type": "AboutPage",
            url: "https://cutiutamagica.eu/despre-noi",
            name: "Despre Noi — Cutiuța Magică",
            inLanguage: "ro-RO",
            isPartOf: { "@id": "https://cutiutamagica.eu/#website" },
            about: { "@id": "https://cutiutamagica.eu/#organization" },
          }),
        },
      ],
    };
  },
});

function AboutUs() {
  return (
    <article className="about-us-page">
      <div className="about-us-atmosphere" aria-hidden>
        <span />
        <span />
        <span />
      </div>
      <header className="about-us-hero">
        <picture aria-hidden>
          <source media="(max-width: 760px)" srcSet={workshopBgSm} />
          <img
            src={workshopBg}
            alt=""
            width={1920}
            height={1280}
            fetchPriority="high"
            decoding="async"
          />
        </picture>
        <div className="about-us-hero__shade" aria-hidden />
        <div className="about-us-hero__content">
          <p className="scene-eyebrow">{storeText("Despre Noi")}</p>
          <h1>
            {storeText("Obiecte mici.")}
            <br />
            <em>{storeText("Emoții care rămân.")}</em>
          </h1>
          <p>
            {storeText(
              "Am pornit de la un gest simplu: învârți o manivelă, iar o melodie cunoscută readuce aproape un om, un film sau o amintire. De aici începe fiecare poveste pe care o alegem.",
            )}
          </p>
          <Link className="magic-button" to="/produse">
            {storeText("Descoperă Colecția")} <ArrowUpRight aria-hidden />
          </Link>
        </div>
      </header>

      <section className="about-us-story" aria-labelledby="about-us-story-title">
        <header className="about-us-story__heading">
          <p className="scene-eyebrow">{storeText("Povestea Noastră")}</p>
          <h2 id="about-us-story-title">
            {storeText("Alegem cutiuțe pe care")} <em>{storeText("ai vrea să le dăruiești.")}</em>
          </h2>
        </header>
        <div className="about-us-story__copy">
          <p>
            {storeText(
              "Colecția reunește cutiuțe muzicale compacte, din lemn, cu mecanism manual. Le prezentăm prin imagini clare, detalii concrete și informații utile, ca alegerea să fie simplă și sinceră.",
            )}
          </p>
          <p>
            {storeText(
              "Pentru noi, produsul este doar începutul. Contează momentul în care se deschide capacul, prima rotire a manivelei și persoana căreia îi este oferită cutiuța.",
            )}
          </p>
        </div>
        <div
          className="about-us-story__notes"
          aria-label={storeText("Pe scurt despre Cutiuța Magică")}
        >
          <span>
            <strong>{storeText("Mică în palmă")}</strong>
            <small>{storeText("aleasă pentru un moment mare")}</small>
          </span>
          <span>
            <strong>{storeText("Manuală")}</strong>
            <small>{storeText("fără baterii și fără aplicație")}</small>
          </span>
        </div>
      </section>

      <section className="about-us-values" aria-labelledby="about-us-values-title">
        <header className="about-us-values__heading">
          <div>
            <p className="scene-eyebrow">
              <Sparkles size={14} aria-hidden /> {storeText("Ce păstrăm important")}
            </p>
            <h2 id="about-us-values-title">
              {storeText("Căldura poveștii, claritatea alegerii.")}
            </h2>
          </div>
          <p>
            {storeText(
              "Vrem ca drumul de la prima melodie ascultată până la deschiderea coletului să fie simplu, atent și lipsit de surprize neplăcute.",
            )}
          </p>
        </header>
        <div className="about-us-values__grid">
          <article>
            <header>
              <Heart aria-hidden />
              <h3>{storeText("Alegere cu sens")}</h3>
            </header>
            <p>
              {storeText("Fiecare temă este aleasă pentru un fan, un colecționar sau un om drag.")}
            </p>
          </article>
          <article>
            <header>
              <Music2 aria-hidden />
              <h3>{storeText("Magie mecanică")}</h3>
            </header>
            <p>
              {storeText(
                "Melodia pornește din gestul tău, printr-un mecanism manual, fără baterii.",
              )}
            </p>
          </article>
          <article>
            <header>
              <Eye aria-hidden />
              <h3>{storeText("Detalii înainte de comandă")}</h3>
            </header>
            <p>
              {storeText(
                "Arătăm imaginile, dimensiunile și audiția disponibile pentru fiecare model.",
              )}
            </p>
          </article>
          <article>
            <header>
              <PackageCheck aria-hidden />
              <h3>{storeText("Grijă până la livrare")}</h3>
            </header>
            <p>
              {storeText("Pregătim comanda atent și explicăm transparent opțiunile și termenele.")}
            </p>
          </article>
        </div>
      </section>

      <EcosystemMarquees />

      <section className="about-us-closing">
        <p className="scene-eyebrow">{storeText("Alege Povestea")}</p>
        <h2>{storeText("O melodie poate spune atât de mult.")}</h2>
        <div>
          <Link className="magic-button" to="/produse">
            {storeText("Vezi Cutiuțele")} <ArrowUpRight aria-hidden />
          </Link>
          <Link className="magic-button magic-button--outline" to="/personalizeaza">
            {storeText("Personalizează Cutiuța")}
          </Link>
        </div>
      </section>
    </article>
  );
}
