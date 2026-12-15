import { storeSchema } from "@/i18n/store-schema";
import { storeText } from "@/i18n/storefront";
import { createFileRoute, Link } from "@tanstack/react-router";
import AssemblyStory from "@/components/site/AssemblyStory";
import { AtelierRoom } from "@/components/site/AtelierRoom";
import { ArrowUpRight } from "lucide-react";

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
  return (
    <div className="about-box">
      <header className="about-opening">
        <AtelierRoom priority />
        <p className="scene-eyebrow">{storeText("Despre cutiuță")}</p>
        <h1>
          {storeText("O cutiuță mică.")}
          <br />
          <em>{storeText("Un întreg univers.")}</em>
        </h1>
        <p>
          {storeText(
            "Intră în atelierul poveștii. Derulează ca să descoperi cutiuța, piesă cu piesă. La final, apasă manivela: tu îi dai viață.",
          )}
        </p>
        <a href="#constructie" className="scene-link">
          {storeText("Derulează și descoperă ↓")}
        </a>
        <Link to="/produse" className="about-skip">
          {storeText("Mergi direct la cutiuțe ")}
          <ArrowUpRight size={14} />
        </Link>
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
