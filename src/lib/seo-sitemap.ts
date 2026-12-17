import { englishPaths, languageAlternates, languagePair } from "./store-languages";
import type { CatalogProduct } from "@/server/db/catalog.repository";
import {
  DISCOVERY_UPDATED,
  GIFT_HUB_IMAGE,
  GIFT_HUB_UPDATED,
  giftGuides,
} from "@/data/gift-guides";
import {
  EDITORIAL_PUBLISHED,
  editorialArticlePath,
  editorialArticles,
  editorialImage,
} from "@/data/editorial-articles";
import { productPath } from "@/lib/product-url";
const base = "https://cutiutamagica.eu";
const PRODUCT_EXPERIENCE_UPDATED = "2026-12-14";
const CATALOG_UPDATED = "2026-12-15";
const HOME_UPDATED = "2026-12-16";
export type SitemapProduct = Pick<CatalogProduct, "slug" | "updatedAt" | "imageUrl" | "gallery">;
const xml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
function date(value: string): string | undefined {
  const day = value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)) ? day : undefined;
}
export function sitemapEntries(products: SitemapProduct[]) {
  const productImages = new Map(products.map((product) => [product.slug, product.imageUrl]));
  const productDates = new Map(products.map((product) => [product.slug, date(product.updatedAt)]));
  const later = (baseline: string, candidates: (string | undefined)[]) =>
    candidates
      .filter((value): value is string => Boolean(value))
      .reduce((latest, value) => (value > latest ? value : latest), baseline);
  const catalogDate = products
    .map((p) => date(p.updatedAt))
    .filter((v): v is string => !!v)
    .sort()
    .at(-1);
  const entries: Array<{ path: string; lastmod?: string; images?: string[] }> = [
    {
      path: "/",
      lastmod: catalogDate && catalogDate > HOME_UPDATED ? catalogDate : HOME_UPDATED,
      images: ["/produse/hp-keeper/1.webp"],
    },
    {
      path: "/produse",
      lastmod: catalogDate && catalogDate > CATALOG_UPDATED ? catalogDate : CATALOG_UPDATED,
    },
    {
      path: "/despre-cutiuta",
      lastmod: "2026-12-15",
      images: ["/scenes/catalog-atelier.webp"],
    },
    { path: "/despre-noi", lastmod: "2026-10-04", images: ["/scenes/catalog-atelier.webp"] },
    { path: "/magic-rewards", lastmod: "2026-12-14", images: ["/icon-512.png"] },
    { path: "/personalizeaza", lastmod: "2026-12-15", images: ["/produse/kitten/card.webp"] },
    { path: "/retur", lastmod: "2026-12-05" },
    { path: "/livrare", lastmod: "2026-12-15" },
    { path: "/cadouri", lastmod: GIFT_HUB_UPDATED, images: [GIFT_HUB_IMAGE] },
    ...giftGuides.map((g) => ({
      path: `/cadouri/${g.slug}`,
      lastmod: later(
        DISCOVERY_UPDATED,
        g.productIds.map((id) => productDates.get(id)),
      ),
      images: g.productIds
        .map((productId) => productImages.get(productId))
        .filter((image): image is string => Boolean(image)),
    })),
    ...editorialArticles.map((article) => ({
      path: editorialArticlePath(article.slug),
      lastmod: EDITORIAL_PUBLISHED,
      images: [editorialImage(article)],
    })),
    { path: "/ghid-cadouri-personalizate", lastmod: later(EDITORIAL_PUBLISHED, [catalogDate]) },
    ...Object.values(englishPaths)
      .filter((path) => path !== "/en/cart")
      .map((path) => ({
        path,
        lastmod:
          path === "/en"
            ? catalogDate && catalogDate > HOME_UPDATED
              ? catalogDate
              : HOME_UPDATED
            : path === "/en/music-boxes"
              ? catalogDate && catalogDate > CATALOG_UPDATED
                ? catalogDate
                : CATALOG_UPDATED
              : [
                    "/en/music-boxes",
                    "/en/how-a-music-box-works",
                    "/en/personalised-music-box",
                    "/en/delivery",
                  ].includes(path)
                ? "2026-12-15"
                : path === "/en/gift-guides"
                  ? later("2026-12-14", [catalogDate])
                  : "2026-12-13",
      })),
    ...products.map((p) => {
      const productDate = date(p.updatedAt);
      return {
        path: productPath(p.slug),
        lastmod:
          productDate && productDate > PRODUCT_EXPERIENCE_UPDATED
            ? productDate
            : productDate
              ? PRODUCT_EXPERIENCE_UPDATED
              : undefined,
        images: [
          ...new Set([p.imageUrl, ...(p.gallery ?? []).map((entry) => entry.src)].filter(Boolean)),
        ] as string[],
      };
    }),
  ];
  return entries.flatMap((entry) => {
    const pair = languagePair(entry.path);
    return pair && entry.path.startsWith("/produs-cutiuta-muzicala-")
      ? [
          entry,
          {
            ...entry,
            path: pair.en,
            lastmod: entry.lastmod && entry.lastmod > "2026-12-13" ? entry.lastmod : "2026-12-13",
          },
        ]
      : [entry];
  });
}

export function renderTextSitemap(products: SitemapProduct[]): string {
  return `${sitemapEntries(products)
    .map((entry) => base + entry.path)
    .join("\n")}\n`;
}

function renderEntries(entries: ReturnType<typeof sitemapEntries>): string {
  const paths = new Set(entries.map(({ path }) => path));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries
    .map((entry) => {
      const images = (entry.images ?? [])
        .map((source) => {
          try {
            const url = new URL(source, base);
            return ["https:", "http:"].includes(url.protocol)
              ? `<image:image><image:loc>${xml(url.href)}</image:loc></image:image>`
              : "";
          } catch {
            return "";
          }
        })
        .join("");
      const alternates = languageAlternates(entry.path)
        .filter(([, path]) => paths.has(path))
        .map(
          ([lang, path]) =>
            `<xhtml:link rel="alternate" hreflang="${lang}" href="${xml(base + path)}"/>`,
        )
        .join("");
      return `  <url><loc>${xml(base + entry.path)}</loc>${entry.lastmod ? `<lastmod>${entry.lastmod}</lastmod>` : ""}${alternates}${images}</url>`;
    })
    .join("\n")}\n</urlset>`;
}

export function renderSitemap(products: SitemapProduct[]): string {
  return renderEntries(sitemapEntries(products));
}

export function renderProductSitemap(products: SitemapProduct[]): string {
  return renderEntries(
    sitemapEntries(products).filter(
      (entry) =>
        entry.path.startsWith("/produs-cutiuta-muzicala-") ||
        entry.path.startsWith("/en/music-box/"),
    ),
  );
}
