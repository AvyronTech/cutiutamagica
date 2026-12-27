import { safeJsonLd } from "@/lib/product-discovery";
import { seoHead, SITE_ORIGIN } from "@/lib/seo-head";
import { isEnglishStore } from "@/i18n/storefront";
const PATH = "/cadouri-din-strainatate";
const EN_PATH = "/en/send-a-gift-to-romania";
const metadata = {
  ro: {
    title: "Trimite un cadou în România din străinătate | Cutiuța Magică",
    description:
      "Comandă din străinătate o cutiuță muzicală și plătește online. Verifică livrarea în România la adresă, la SAMEDAY easybox sau la FANbox.",
  },
  en: {
    title: "Send a music box gift to Romania from abroad | Cutiuța Magică",
    description:
      "Order from abroad and pay online. Choose a wooden music box, add a card and check courier or locker delivery to your recipient in Romania.",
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
