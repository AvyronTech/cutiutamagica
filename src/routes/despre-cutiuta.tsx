import { storeSchema } from "@/i18n/store-schema";
import { isEnglishStore, storeText } from "@/i18n/storefront";
import { createFileRoute, Link } from "@tanstack/react-router";
import AssemblyStory from "@/components/site/AssemblyStory";
import { ArrowDown, ArrowUpRight } from "lucide-react";

import { seoHead } from "@/lib/seo-head";
import { FeatureBoundary } from "@/components/FeatureBoundary";
export const Route = createFileRoute("/despre-cutiuta")({
  component: AboutBox,
  head: () => {
    const seo = seoHead({
      title: "Cum funcționează o cutiuță muzicală cu manivelă | Cutiuța Magică",
      description:
        "Cum cântă o cutiuță muzicală fără baterii? Urmărește construcția în 3D și descoperă cum manivela, cilindrul și lamelele metalice produc melodia.",
      path: "/despre-cutiuta",
      image: "/partajare/despre-cutiuta.jpg",
      imageAlt: "Detaliu al unei cutiuțe muzicale din lemn cu manivelă",
    });
    return {
      ...seo,
      scripts: [
        {
          type: "application/ld+json",
          children: storeSchema({
            "@context": "https://schema.org",
            "@type": "AboutPage",
            "@id": "https://cutiutamagica.eu/despre-cutiuta#page",
            url: "https://cutiutamagica.eu/despre-cutiuta",
            name: "Despre cutiuță — mecanism, manivelă și melodie",
            description:
              "Cum funcționează o cutiuță muzicală din lemn cu manivelă și cum o păstrezi în colecția ta.",
            inLanguage: "ro-RO",
            isPartOf: { "@id": "https://cutiutamagica.eu/#website" },
          }),
        },
      ],
    };
  },
});
function AboutBox() {
  const title = isEnglishStore()
    ? ["How a music box ", "comes to life"]
    : ["Cum prinde viață ", "o cutiuță muzicală"];
  return (
    <div className="about-box">
      <header className="about-opening">
        <picture className="about-opening__photo">
          <source
            media="(max-width: 680px)"
            type="image/avif"
            srcSet="/atelier/about-hero/mobile-480.avif 480w, /atelier/about-hero/mobile-768.avif 768w, /atelier/about-hero/mobile-960.avif 960w, /atelier/about-hero/mobile-1440.avif 1440w, /atelier/about-hero/mobile-2160.avif 2160w"
            sizes="100vw"
            width={768}
            height={1365}
          />
          <source
            media="(max-width: 680px)"
            srcSet="/atelier/about-hero/mobile-768.webp"
            width={768}
            height={1365}
          />
          <source
            type="image/avif"
            srcSet="/atelier/about-hero/desktop-960.avif 960w, /atelier/about-hero/desktop-1440.avif 1440w, /atelier/about-hero/desktop-1920.avif 1920w, /atelier/about-hero/desktop-2560.avif 2560w, /atelier/about-hero/desktop-3840.avif 3840w"
            sizes="100vw"
          />
          <img
            src="/atelier/about-hero/desktop-1440.webp"
            alt=""
            width={1440}
            height={810}
            fetchPriority="high"
          />
        </picture>
        <div className="about-opening__copy">
          <p className="scene-eyebrow">{storeText("Despre cutiuță")}</p>
          <h1>
            {title[0]}
            <em>{title[1]}</em>
          </h1>
          <p className="about-opening__intro">
            {storeText(
              "Urmărește cum se îmbină piesele de lemn, cum se așază mecanismul și cum pornește melodia dintr-o rotire de manivelă.",
            )}
          </p>
          <div className="about-opening__actions">
            <a href="#constructie" className="about-opening__primary">
              {storeText("Urmărește construcția")}
              <ArrowDown size={16} aria-hidden />
            </a>
            <Link to="/produse" className="about-skip">
              {storeText("Vezi cutiuțele")}
              <ArrowUpRight size={15} aria-hidden />
            </Link>
          </div>
        </div>
      </header>
      <FeatureBoundary name="Prezentarea cutiuței">
        <AssemblyStory />
      </FeatureBoundary>
      <section className="about-details">
        <p className="scene-eyebrow">{storeText("Din atelierul poveștii, în universul tău")}</p>
        <h2>
          {storeText("Încape în palmă.")}
          <br />
          <em>{storeText("Rămâne în amintire.")}</em>
        </h2>
        <div className="about-detail-grid">
          {[
            {
              image: "wood",
              title: storeText("Detalii care merită privite"),
              text: storeText(
                "Textura lemnului, liniile capacului, strălucirea discretă a mecanismului. O cutiuță se descoperă de aproape, cu răbdarea cu care ai privi piesele pe masa unui atelier. Materialele, dimensiunile și finisajele sunt prezentate pentru fiecare model.",
              ),
            },
            {
              image: "mechanism",
              title: storeText("Cum funcționează manivela"),
              text: storeText(
                "Deschizi capacul. Învârți manivela ușor, constant, fără să o forțezi. Cilindrul atinge lamelele metalice, iar ritmul mâinii devine ritmul melodiei. Fără baterii. Păstrează cutiuța ferită de umezeală și șterge lemnul cu o lavetă moale, uscată.",
              ),
            },
            {
              image: "collection",
              title: storeText("Pentru fani și colecționari"),
              text: storeText(
                "Lângă cartea preferată, într-o colecție de lumi îndrăgite sau într-un cadou ales cu grijă. Caută tema în care te regăsești și ascultă fragmentul disponibil în pagina cutiuței. Povestea ei începe cu ceea ce înseamnă pentru tine.",
              ),
            },
          ].map(({ image, title, text }) => (
            <article key={image} className={`about-detail-card about-detail-card--${image}`}>
              <picture className="about-detail-card__photo">
                <source
                  type="image/avif"
                  srcSet={`/atelier/details/${image}-420.avif 420w, /atelier/details/${image}-840.avif 840w`}
                  sizes="(max-width: 767px) calc(100vw - 50px), (max-width: 1200px) 29vw, 360px"
                />
                <img
                  src={`/atelier/details/${image}-420.webp`}
                  srcSet={`/atelier/details/${image}-420.webp 420w, /atelier/details/${image}-840.webp 840w`}
                  sizes="(max-width: 767px) calc(100vw - 50px), (max-width: 1200px) 29vw, 360px"
                  alt=""
                  width="420"
                  height="252"
                  loading="lazy"
                  decoding="async"
                />
              </picture>
              <div className="about-detail-card__copy">
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </article>
          ))}
        </div>
        <Link className="magic-button" to="/produse">
          {storeText("Găsește povestea ta")}
          <ArrowUpRight size={17} />
        </Link>
      </section>
      <section className="about-team">
        <p className="scene-eyebrow">{storeText("Puțin despre noi")}</p>
        <h2>
          {storeText("Alegem obiecte mici")}
          <br />
          <em>{storeText("pentru emoții mari.")}</em>
        </h2>
        <p>
          {storeText(
            "Cutiuța Magică reunește cutiuțe muzicale din lemn, cu mecanism manual și povești familiare. Ne dorim să le poți descoperi în detaliu și să alegi cu încredere un cadou care înseamnă ceva.",
          )}
        </p>
        <Link className="scene-link" to="/produse">
          {storeText("Descoperă colecția")}
          <ArrowUpRight size={15} />
        </Link>
      </section>
    </div>
  );
}
