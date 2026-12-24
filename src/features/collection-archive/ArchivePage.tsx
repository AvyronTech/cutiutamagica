import { useEffect, useRef } from "react";
import { ArrowDown, ArrowRight, BookOpen, Clock3, Music2 } from "lucide-react";
import { useShop } from "@/store/shop";
import { isEnglishStore, storeHref, storeText } from "@/i18n/storefront";
import { productPath } from "@/lib/product-url";
import { ProductImage } from "@/components/site/ProductImage";
import type { Product } from "@/data/products";
import {
  collectionCopy,
  collectionRooms,
  historicalBoxes,
  type ArchiveLanguage,
  type VerifiedAudioEntry,
} from "./model";
import { ArchiveMelodySample } from "./ArchiveMelodySample";
import "./archive.css";

const chapters = [
  {
    id: "editions-past",
    image: "past",
    ro: { title: "Ediții trecute", caption: "Albumul amintirilor" },
    en: { title: "Past editions", caption: "An album of memories" },
  },
  {
    id: "editions-current",
    image: "current",
    ro: { title: "Disponibile", caption: "Colecția prezentului" },
    en: { title: "Available today", caption: "The current collection" },
  },
  {
    id: "editions-upcoming",
    image: "future",
    ro: { title: "În pregătire", caption: "Poveștile care urmează" },
    en: { title: "In preparation", caption: "Stories still to come" },
  },
] as const;

function ArchiveImage({
  name,
  alt = "",
  hero = false,
  product = false,
  sizes,
}: {
  name: string;
  alt?: string;
  hero?: boolean;
  product?: boolean;
  sizes?: string;
}) {
  return (
    <img
      src={`/arhiva/${name}-1600.webp`}
      srcSet={`/arhiva/${name}-768.webp 768w, /arhiva/${name}-1600.webp 1600w, /arhiva/${name}-3840.webp 3840w`}
      sizes={
        sizes ?? (product ? "(max-width: 700px) 90vw, (max-width: 1250px) 50vw, 560px" : "100vw")
      }
      width={1600}
      height={product ? 1200 : 900}
      alt={alt}
      loading={hero ? "eager" : "lazy"}
      fetchPriority={hero ? "high" : "low"}
      decoding="async"
    />
  );
}

function RoomHeading({
  chapter,
  lang,
  number,
  title,
  description,
}: {
  chapter: (typeof chapters)[number];
  lang: ArchiveLanguage;
  number: number;
  title: string;
  description: string;
}) {
  return (
    <header
      className={`collection-archive__room-heading collection-archive__room-heading--${chapter.image}`}
    >
      <ArchiveImage name={chapter.image} />
      <div className="collection-archive__room-copy">
        <p className="collection-archive__eyebrow">
          {lang === "ro" ? "Sala" : "Room"} 0{number} <span aria-hidden="true">·</span>{" "}
          {chapter[lang].title}
        </p>
        <h2 id={`${chapter.id}-title`}>{title}</h2>
        <p>{description}</p>
      </div>
    </header>
  );
}

function CatalogBox({
  product,
  lang,
  upcoming = false,
}: {
  product: Product;
  lang: ArchiveLanguage;
  upcoming?: boolean;
}) {
  const en = lang === "en";
  const copy = collectionCopy(product, lang);
  const status = upcoming
    ? en
      ? "In preparation"
      : "În pregătire"
    : product.availability === "available"
      ? en
        ? "Available"
        : "Disponibilă"
      : en
        ? "Temporarily unavailable"
        : "Momentan indisponibilă";
  const image = product.gallery[1]?.src ?? product.image;
  return (
    <article className="collection-archive__catalog-box" data-archive-reveal>
      <a
        className="collection-archive__catalog-image"
        href={storeHref(productPath(product.id))}
        aria-label={copy.title}
      >
        <ProductImage
          src={image}
          alt={copy.title}
          width={760}
          height={570}
          sizes="(max-width: 600px) 94vw, (max-width: 900px) 47vw, 340px"
        />
      </a>
      <div className="collection-archive__catalog-copy">
        <p
          className={`collection-archive__status${product.availability === "available" ? " collection-archive__status--available" : ""}`}
        >
          <span aria-hidden="true" />
          {status}
        </p>
        <h3>{copy.title}</h3>
        <p>{copy.description}</p>
        {product.melody && !upcoming && (
          <p className="collection-archive__melody">
            <Music2 size={15} aria-hidden="true" /> {storeText(product.melody)}
          </p>
        )}
        <a className="collection-archive__text-link" href={storeHref(productPath(product.id))}>
          {upcoming
            ? en
              ? "Discover the model"
              : "Descoperă modelul"
            : en
              ? "Explore the music box"
              : "Vezi povestea cutiuței"}{" "}
          <ArrowRight size={16} aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}

export function ArchivePage({ archiveAudio }: { archiveAudio: readonly VerifiedAudioEntry[] }) {
  const lang = isEnglishStore() ? "en" : "ro";
  const en = lang === "en";
  const { products, catalogPending, catalogError } = useShop();
  const { current, upcoming } = collectionRooms(products);
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (
      !rootRef.current ||
      !window.IntersectionObserver ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute("data-archive-entered", "true");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.14 },
    );
    rootRef.current
      .querySelectorAll("[data-archive-reveal]:not([data-archive-entered])")
      .forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [products]);

  const catalogMessage = catalogError
    ? en
      ? "The collection is temporarily unavailable. Please try again later."
      : "Colecția nu poate fi încărcată momentan. Revino în câteva clipe."
    : catalogPending
      ? en
        ? "Opening the collection…"
        : "Deschidem colecția…"
      : null;

  return (
    <article className="collection-archive" ref={rootRef} lang={en ? "en" : "ro"}>
      <header className="collection-archive__hero">
        <ArchiveImage name="hero" hero />
        <div className="collection-archive__hero-copy">
          <p className="collection-archive__eyebrow">
            <BookOpen size={17} aria-hidden="true" />{" "}
            {en ? "An album by Cutiuța Magică" : "Un album Cutiuța Magică"}
          </p>
          <h1>{en ? "The collection archive" : "Arhiva colecțiilor"}</h1>
          <p>
            {en
              ? "Every music box carries a little story. Leaf through the models that once filled our shelves, discover the collections of today and glimpse the editions still to come."
              : "Fiecare cutiuță muzicală poartă o poveste. Răsfoiește modelele care au făcut parte din colecțiile noastre, descoperă cutiuțele de astăzi și privește spre edițiile care urmează."}
          </p>
          <a className="collection-archive__hero-link" href="#archive-chapters">
            {en ? "Open the album" : "Deschide albumul"} <ArrowDown size={17} aria-hidden="true" />
          </a>
        </div>
      </header>

      <nav
        className="collection-archive__chapters"
        id="archive-chapters"
        aria-label={en ? "Collection chapters" : "Capitolele colecției"}
      >
        {chapters.map((chapter, i) => (
          <a key={chapter.id} href={`#${chapter.id}`} className="collection-archive__chapter">
            <ArchiveImage name={chapter.image} sizes="(max-width: 640px) 32vw, 360px" />
            <span className="collection-archive__chapter-copy">
              <span className="collection-archive__chapter-number">
                {en ? "Chapter" : "Capitolul"} 0{i + 1}
              </span>
              <strong>{chapter[lang].title}</strong>
              <span className="collection-archive__chapter-caption">{chapter[lang].caption}</span>
              <ArrowDown size={15} aria-hidden="true" />
            </span>
          </a>
        ))}
      </nav>

      <section
        id="editions-past"
        aria-labelledby="editions-past-title"
        className="collection-archive__room"
      >
        <RoomHeading
          chapter={chapters[0]}
          lang={lang}
          number={1}
          title={en ? "Pages from yesterday" : "File din povestea de ieri"}
          description={
            en
              ? "Four music boxes that once belonged to our collection. Their colours, engravings and stories remain in this album."
              : "Patru cutiuțe care au făcut parte din colecțiile noastre. Culorile, gravurile și poveștile lor rămân păstrate în acest album."
          }
        />
        <div className="collection-archive__album">
          {historicalBoxes.map((box, i) => (
            <article
              key={box.id}
              id={box.id}
              className="collection-archive__album-entry"
              data-archive-reveal
            >
              <figure className="collection-archive__print">
                <ArchiveImage name={box.id} alt={box.title[lang]} product />
                <figcaption>
                  {en
                    ? "Recreated from the original archive photograph"
                    : "Imagine reconstituită după fotografia originală"}
                </figcaption>
              </figure>
              <div className="collection-archive__album-copy">
                <p className="collection-archive__folio">
                  {String(i + 1).padStart(2, "0")} <span aria-hidden="true">/</span>{" "}
                  {en ? "Archive" : "Arhivă"}
                </p>
                <h3>{box.title[lang]}</h3>
                <p className="collection-archive__motif">{box.motif[lang]}</p>
                <p>{box.story[lang]}</p>
                <p>{box.detail[lang]}</p>
                <ArchiveMelodySample box={box} lang={lang} verified={archiveAudio} />
                <p className="collection-archive__archived">
                  <Clock3 size={15} aria-hidden="true" />{" "}
                  {en
                    ? "Past edition · no longer available"
                    : "Ediție trecută · nu mai este disponibilă"}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section
        id="editions-current"
        aria-labelledby="editions-current-title"
        className="collection-archive__room"
      >
        <RoomHeading
          chapter={chapters[1]}
          lang={lang}
          number={2}
          title={en ? "Stories you can hold today" : "Povești pe care le poți ține în palmă"}
          description={
            en
              ? "Discover the wooden music boxes of the current collection, each with its own image and melody. Explore their individual stories and find a meaningful gift."
              : "Descoperă cutiuțele muzicale din lemn ale colecției actuale, fiecare cu propria imagine și melodie. Explorează povestea fiecăreia și alege un dar cu semnificație."
          }
        />
        <div className="collection-archive__catalog">
          {catalogMessage ? (
            <p role="status">{catalogMessage}</p>
          ) : current.length === 0 ? (
            <p>
              {en
                ? "There are no models in the current collection at the moment."
                : "Momentan nu sunt afișate modele în colecția actuală."}
            </p>
          ) : (
            current.map((p) => <CatalogBox key={p.id} product={p} lang={lang} />)
          )}
        </div>
        <a className="collection-archive__room-link" href={storeHref("/produse")}>
          {en ? "Explore the complete catalogue" : "Explorează catalogul complet"}{" "}
          <ArrowRight size={18} aria-hidden="true" />
        </a>
      </section>

      <section
        id="editions-upcoming"
        aria-labelledby="editions-upcoming-title"
        className="collection-archive__room"
      >
        <RoomHeading
          chapter={chapters[2]}
          lang={lang}
          number={3}
          title={en ? "A new chapter is taking shape" : "Un nou capitol prinde contur"}
          description={
            en
              ? "New designs are gradually finding their place in the album. Discover the models already announced for a future collection."
              : "Noi modele își găsesc treptat locul în album. Descoperă cutiuțele anunțate pentru o colecție viitoare."
          }
        />
        <div className="collection-archive__catalog collection-archive__catalog--upcoming">
          {catalogMessage ? (
            <p role="status">{catalogMessage}</p>
          ) : upcoming.length === 0 ? (
            <p>
              {en
                ? "New editions will appear here when announced."
                : "Noile ediții vor apărea aici atunci când sunt anunțate."}
            </p>
          ) : (
            upcoming.map((p) => <CatalogBox key={p.id} product={p} lang={lang} upcoming />)
          )}
        </div>
      </section>
      <section className="collection-archive__closing" aria-labelledby="archive-questions">
        <h2 id="archive-questions">{en ? "About the collection" : "Întrebări despre colecție"}</h2>
        <div className="mx-auto grid max-w-3xl gap-3 text-left">
          <details className="rounded-xl border border-amber-200/20 bg-black/20 p-4">
            <summary>
              {en
                ? "Can I order an older edition?"
                : "Pot comanda o cutiuță muzicală din edițiile trecute?"}
            </summary>
            <p className="mt-2 text-sm leading-relaxed">
              {en
                ? "The vintage album preserves past editions. Current availability appears in the catalogue and on each product page."
                : "Albumul retro păstrează amintirea edițiilor din trecut. Disponibilitatea actuală este afișată în catalog și în fișa fiecărei cutiuțe muzicale."}
            </p>
          </details>
          <details className="rounded-xl border border-amber-200/20 bg-black/20 p-4">
            <summary>
              {en
                ? "How can I choose a boxed melody as a gift?"
                : "Cum aleg o melodie potrivită pentru cadou?"}
            </summary>
            <p className="mt-2 text-sm leading-relaxed">
              {en
                ? "Explore original product photographs and the available audio previews, or read the stories behind the designs in the journal."
                : "Explorează fotografiile produselor și mostrele audio disponibile sau citește în jurnal poveștile din spatele modelelor."}{" "}
              <a className="underline" href={storeHref("/jurnal")}>
                {en ? "Visit the journal" : "Citește Jurnalul Cutiuței"}
              </a>
              .
            </p>
          </details>
          <details className="rounded-xl border border-amber-200/20 bg-black/20 p-4">
            <summary>
              {en
                ? "Can I create my own collection piece?"
                : "Pot crea propria cutiuță de colecție?"}
            </summary>
            <p className="mt-2 text-sm leading-relaxed">
              {en
                ? "In the personalisation studio, choose the finish, melody and image from the options currently available."
                : "În atelierul de personalizare alegi finisajul, melodia și fotografia din opțiunile disponibile."}{" "}
              <a className="underline" href={storeHref("/personalizeaza")}>
                {en ? "Explore personalisation" : "Personalizează cutiuța"}
              </a>
              .
            </p>
          </details>
        </div>
      </section>
      <footer className="collection-archive__closing">
        <BookOpen size={26} aria-hidden="true" />
        <p>{en ? "The next page could be yours." : "Următoarea filă ar putea fi povestea ta."}</p>
        <a className="collection-archive__room-link" href={storeHref("/produse")}>
          {en ? "Find your music box" : "Găsește cutiuța ta"}{" "}
          <ArrowRight size={17} aria-hidden="true" />
        </a>
      </footer>
    </article>
  );
}
