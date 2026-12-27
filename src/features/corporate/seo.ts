import { seoHead, SITE_ORIGIN } from "@/lib/seo-head";
import { isEnglishStore } from "@/i18n/storefront";
import { safeJsonLd } from "@/lib/product-discovery";
export const CORPORATE_RO = "/cadouri-corporate";
export const CORPORATE_EN = "/en/corporate-gifts";
export function corporateHead() {
  const en = isEnglishStore(),
    path = en ? CORPORATE_EN : CORPORATE_RO,
    url = SITE_ORIGIN + path;
  const title = en
    ? "Personalised corporate music box gifts | Cutiuța Magică"
    : "Cadouri corporate personalizate cu logo și melodie | Cutiuța Magică";
  const description = en
    ? "Wooden music boxes with your company logo and names, RON 149 each. Free delivery in Romania for 10 or more boxes and 10% off orders of 20 or more."
    : "Cadouri corporate pentru echipă și parteneri. Cutiuțe muzicale cu logo și nume, 149 lei/bucată. Livrare gratuită de la 10 bucăți și 10% reducere de la 20.";
  return {
    ...seoHead({
      title,
      description,
      path,
      image: "/partajare/cadouri-corporate.jpg",
      imageAlt: en
        ? "Personalised wooden music boxes in a high-rise office"
        : "Cutiuțe muzicale personalizate într-un birou modern deasupra orașului",
    }),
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
              name: title,
              description,
              inLanguage: en ? "en-GB" : "ro-RO",
              isPartOf: { "@id": SITE_ORIGIN + "/#website" },
              breadcrumb: { "@id": url + "#breadcrumb" },
              primaryImageOfPage: {
                "@type": "ImageObject",
                url:
                  SITE_ORIGIN +
                  "/partajare/" +
                  (en ? "en-corporate-gifts.jpg" : "cadouri-corporate.jpg"),
              },
              about: {
                "@type": "Service",
                name: en
                  ? "Personalised corporate music box gifts"
                  : "Cadouri corporate personalizate",
                serviceType: en ? "Corporate gifting" : "Cadouri B2B",
                areaServed: { "@type": "Country", name: "Romania" },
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
                  name: en ? "Corporate gifts" : "Cadouri corporate",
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
