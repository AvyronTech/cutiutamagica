import { createFileRoute, notFound } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import styles from "@/components/site/editorial-articles.css?url";
import { EditorialCards } from "@/components/site/EditorialCards";
import {
  EDITORIAL_AUTHOR,
  EDITORIAL_PUBLISHED,
  editorialArticles,
  editorialArticlePath,
  editorialImage,
  findEditorialArticle,
} from "@/data/editorial-articles";
import { JOURNAL_ARCHIVE_STORY_SLUG } from "@/features/journal/paths";
import { JournalShare } from "@/features/journal/components/JournalShare";
import { JournalComments } from "@/features/journal/components/JournalComments";
import { JournalRelatedCarousel } from "@/features/journal/components/JournalRelatedCarousel";
import { latestJournalArticles, JOURNAL_MAX_RELATED } from "@/features/journal/logic";
import journalStyles from "@/features/journal/journal.css?url";
import { SITE_ORIGIN, seoHead } from "@/lib/seo-head";
import { safeJsonLd } from "@/lib/product-discovery";

export const Route = createFileRoute("/articole/$slug")({
  loader: ({ params }) => {
    const article = findEditorialArticle(params.slug);
    if (!article) throw notFound();
    return article;
  },
  head: ({ loaderData: article }) => {
    if (!article) return {};
    const path = editorialArticlePath(article.slug);
    const url = SITE_ORIGIN + path;
    const journalStory = article.slug === JOURNAL_ARCHIVE_STORY_SLUG;
    const seo = seoHead({
      title: article.title + " | Cutiuța Magică",
      description: article.description,
      path,
      image: editorialImage(article),
      imageAlt: article.imageAlt,
      type: "article",
    });
    return {
      ...seo,
      meta: [
        ...seo.meta,
        { property: "og:image:type", content: "image/jpeg" },
        { property: "og:image:width", content: "1600" },
        { property: "og:image:height", content: "900" },
        { property: "article:published_time", content: EDITORIAL_PUBLISHED },
        { property: "article:modified_time", content: EDITORIAL_PUBLISHED },
        { property: "article:section", content: article.category },
        { name: "author", content: EDITORIAL_AUTHOR },
      ],
      scripts: [
        {
          type: "application/ld+json",
          children: safeJsonLd({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "Article",
                "@id": url + "#article",
                headline: article.title,
                description: article.description,
                mainEntityOfPage: { "@type": "WebPage", "@id": url },
                image: ["-1600.jpg", "-4x3.jpg", "-square.jpg"].map(
                  (suffix) => SITE_ORIGIN + article.image + suffix,
                ),
                inLanguage: "ro-RO",
                datePublished: EDITORIAL_PUBLISHED,
                dateModified: EDITORIAL_PUBLISHED,
                articleSection: article.category,
                author: {
                  "@type": "Organization",
                  name: EDITORIAL_AUTHOR,
                  url: SITE_ORIGIN + "/despre-noi",
                },
                publisher: {
                  "@type": "Organization",
                  name: "Cutiuța Magică",
                  url: SITE_ORIGIN,
                  logo: { "@type": "ImageObject", url: SITE_ORIGIN + "/icon-512.png" },
                },
              },
              {
                "@type": "BreadcrumbList",
                itemListElement: [
                  { "@type": "ListItem", position: 1, name: "Acasă", item: SITE_ORIGIN },
                  {
                    "@type": "ListItem",
                    position: 2,
                    name: journalStory ? "Jurnalul Cutiuței" : "Ghiduri",
                    item: SITE_ORIGIN + (journalStory ? "/jurnal" : "/ghid-cadouri-personalizate"),
                  },
                  { "@type": "ListItem", position: 3, name: article.title, item: url },
                ],
              },
            ],
          }),
        },
      ],
    };
  },
  component: EditorialArticlePage,
});

function EditorialArticlePage() {
  const article = Route.useLoaderData();
  const related = editorialArticles.filter((item) => item.slug !== article.slug);
  const journalStory = article.slug === JOURNAL_ARCHIVE_STORY_SLUG;
  return (
    <>
      <link rel="stylesheet" href={styles} precedence="editorial-articles" />
      {journalStory && <link rel="stylesheet" href={journalStyles} precedence="journal" />}
      <div className="editorial-page" data-journal-archive={journalStory || undefined}>
        <article className="editorial-article">
          <header className="editorial-article__header">
            <p className="editorial-kicker">{article.category}</p>
            <h1>{article.title}</h1>
            <p className="editorial-article__deck">{article.description}</p>
            <p className="editorial-byline">
              {EDITORIAL_AUTHOR}
              <span aria-hidden>·</span>
              <time dateTime={EDITORIAL_PUBLISHED}>17 decembrie 2026</time>
            </p>
          </header>
          <figure className="editorial-article__cover">
            <img
              src={editorialImage(article)}
              srcSet={article.image + "-800.jpg 800w, " + editorialImage(article) + " 1600w"}
              sizes="(max-width: 1120px) 100vw, 1120px"
              width={1600}
              height={900}
              alt={article.imageAlt}
              fetchPriority="high"
              decoding="async"
            />
            <figcaption>Imagine editorială ilustrativă</figcaption>
          </figure>
          <div className="editorial-article__body">
            <p className="editorial-article__intro">{article.intro}</p>
            {article.sections.map((section) => (
              <section key={section.title}>
                <h2>{section.title}</h2>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </section>
            ))}
            <p className="editorial-article__takeaway">{article.takeaway}</p>
            <aside className="editorial-article__links" aria-label="Resurse din atelier">
              {article.links.map((link) => (
                <a key={link.href} href={link.href}>
                  <span>
                    <strong>{link.label}</strong>
                    <span>{link.description}</span>
                  </span>
                  <ArrowUpRight size={21} aria-hidden />
                </a>
              ))}
            </aside>
            {journalStory && (
              <div className="journal editorial-archive-share">
                <JournalComments
                  articleId={article.slug}
                  articlePath={editorialArticlePath(article.slug)}
                  lang="ro"
                />
                <JournalShare
                  lang="ro"
                  title={article.title}
                  text={article.description}
                  url={`${SITE_ORIGIN}${editorialArticlePath(article.slug)}`}
                  image={editorialImage(article)}
                />
              </div>
            )}
          </div>
        </article>
        {journalStory ? (
          <div className="journal">
            <JournalRelatedCarousel
              articles={latestJournalArticles().slice(0, JOURNAL_MAX_RELATED)}
              lang="ro"
            />
          </div>
        ) : (
          <section className="editorial-related" aria-labelledby="editorial-related-title">
            <h2 id="editorial-related-title">Alte povești de citit</h2>
            <EditorialCards articles={related} />
          </section>
        )}
      </div>
    </>
  );
}
