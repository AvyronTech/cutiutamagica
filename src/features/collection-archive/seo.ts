import { safeJsonLd } from "@/lib/product-discovery";
import { seoHead, SITE_ORIGIN } from "@/lib/seo-head";
import { isEnglishStore } from "@/i18n/storefront";

export const ARCHIVE_RO = "/arhiva-colectiilor";
export const ARCHIVE_EN = "/en/collection-archive";
const metadata = {
  ro: {
    title: "Arhiva colecțiilor de cutiuțe muzicale | Cutiuța Magică",
    description:
      "Răsfoiește albumul cutiuțelor muzicale din lemn: ediții trecute, modele de colecție disponibile și cutiuțe inspirate de filme, povești și sărbători, aflate în pregătire.",
    imageAlt: "Album vechi din piele într-o galerie a colecțiilor Cutiuța Magică",
  },
  en: {
    title: "Music box collection archive | Cutiuța Magică",
    description:
      "Explore the wooden music box collection archive: past editions, music boxes available today, and upcoming designs inspired by films, stories and festive traditions.",
    imageAlt: "A vintage leather album in the Cutiuța Magică collection gallery",
  },
};
export function archiveHead() {
  const en = isEnglishStore();
  const path = en ? ARCHIVE_EN : ARCHIVE_RO;
  const meta = metadata[en ? "en" : "ro"];
  const url = SITE_ORIGIN + path;
  const head = seoHead({
    ...meta,
    path,
    image: en ? "/partajare/en-collection-archive.jpg" : "/partajare/arhiva-colectiilor.jpg",
    robots: "noindex, follow",
  });
  return {
    ...head,
    links: [
      ...head.links,
      { rel: "alternate", hrefLang: "ro", href: SITE_ORIGIN + ARCHIVE_RO },
      { rel: "alternate", hrefLang: "en", href: SITE_ORIGIN + ARCHIVE_EN },
      { rel: "alternate", hrefLang: "x-default", href: SITE_ORIGIN + ARCHIVE_RO },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: safeJsonLd({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "CollectionPage",
              "@id": url + "#webpage",
              url,
              name: meta.title,
              description: meta.description,
              inLanguage: en ? "en-GB" : "ro-RO",
              isPartOf: { "@id": SITE_ORIGIN + "/#website" },
              breadcrumb: { "@id": url + "#breadcrumb" },
              primaryImageOfPage: {
                "@type": "ImageObject",
                url: SITE_ORIGIN + "/arhiva/hero-1600.webp",
              },
            },
            {
              "@type": "BreadcrumbList",
              "@id": url + "#breadcrumb",
              itemListElement: [
                {
                  "@type": "ListItem",
                  position: 1,
                  name: en ? "Home" : "Acasă",
                  item: SITE_ORIGIN + (en ? "/en" : "/"),
                },
                {
                  "@type": "ListItem",
                  position: 2,
                  name: en ? "Collection archive" : "Arhiva colecțiilor",
                  item: url,
                },
              ],
            },
          ],
        }),
      },
    ],
  };
}
