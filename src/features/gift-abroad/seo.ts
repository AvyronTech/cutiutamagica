import { safeJsonLd } from "@/lib/product-discovery";
import { seoHead, SITE_ORIGIN } from "@/lib/seo-head";
import { isEnglishStore } from "@/i18n/storefront";
const PATH = "/cadouri-din-strainatate";
const EN_PATH = "/en/send-a-gift-to-romania";
const metadata = {
  ro: {
    title: "Trimite un cadou în România din străinătate | Cutiuța Magică",
    description:
      "Trimite din străinătate un cadou unic în România: cutiuță muzicală cu melodie, fotografie personalizată, felicitare și parfum. Plată online, livrare rapidă prin curier sau easybox.",
  },
  en: {
    title: "Send a unique gift to Romania from abroad | Cutiuța Magică",
    description:
      "Send a wooden music box gift to Romania from abroad. Choose a melody, personal photograph, greeting card and atelier fragrance. Secure card payment and fast courier or locker delivery.",
  },
};
export function diasporaHead() {
  const en = isEnglishStore(),
    meta = metadata[en ? "en" : "ro"],
    path = en ? EN_PATH : PATH;
  const url = SITE_ORIGIN + path;
  const head = seoHead({
    ...meta,
    path,
    image: en
      ? "/partajare/en-send-a-gift-to-romania.jpg"
      : "/partajare/cadouri-din-strainatate.jpg",
    imageAlt: en
      ? "You Are My Sunshine music box, wrapped present and a handwritten letter"
      : "Cutiuța muzicală You Are My Sunshine lângă un dar și o scrisoare",
    robots: "noindex, follow",
  });
  return {
    ...head,
    links: [
      ...head.links,
      { rel: "alternate", hrefLang: "ro", href: SITE_ORIGIN + PATH },
      { rel: "alternate", hrefLang: "en", href: SITE_ORIGIN + EN_PATH },
      { rel: "alternate", hrefLang: "x-default", href: SITE_ORIGIN + PATH },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: safeJsonLd({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebPage",
              "@id": url + "#webpage",
              url,
              name: meta.title,
              description: meta.description,
              inLanguage: en ? "en-GB" : "ro-RO",
              isPartOf: { "@id": SITE_ORIGIN + "/#website" },
              breadcrumb: { "@id": url + "#breadcrumb" },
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
                  name: en ? "Send a gift to Romania" : "Cadouri din străinătate",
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
