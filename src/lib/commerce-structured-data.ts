import type { Product } from "@/data/products";
import { publishedGtin, publicProductOffer, productMechanismLabel } from "./commerce-seo";
export { visibleProductPrice } from "./commerce-seo";
import { productReviewSchema } from "./review-schema";
import type { ReviewList } from "./reviews";
import { shippingServices, type PublicShippingPolicy } from "./shipping-seo";
import { SITE_ORIGIN } from "./seo-head";

export const STORE_ORGANIZATION_ID = `${SITE_ORIGIN}/#organization`;
export const STORE_BRAND_ID = `${SITE_ORIGIN}/#brand`;
export const STORE_RETURN_POLICY_ID = `${SITE_ORIGIN}/retur`;
export const STORE_WEBSITE_ID = `${SITE_ORIGIN}/#website`;

export function productOffer(product: Product, url: string, shipping: PublicShippingPolicy | null) {
  const offer = publicProductOffer(product);
  if (!offer) return undefined;
  const services = shippingServices(shipping);
  return {
    "@type": "Offer",
    "@id": `${url}#offer`,
    price: String(offer.price),
    priceCurrency: offer.currency,
    availability: offer.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    itemCondition: "https://schema.org/NewCondition",
    url,
    seller: { "@id": STORE_ORGANIZATION_ID },
    hasMerchantReturnPolicy: { "@id": STORE_RETURN_POLICY_ID },
    // Reference the existing global policies using Google's documented form.
    // This preserves the order-value threshold and collection-point conditions;
    // a variable courier quote must never become a fabricated flat product rate.
    ...(services.length
      ? {
          shippingDetails: services.map((service) => ({
            "@type": "OfferShippingDetails",
            hasShippingService: { "@id": service["@id"] },
          })),
        }
      : {}),
  };
}

export function musicBoxProductSchema({
  product,
  url,
  images,
  description,
  reviews,
  extras,
  shipping,
}: {
  product: Product;
  url: string;
  images: string[];
  description: string;
  reviews: ReviewList;
  extras: Record<string, unknown>[];
  shipping: PublicShippingPolicy | null;
}) {
  // An unreleased model is an informational preview, not a merchant offer.
  // Do not emit an incomplete rich-result Product or invent a price/reviews.
  if (!publicProductOffer(product))
    return {
      "@context": "https://schema.org",
      "@type": "WebPage",
      "@id": url,
      url,
      inLanguage: "ro-RO",
      name: product.name,
      description,
      image: images,
      identifier: product.sku || undefined,
      isPartOf: { "@id": STORE_WEBSITE_ID },
      publisher: { "@id": STORE_ORGANIZATION_ID },
    };
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    inLanguage: "ro-RO",
    "@id": `${url}#product`,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    name: product.name,
    sku: product.sku || undefined,
    gtin: publishedGtin(product.gtin),
    mpn: product.mpn || undefined,
    image: images,
    description,
    keywords: product.searchTerms.join(", "),
    category: product.category,
    material: product.material,
    brand: {
      "@type": "Brand",
      ...(product.brand && product.brand !== "Cutiuța Magică" ? {} : { "@id": STORE_BRAND_ID }),
      name: product.brand || "Cutiuța Magică",
    },
    additionalProperty: [
      ...extras,
      ...(productMechanismLabel(product.mechanismType)
        ? [
            {
              "@type": "PropertyValue",
              name: "Mecanism",
              value: productMechanismLabel(product.mechanismType),
            },
          ]
        : []),
      ...(product.dimensions
        ? [{ "@type": "PropertyValue", name: "Dimensiuni", value: product.dimensions }]
        : []),
      ...(product.melody
        ? [{ "@type": "PropertyValue", name: "Melodie", value: product.melody }]
        : []),
      ...(product.limitedEdition
        ? [{ "@type": "PropertyValue", name: "Ediție", value: "Ediție limitată" }]
        : []),
    ],
    url,
    ...productReviewSchema(reviews),
    offers: productOffer(product, url, shipping),
  };
}

export function storeOrganizationSchema(policy: PublicShippingPolicy | null = null) {
  return {
    "@context": "https://schema.org",
    "@type": ["Organization", "OnlineStore"],
    "@id": STORE_ORGANIZATION_ID,
    name: "Cutiuța Magică",
    alternateName: "Cutiuta Magica",
    legalName: "DIGITAL ECOTECH SOLUTIONS S.R.L.",
    taxID: "55055976",
    url: "https://cutiutamagica.eu",
    logo: "https://cutiutamagica.eu/icon-512.png",
    brand: {
      "@type": "Brand",
      "@id": STORE_BRAND_ID,
      name: "Cutiuța Magică",
      alternateName: "Cutiuta Magica",
      logo: "https://cutiutamagica.eu/icon-512.png",
    },
    description: "Cutiuțe muzicale din lemn cu manivelă și mecanism manual.",
    email: "contact@cutiutamagica.eu",
    telephone: "+40734605742",
    address: { "@type": "PostalAddress", addressCountry: "RO" },
    areaServed: { "@type": "Country", name: "România" },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      telephone: "+40734605742",
      email: "contact@cutiutamagica.eu",
      availableLanguage: ["ro"],
      areaServed: "RO",
    },
    hasMerchantReturnPolicy: {
      "@type": "MerchantReturnPolicy",
      "@id": STORE_RETURN_POLICY_ID,
      applicableCountry: "RO",
      returnPolicyCountry: "RO",
      returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
      merchantReturnDays: 14,
      returnMethod: "https://schema.org/ReturnByMail",
      returnFees: "https://schema.org/ReturnShippingFees",
      refundType: "https://schema.org/FullRefund",
      merchantReturnLink: "https://cutiutamagica.eu/retur",
    },
    sameAs: [
      "https://www.facebook.com/profile.php?id=61590919580877",
      "https://www.instagram.com/cutiutamagicaofficial/",
      "https://www.tiktok.com/@cutiua.magic",
    ],
    ...(policy ? { hasShippingService: shippingServices(policy) } : {}),
  };
}
