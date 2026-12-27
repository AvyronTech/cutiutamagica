import { historicalBoxes } from "./model";
import { safeJsonLd } from "@/lib/product-discovery";
import { seoHead, SITE_ORIGIN } from "@/lib/seo-head";
import { isEnglishStore } from "@/i18n/storefront";

export const ARCHIVE_RO = "/arhiva-colectiilor";
export const ARCHIVE_EN = "/en/collection-archive";
const metadata = {
  ro: {
    title: "Arhiva colecțiilor de cutiuțe muzicale | Cutiuța Magică",
    description:
      "Recunoști cutiuța după capac sau melodie? Compară edițiile trecute cu modelele actuale și verifică ce cutiuțe muzicale din lemn se pot comanda.",
    imageAlt: "Album vechi din piele într-o galerie a colecțiilor Cutiuța Magică",
  },
  en: {
    title: "Music box collection archive | Cutiuța Magică",
    description:
      "Recognise a music box from its lid or melody? Compare past editions with current designs and check which wooden music boxes are available to order.",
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
              "@type": "CollectionPage",
              "@id": url + "#webpage",
              url,
              name: meta.title,
              description: meta.description,
              inLanguage: en ? "en-GB" : "ro-RO",
              isPartOf: { "@id": SITE_ORIGIN + "/#website" },
              breadcrumb: { "@id": url + "#breadcrumb" },
              mainEntity: {
                "@type": "ItemList",
                name: en ? "Past music box editions" : "Ediții anterioare de cutiuțe muzicale",
                itemListElement: historicalBoxes.map((box, i) => ({
                  "@type": "ListItem",
                  position: i + 1,
                  name: box.title[en ? "en" : "ro"],
                })),
              },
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
