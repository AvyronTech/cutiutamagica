import { EDITORIAL_AUTHOR } from "@/data/editorial-articles";
import { SITE_ORIGIN } from "@/lib/seo-head";
import { safeJsonLd } from "@/lib/product-discovery";
import { journalThemes, journalUi, journalArticles } from "./content";
import { JOURNAL_SHARE_IMAGE } from "./media";
import {
  JOURNAL_INDEX_PATH,
  journalArticlePath,
  journalWordCount,
  latestJournalArticles,
  otherJournalLang,
} from "./logic";
import type { JournalArticle, JournalLang } from "./types";

/** Public editorial documents are indexable on the production Worker. */
export const JOURNAL_ROBOTS = "index, follow, max-image-preview:large";

const LOCALE: Record<JournalLang, string> = { ro: "ro_RO", en: "en_GB" };
const IN_LANGUAGE: Record<JournalLang, string> = { ro: "ro-RO", en: "en-GB" };

const INDEX_META: Record<JournalLang, { title: string; description: string; imageAlt: string }> = {
  ro: {
    title: "Jurnalul Cutiuței: povești și melodii | Cutiuța Magică",
    description:
      "Descoperă poveștile cutiuțelor muzicale, semnificația melodiilor, universurile de film și detaliile din atelierul Cutiuței Magice.",
    imageAlt: "Un jurnal deschis, o cutiuță muzicală din lemn și o lampă aurie",
  },
  en: {
    title: "The Cutiuța Journal: music box stories and melodies | Cutiuța Magică",
    description:
      "Discover the stories behind music boxes, the meaning of their melodies, beloved film worlds and details from the Cutiuța Magică workshop.",
    imageAlt: "An open journal, a wooden music box and a warm golden lamp",
  },
};

const absolute = (path: string) => SITE_ORIGIN + path;

function baseHead({
  lang,
  title,
  description,
  path,
  alternatePath,
  image,
  imageAlt,
  type,
}: {
  lang: JournalLang;
  title: string;
  description: string;
  path: string;
  alternatePath: string;
  image: string;
  imageAlt: string;
  type: "website" | "article";
}) {
  const url = absolute(path);
  const other = otherJournalLang(lang);
  const paths: Record<JournalLang, string> =
    lang === "ro" ? { ro: path, en: alternatePath } : { ro: alternatePath, en: path };
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { name: "robots", content: JOURNAL_ROBOTS },
      { property: "og:locale", content: LOCALE[lang] },
      { property: "og:locale:alternate", content: LOCALE[other] },
      { property: "og:site_name", content: "Cutiuța Magică" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: url },
      { property: "og:type", content: type },
      { property: "og:image", content: absolute(image) },
      { property: "og:image:secure_url", content: absolute(image) },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: imageAlt },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: absolute(image) },
      { name: "twitter:image:alt", content: imageAlt },
    ],
    links: [
      { rel: "canonical", href: url },
      { rel: "alternate", hrefLang: "ro", href: absolute(paths.ro) },
      { rel: "alternate", hrefLang: "en", href: absolute(paths.en) },
      { rel: "alternate", hrefLang: "x-default", href: absolute(paths.ro) },
    ],
  };
}

const publisher = {
  "@type": "Organization",
  "@id": `${SITE_ORIGIN}/#organization`,
  name: "Cutiuța Magică",
  url: SITE_ORIGIN,
  logo: { "@type": "ImageObject", url: `${SITE_ORIGIN}/icon-512.png` },
};

export function journalIndexHead(lang: JournalLang, articles = journalArticles) {
  const path = JOURNAL_INDEX_PATH[lang];
  const meta = INDEX_META[lang];
  const ui = journalUi[lang];
  const head = baseHead({
    lang,
    ...meta,
    path,
    alternatePath: JOURNAL_INDEX_PATH[otherJournalLang(lang)],
    image: JOURNAL_SHARE_IMAGE,
    type: "website",
  });
  return {
    ...head,
    scripts: [
      {
        type: "application/ld+json",
        children: safeJsonLd({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Blog",
              "@id": `${absolute(path)}#blog`,
              name: ui.journal,
              description: meta.description,
              url: absolute(path),
              inLanguage: IN_LANGUAGE[lang],
              publisher,
              image: absolute(JOURNAL_SHARE_IMAGE),
              blogPost: latestJournalArticles(articles).map((article) => ({
                "@type": "BlogPosting",
                headline: article.copy[lang].title,
                url: absolute(journalArticlePath(article, lang)),
                datePublished: article.published,
                dateModified: article.modified ?? article.published,
              })),
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                {
                  "@type": "ListItem",
                  position: 1,
                  name: ui.shop,
                  item: absolute(lang === "en" ? "/en" : "/"),
                },
                { "@type": "ListItem", position: 2, name: ui.journal, item: absolute(path) },
              ],
            },
          ],
        }),
      },
    ],
  };
}

export function journalAuthorName(lang: JournalLang) {
  return lang === "ro" ? EDITORIAL_AUTHOR : "Cutiuța Magică editorial team";
}

export function journalArticleHead(article: JournalArticle, lang: JournalLang) {
  const copy = article.copy[lang];
  const ui = journalUi[lang];
  const path = journalArticlePath(article, lang);
  const url = absolute(path);
  const theme = journalThemes.find((entry) => entry.id === article.theme);
  const section = theme?.copy[lang].name;
  const head = baseHead({
    lang,
    title: copy.seoTitle,
    description: copy.description,
    path,
    alternatePath: journalArticlePath(article, otherJournalLang(lang)),
    image: article.shareImage,
    imageAlt: copy.heroAlt,
    type: "article",
  });
  return {
    ...head,
    meta: [
      ...head.meta,
      { property: "article:published_time", content: article.published },
      { property: "article:modified_time", content: article.modified ?? article.published },
      ...(section ? [{ property: "article:section", content: section }] : []),
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: safeJsonLd({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "BlogPosting",
              "@id": `${url}#article`,
              headline: copy.title,
              description: copy.description,
              mainEntityOfPage: { "@type": "WebPage", "@id": url },
              image: [absolute(article.hero.src), absolute(article.shareImage)],
              isPartOf: { "@id": `${absolute(JOURNAL_INDEX_PATH[lang])}#blog` },
              wordCount: journalWordCount(copy),
              inLanguage: IN_LANGUAGE[lang],
              datePublished: article.published,
              dateModified: article.modified ?? article.published,
              ...(section ? { articleSection: section } : {}),
              author: {
                "@type": "Organization",
                name: journalAuthorName(lang),
                url: `${SITE_ORIGIN}/despre-noi`,
              },
              publisher,
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                {
                  "@type": "ListItem",
                  position: 1,
                  name: ui.shop,
                  item: absolute(lang === "en" ? "/en" : "/"),
                },
                {
                  "@type": "ListItem",
                  position: 2,
                  name: ui.journal,
                  item: absolute(JOURNAL_INDEX_PATH[lang]),
                },
                { "@type": "ListItem", position: 3, name: copy.title, item: url },
              ],
            },
          ],
        }),
      },
    ],
  };
}

export function journalFallbackHead(lang: JournalLang) {
  return {
    meta: [
      { title: journalUi[lang].notFoundTitle },
      { name: "robots", content: "noindex, nofollow" },
    ],
  };
}
