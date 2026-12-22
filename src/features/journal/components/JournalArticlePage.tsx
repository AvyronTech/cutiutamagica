import { ArrowRight, ChevronRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { type Product, isAvailable } from "@/data/products";
import { ProductPrice } from "@/components/site/ProductPrice";
import { PreviousPageLink } from "@/components/site/PreviousPageLink";
import { SITE_ORIGIN } from "@/lib/seo-head";
import { journalCtaCopy, journalCtaHref } from "../cta";
import { journalUi } from "../content";
import { journalAuthorName } from "../seo";
import {
  formatJournalDate,
  journalHeadings,
  journalArticlePath,
  journalReadingMinutes,
  journalTheme,
  relatedJournalArticles,
} from "../logic";
import type { JournalArticle, JournalBlock, JournalLang } from "../types";
import { JournalCard } from "./JournalCard";
import { JournalCtaLink, JournalIndexLink } from "./JournalLinks";
import { JournalPicture } from "./JournalPicture";
import { JournalShare } from "./JournalShare";
import { JournalShell } from "./JournalShell";
import { ReadingProgress } from "./ReadingProgress";
import { SizeDiagram } from "./SizeDiagram";

function Block({
  block,
  lang,
  product,
}: {
  block: JournalBlock;
  lang: JournalLang;
  product?: Product | null;
}) {
  const ui = journalUi[lang];
  switch (block.type) {
    case "h2":
      return (
        <h2 id={block.id} tabIndex={-1}>
          {block.text}
        </h2>
      );
    case "p":
      return <p>{block.text}</p>;
    case "list":
      return (
        <ul className="journal-list">
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );
    case "note":
      return <p className="journal-note">{block.text}</p>;
    case "figure":
      return (
        <figure className="journal-figure j-reveal">
          <JournalPicture
            image={block.image}
            alt={block.alt}
            sizes="(max-width: 767px) 92vw, 680px"
          />
          <figcaption>{block.caption}</figcaption>
        </figure>
      );
    case "facts":
      return (
        <dl className="journal-facts j-reveal">
          {block.items.map((item) => (
            <div key={item.label}>
              <dt>{item.label}</dt>
              <dd>
                {product?.melody && ["Melodie", "Tune"].includes(item.label)
                  ? product.melody
                  : item.value}
              </dd>
            </div>
          ))}
        </dl>
      );
    case "size":
      return (
        <figure className="journal-figure journal-figure--diagram j-reveal">
          <SizeDiagram
            width={block.width}
            depth={block.depth}
            height={block.height}
            labels={{ width: ui.sizeWidth, depth: ui.sizeDepth, height: ui.sizeHeight }}
            alt={ui.sizeAlt(block.width, block.depth, block.height)}
          />
          <figcaption>{block.caption}</figcaption>
        </figure>
      );
  }
}

export function JournalArticlePage({
  lang,
  article,
  product,
  articles,
  canEdit = false,
}: {
  lang: JournalLang;
  articles?: JournalArticle[];
  canEdit?: boolean;
  article: JournalArticle;
  product?: Product | null;
}) {
  const ui = journalUi[lang];
  const copy = article.copy[lang];
  const theme = journalTheme(article.theme).copy[lang];
  const headings = journalHeadings(copy);
  const related = relatedJournalArticles(article, articles);
  const portrait = article.hero.height > article.hero.width;
  const ctaHref = journalCtaHref(article.cta, lang, product ? [{ slug: product.id }] : []);
  const ctaCopy = journalCtaCopy(copy.cta, lang, Boolean(product && !isAvailable(product)));
  return (
    <JournalShell lang={lang} tone={article.tone}>
      <ReadingProgress targetId="journal-article" label={ui.minutes(journalReadingMinutes(copy))} />
      <article id="journal-article" className="journal-article">
        <header className="journal-article__hero" data-shape={portrait ? "portrait" : "wide"}>
          <div className="journal-hero__light" aria-hidden />
          <div className="journal-article__back">
            <PreviousPageLink fallbackTo="/jurnal" fallbackLabel="Înapoi la jurnal" />
          </div>
          <div className="journal-article__head">
            <nav className="journal-crumbs" aria-label={ui.breadcrumb}>
              <ol>
                <li>
                  <Link to="/">{ui.shop}</Link>
                  <ChevronRight size={14} aria-hidden />
                </li>
                <li>
                  <JournalIndexLink lang={lang}>{ui.journal}</JournalIndexLink>
                  <ChevronRight size={14} aria-hidden />
                </li>
                <li aria-current="page" className="journal-crumbs__current">
                  {copy.title}
                </li>
              </ol>
            </nav>
            <p className="journal-eyebrow">{theme.name}</p>
            <h1>{copy.title}</h1>
            <p className="journal-article__deck">{copy.intro}</p>
            <p className="journal-meta journal-meta--light">
              <span>{journalAuthorName(lang)}</span>
              <span aria-hidden>·</span>
              <span className="sr-only">{ui.published} </span>
              <time dateTime={article.published}>{formatJournalDate(article.published, lang)}</time>
              <span aria-hidden>·</span>
              <span>{ui.minutes(journalReadingMinutes(copy))}</span>
            </p>
          </div>
          <figure className="journal-article__cover">
            <JournalPicture
              image={article.hero}
              alt={copy.heroAlt}
              sizes="(max-width: 899px) 92vw, 860px"
              priority
            />
            <figcaption>{copy.heroCaption}</figcaption>
          </figure>
        </header>

        <div className="journal-article__body">
          {article.toc && headings.length > 2 && (
            <nav className="journal-toc" aria-labelledby="journal-toc-title">
              <h2 id="journal-toc-title">{ui.contents}</h2>
              <ol>
                {headings.map((heading) => (
                  <li key={heading.id}>
                    <a href={`#${heading.id}`}>{heading.text}</a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          <div className="journal-prose">
            {copy.body.map((block, index) => (
              <Block key={index} block={block} lang={lang} product={product} />
            ))}
          </div>
          {article.sources?.length ? (
            <section
              className="journal-sources"
              aria-label={lang === "ro" ? "Surse editoriale" : "Editorial sources"}
            >
              <h2>{lang === "ro" ? "Surse pentru poveste" : "Sources for this story"}</h2>
              <ul>
                {article.sources.map((source) => (
                  <li key={source.url}>
                    <a href={source.url} target="_blank" rel="noopener noreferrer">
                      {source.label} ↗
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <div className="journal-article__links">
            <a
              href={
                lang === "ro"
                  ? `/en/journal/${article.copy.en.slug}`
                  : `/jurnal/${article.copy.ro.slug}`
              }
            >
              {lang === "ro" ? "Read in English" : "Citește în română"}
            </a>
            {canEdit && (
              <a href="/admin/experiences#journal-editor">
                {lang === "ro" ? "Administrează Jurnalul" : "Manage Journal"}
              </a>
            )}
          </div>
          <JournalShare
            key={`${article.id}:${lang}`}
            lang={lang}
            title={copy.title}
            text={copy.shareText}
            url={`${SITE_ORIGIN}${journalArticlePath(article, lang)}`}
            image={article.shareImage}
          />
        </div>
      </article>

      {related.length > 0 && (
        <section
          className="journal-section journal-related"
          aria-labelledby="journal-related-title"
        >
          <header className="journal-section__head">
            <h2 id="journal-related-title">{ui.related}</h2>
          </header>
          <div className="journal-related__grid">
            {related.map((entry) => (
              <JournalCard
                key={entry.id}
                lang={lang}
                article={entry}
                sizes="(max-width: 767px) 92vw, 460px"
              />
            ))}
          </div>
        </section>
      )}
      {ctaHref && (
        <aside className="journal-cta" aria-labelledby="journal-cta-title">
          <div className="journal-cta__inner">
            <p className="journal-eyebrow">{ctaCopy.eyebrow}</p>
            <h2 id="journal-cta-title">{ctaCopy.title}</h2>
            <p>{ctaCopy.text}</p>
            {product && (
              <div className="journal-live-product">
                <img
                  src={product.image}
                  width={96}
                  height={96}
                  alt={ctaCopy.title}
                  loading="lazy"
                  decoding="async"
                />
                <div>
                  <p>
                    {isAvailable(product)
                      ? lang === "ro"
                        ? "Disponibilă"
                        : "Available"
                      : lang === "ro"
                        ? "Vezi disponibilitatea"
                        : "Check availability"}
                  </p>
                  {typeof product.price === "number" &&
                    product.price > 0 &&
                    isAvailable(product) && (
                      <ProductPrice
                        product={product}
                        size="compact"
                        showSavings={false}
                        showQuantityLabel={false}
                      />
                    )}
                </div>
              </div>
            )}
            <JournalCtaLink href={ctaHref} className="journal-button">
              <span>{ctaCopy.label}</span>
              <ArrowRight size={17} aria-hidden />
            </JournalCtaLink>
          </div>
        </aside>
      )}
    </JournalShell>
  );
}

export function JournalNotFound({ lang }: { lang: JournalLang }) {
  const ui = journalUi[lang];
  return (
    <JournalShell lang={lang}>
      <section className="journal-missing">
        <p className="journal-eyebrow journal-eyebrow--ink">{ui.journal}</p>
        <h1>{ui.notFoundTitle}</h1>
        <p>{ui.notFoundText}</p>
        <JournalIndexLink lang={lang} className="journal-button">
          <span>{ui.backToJournal}</span>
        </JournalIndexLink>
      </section>
    </JournalShell>
  );
}
