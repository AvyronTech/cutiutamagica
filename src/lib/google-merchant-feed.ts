import type { CatalogProduct } from "@/server/db/catalog.repository";
import { publishedGtin, publicProductOffer } from "@/lib/commerce-seo";

const STORE_URL = "https://cutiutamagica.eu";
const STORE_NAME = "Cutiuța Magică";

const xml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const text = (value: string) => value.replace(/\s+/g, " ").trim();

function absoluteUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value, STORE_URL);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

const tag = (name: string, value: string | null | undefined) =>
  value ? `<g:${name}>${xml(value)}</g:${name}>` : "";

export function merchantProducts(products: CatalogProduct[]) {
  return products.filter(
    (product) => publicProductOffer(product) !== undefined && absoluteUrl(product.imageUrl),
  );
}

export function renderGoogleMerchantFeed(products: CatalogProduct[]): string {
  const items = merchantProducts(products)
    .map((product) => {
      const offer = publicProductOffer(product)!;
      const productUrl = offer.url;
      const primaryImage = absoluteUrl(product.imageUrl)!;
      const additionalImages = [
        ...new Set(
          product.gallery
            .map((entry) => absoluteUrl(entry.src))
            .filter((value): value is string => Boolean(value && value !== primaryImage)),
        ),
      ].slice(0, 10);
      const description = text(
        product.seoDescription ||
          product.description ||
          product.shortDescription ||
          product.tagline,
      ).slice(0, 5_000);
      const gtin = publishedGtin(product.gtin);
      const hasManufacturerIdentifier = Boolean(gtin || product.mpn);
      const hasSalePrice =
        product.originalPrice != null &&
        Number.isFinite(product.originalPrice) &&
        product.originalPrice > offer.price;
      const currency = offer.currency;
      // This launch's catalog copy was prepared with generative assistance and reviewed against
      // the supplied product references. Keep the standard fields for other feed consumers.
      const generatedCopy = product.slug === "falling-in-love";
      const structured = (field: "title" | "description", value: string) =>
        `<g:structured_${field}><g:digital_source_type>trained_algorithmic_media</g:digital_source_type><g:content>${xml(value)}</g:content></g:structured_${field}>`;

      return [
        "<item>",
        `<title>${xml(text(product.name).slice(0, 150))}</title>`,
        `<link>${xml(productUrl)}</link>`,
        tag("id", offer.id),
        tag("title", text(product.name).slice(0, 150)),
        tag("description", description),
        generatedCopy ? structured("title", text(product.name).slice(0, 150)) : "",
        generatedCopy ? structured("description", description) : "",
        tag("link", productUrl),
        tag("canonical_link", productUrl),
        tag("image_link", primaryImage),
        ...additionalImages.map((image) => tag("additional_image_link", image)),
        tag("condition", "new"),
        tag("availability", offer.inStock ? "in_stock" : "out_of_stock"),
        tag(
          "price",
          `${(hasSalePrice ? product.originalPrice! : offer.price).toFixed(2)} ${currency}`,
        ),
        hasSalePrice ? tag("sale_price", `${offer.price.toFixed(2)} ${currency}`) : "",
        tag("brand", product.brand || STORE_NAME),
        tag("gtin", gtin),
        tag("mpn", product.mpn),
        !hasManufacturerIdentifier ? tag("identifier_exists", "no") : "",
        tag("product_type", `Cadouri > Cutiuțe muzicale > ${product.category}`),
        "</item>",
      ]
        .filter(Boolean)
        .join("");
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">\n<channel>\n<title>${STORE_NAME}</title>\n<link>${STORE_URL}</link>\n<description>Oferte publice în magazinul online Cutiuța Magică</description>\n${items}\n</channel>\n</rss>`;
}
