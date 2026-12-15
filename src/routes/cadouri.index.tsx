import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, Search, X } from "lucide-react";
import "@/components/site/gift-guide-refresh.css";
import {
  GIFT_HUB_IMAGE,
  giftGuideGroups,
  giftGuides,
  type GiftGuideGroup,
} from "@/data/gift-guides";
import { safeJsonLd } from "@/lib/product-discovery";
import { trackGrowthEvent } from "@/lib/growth-events";
import { seoHead } from "@/lib/seo-head";
const description =
  "Idei de cadouri muzicale după buget, persoană, ocazie și pasiune. Ghiduri pentru aniversări, cuplu, părinți, colegi, iubitori de pisici, Harry Potter și fantasy.";

export const Route = createFileRoute("/cadouri/")({
  component: GiftHub,
  head: () => {
    const seo = seoHead({
      title: "Cadouri muzicale după persoană și ocazie | Cutiuța Magică",
      description,
      path: "/cadouri",
      image: "/partajare/cadouri.jpg",
      imageAlt: "Selecție de cutiuțe muzicale pentru cadouri cu poveste",
    });
    return {
      ...seo,
      scripts: [
        {
          type: "application/ld+json",
          children: safeJsonLd({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "CollectionPage",
                "@id": "https://cutiutamagica.eu/cadouri#page",
                name: "Idei de cadouri cu poveste",
                url: "https://cutiutamagica.eu/cadouri",
                inLanguage: "ro-RO",
                description,
                primaryImageOfPage: `https://cutiutamagica.eu${GIFT_HUB_IMAGE}`,
                isPartOf: { "@id": "https://cutiutamagica.eu/#website" },
                mainEntity: {
                  "@type": "ItemList",
                  numberOfItems: giftGuides.length,
                  itemListElement: giftGuides.map((guide, index) => ({
                    "@type": "ListItem",
                    position: index + 1,
                    name: guide.title,
                    url: `https://cutiutamagica.eu/cadouri/${guide.slug}`,
                  })),
                },
              },
              {
                "@type": "BreadcrumbList",
                itemListElement: [
                  {
                    "@type": "ListItem",
                    position: 1,
                    name: "Acasă",
                    item: "https://cutiutamagica.eu/",
                  },
                  {
                    "@type": "ListItem",
                    position: 2,
                    name: "Idei de cadouri",
                    item: "https://cutiutamagica.eu/cadouri",
                  },
                ],
              },
            ],
          }),
        },
      ],
    };
  },
});
const groupIds: Record<GiftGuideGroup, string> = {
  Ocazii: "cadouri-ocazii",
  "Pentru cine": "cadouri-destinatari",
  Pasiuni: "cadouri-pasiuni",
};
const groupImages: Record<GiftGuideGroup, string> = {
  Ocazii: "/produse/sunshine/2-thumb.webp",
  "Pentru cine": "/produse/kitten/card-thumb.webp",
  Pasiuni: "/produse/hp-keeper/card-thumb.webp",
};

const foldSearch = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("ro-RO")
    .trim();

function GiftHub() {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<GiftGuideGroup | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
    trackGrowthEvent("gift_finder_started", { once: "gift_finder_started" });
  }, []);
  const words = foldSearch(query).split(/\s+/).filter(Boolean);
  const filtered = group !== null || words.length > 0;
  const groups = giftGuideGroups
    .filter(({ label }) => group === null || label === group)
    .map(({ label, guides }) => ({
      label,
      guides: guides.filter((guide) => {
        if (!words.length) return true;
        const text = foldSearch(
          [guide.label, guide.title, guide.eyebrow, guide.description, guide.group].join(" "),
        );
        return words.every((word) => text.includes(word));
      }),
    }))
    .filter(({ guides }) => guides.length > 0);
  const count = groups.reduce((sum, { guides }) => sum + guides.length, 0);

  const reset = () => {
    setQuery("");
    setGroup(null);
  };

  return (
    <article className="gift-guide-page gift-hub">
      <nav className="gift-breadcrumbs" aria-label="Navigare ierarhică">
        <Link to="/">Acasă</Link>
        <span aria-hidden>/</span>
        <span aria-current="page">Idei de cadouri</span>
      </nav>
      <header className="gift-hub__hero">
        <div className="gift-hub__hero-copy">
          <span className="catalog-eyebrow">Pasiuni · persoane · ocazii</span>
          <h1>Idei de cadouri muzicale după persoană și ocazie.</h1>
          <p>
            Începe cu persoana: ce citește, ce ascultă, ce colecționează? O cutiuță muzicală din
            lemn devine un dar personal atunci când melodia și ilustrația au o legătură cu ea.
          </p>
          <a href="#ghiduri-cadouri" className="gift-hub__primary">
            Găsește un ghid <ArrowDown size={17} aria-hidden />
          </a>
        </div>
        <picture className="gift-hub__hero-art">
          <source
            type="image/avif"
            srcSet="/scenes/cadouri/atelier-420.avif 420w, /scenes/cadouri/atelier-840.avif 840w"
            sizes="(max-width: 700px) calc(100vw - 28px), 440px"
          />
          <img
            src="/scenes/cadouri/atelier-420.webp"
            srcSet="/scenes/cadouri/atelier-420.webp 420w, /scenes/cadouri/atelier-840.webp 840w"
            sizes="(max-width: 700px) calc(100vw - 28px), 440px"
            alt="Cutiuța muzicală You Are My Sunshine lângă un cadou cu fundă"
            width="840"
            height="1050"
            fetchPriority="high"
            decoding="async"
          />
        </picture>
      </header>

      <section
        id="ghiduri-cadouri"
        className="gift-hub__directory"
        aria-labelledby="gift-directory-title"
      >
        <h2 id="gift-directory-title">Alege ghidul de cadouri potrivit</h2>
        <p className="gift-hub__suggestions">
          Pregătești un dar în doi?{" "}
          <Link to="/cadouri/$ocazie" params={{ ocazie: "aniversare-cuplu" }}>
            Alege o melodie pentru aniversarea de cuplu
          </Link>
          . Pentru schimbul de cadouri de la birou, începe cu{" "}
          <Link to="/cadouri/$ocazie" params={{ ocazie: "secret-santa" }}>
            ideile de Secret Santa pentru colegi
          </Link>
          .
        </p>

        <fieldset className="gift-hub__filters" disabled={!ready}>
          <legend className="sr-only">Alege după</legend>
          <div className="gift-hub__groups">
            {giftGuideGroups.map(({ label }) => (
              <button
                key={label}
                type="button"
                aria-pressed={group === label}
                onClick={() => setGroup(group === label ? null : label)}
              >
                <img
                  src={groupImages[label]}
                  alt=""
                  width="288"
                  height="288"
                  loading="lazy"
                  decoding="async"
                />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <div className="gift-hub__search-row">
            <label>
              <Search size={17} aria-hidden />
              <span className="sr-only">Caută în ghidurile de cadouri</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Caută, de exemplu, «mama»"
                maxLength={100}
              />
            </label>
            {filtered && (
              <button type="button" onClick={reset} className="gift-hub__reset">
                <X size={15} aria-hidden /> Toate ghidurile
              </button>
            )}
          </div>
        </fieldset>

        <p role="status" className="gift-hub__result-count">
          {filtered && (count === 1 ? "1 ghid găsit" : `${count} ghiduri găsite`)}
        </p>
        {count === 0 && (
          <p className="gift-hub__empty">
            Încearcă alt nume, altă ocazie sau o căutare mai scurtă.
          </p>
        )}

        {groups.map(({ label, guides }) => (
          <section key={label} className="gift-guide-group" aria-labelledby={groupIds[label]}>
            <div className="gift-guide-group__heading">
              <h3 id={groupIds[label]}>{label}</h3>
            </div>
            <div className="gift-guide-grid">
              {guides.map((guide) => (
                <Link
                  key={guide.slug}
                  to="/cadouri/$ocazie"
                  params={{ ocazie: guide.slug }}
                  aria-labelledby={`guide-title-${guide.slug}`}
                  onClick={() =>
                    trackGrowthEvent("gift_finder_completed", {
                      properties: { guide: guide.slug },
                      once: `gift_finder_completed:${guide.slug}`,
                    })
                  }
                >
                  <span>{guide.eyebrow}</span>
                  <h4 id={`guide-title-${guide.slug}`}>{guide.label}</h4>
                  <p>{guide.description}</p>
                  <strong>
                    Descoperă ideile <ArrowUpRight size={14} aria-hidden />
                  </strong>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </section>

      <section className="gift-hub__advice" aria-labelledby="gift-advice-title">
        <h2 id="gift-advice-title">Și pentru momentele care nu au o dată în calendar</h2>
        <p>
          O aniversare, o mulțumire sau o surpriză pentru cineva drag pot porni de la aceeași
          întrebare: de ce i s-ar potrivi acest model? Pentru un cititor, caută o poveste familiară;
          pentru un iubitor de pisici, o ilustrație tematică; pentru un cuplu, o melodie care
          amintește de ceva trăit împreună.
        </p>
        <p>
          Compară fotografiile, dimensiunile și disponibilitatea din catalog. Fiecare model are
          propria melodie și propriul capac; cererile speciale de personalizare trebuie confirmate
          înainte de comandă.
        </p>
        <div className="gift-hub__advice-links">
          <Link to="/ghid-cadouri-personalizate" hash="buget">
            Cadouri sub 150 sau 200 lei <ArrowUpRight size={15} aria-hidden />
          </Link>
          <Link to="/ghid-cadouri-personalizate" hash="emotie">
            Cadouri după emoție <ArrowUpRight size={15} aria-hidden />
          </Link>
          <Link to="/ghid-cadouri-personalizate" hash="personalizate">
            Cadouri cu fotografie sau melodie <ArrowUpRight size={15} aria-hidden />
          </Link>
        </div>
        <div className="gift-hub__advice-actions">
          <Link to="/produse" className="catalog-gold-button">
            Alege cutiuța potrivită <ArrowRight size={16} aria-hidden />
          </Link>
          <Link to="/ghid-cadouri-personalizate">Cum alegi după persoană și melodie ↗</Link>
        </div>
      </section>
    </article>
  );
}
