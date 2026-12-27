import { magicPaths } from "@/features/magic/paths";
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
  GUIDE_HUB_UPDATED,
  editorialArticlePath,
  editorialArticles,
  editorialImage,
} from "@/data/editorial-articles";
import type { JournalArticle } from "@/features/journal/types";
import { journalArticles } from "@/features/journal/content";
import { JOURNAL_SHARE_IMAGE } from "@/features/journal/media";
import { journalArticlePath, JOURNAL_INDEX_PATH } from "@/features/journal/logic";
import { isJournalPath } from "@/features/journal/paths";
import { isPublicIndexablePath } from "./seo-visibility";
import { productPath } from "@/lib/product-url";
const base = "https://cutiutamagica.eu";
const PRODUCT_EXPERIENCE_UPDATED = "2026-12-27";
const DELIVERY_UPDATED = "2026-12-27";
const CATALOG_UPDATED = "2026-12-27";
const GUIDE_AND_CORPORATE_UPDATED = "2026-12-27";
const HOME_UPDATED = "2026-12-27";
const EDITORIAL_RELEASE_UPDATED = "2026-12-21";
const EDITORIAL_HUB_REFINEMENT_UPDATED = "2026-12-22";
const aboutBoxImages = [
  "/atelier/construction/universal-stage-v2-5.webp",
  "/atelier/details/kitten-editorial-v2-1600.webp",
  "/atelier/details/sunshine-editorial-v2-1600.webp",
];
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
export function sitemapEntries(products: SitemapProduct[], extraArticles: JournalArticle[] = []) {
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
  const articles = [...journalArticles, ...extraArticles];
  const journalUpdated = later(
    EDITORIAL_HUB_REFINEMENT_UPDATED,
    articles.map((article) => date(article.modified ?? article.published)),
  );
  const entries: Array<{
    path: string;
    lastmod?: string;
    images?: string[];
    alternates?: [string, string][];
  }> = [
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
      path: "/melodii",
      lastmod: later(CATALOG_UPDATED, [catalogDate]),
      images: ["/partajare/melodii.jpg"],
    },
    {
      path: "/despre-cutiuta",
      lastmod: GUIDE_AND_CORPORATE_UPDATED,
      images: aboutBoxImages,
    },
    {
      path: "/despre-noi",
      lastmod: CATALOG_UPDATED,
      images: ["/partajare/despre-noi.jpg"],
    },
    { path: "/magic-rewards", lastmod: "2026-12-14", images: ["/icon-512.png"] },
    {
      path: "/personalizeaza",
      lastmod: CATALOG_UPDATED,
      images: ["/partajare/personalizeaza-atelier.jpg", "/produse/kitten/card.webp"],
    },
    { path: "/retur", lastmod: "2026-12-05" },
    { path: "/livrare", lastmod: DELIVERY_UPDATED },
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
    {
      path: "/ghid-cadouri-personalizate",
      lastmod: later(GUIDE_HUB_UPDATED, [catalogDate, CATALOG_UPDATED]),
    },
    ...Object.values(magicPaths).map(({ ro }) => ({
      path: ro,
      lastmod:
        ro === "/mesaje-si-urari" || ro === "/asistent-cadouri"
          ? CATALOG_UPDATED
          : EDITORIAL_RELEASE_UPDATED,
      images: ["/partajare/" + ro.slice(1) + ".jpg"],
    })),
    {
      path: "/cadouri-corporate",
      lastmod: GUIDE_AND_CORPORATE_UPDATED,
      images: ["/partajare/cadouri-corporate.jpg"],
    },
    {
      path: "/cadouri-din-strainatate",
      lastmod: CATALOG_UPDATED,
      images: ["/partajare/cadouri-din-strainatate.jpg"],
    },
    {
      path: "/arhiva-colectiilor",
      lastmod: later(CATALOG_UPDATED, [catalogDate]),
      images: ["/partajare/arhiva-colectiilor.jpg"],
    },
    ...(["ro", "en"] as const).flatMap((lang) => [
      {
        path: JOURNAL_INDEX_PATH[lang],
        lastmod: journalUpdated,
        images: [JOURNAL_SHARE_IMAGE],
      },
      ...articles.map((article) => ({
        path: journalArticlePath(article, lang),
        lastmod: later(EDITORIAL_HUB_REFINEMENT_UPDATED, [
          date(article.modified ?? article.published),
        ]),
        alternates: [
          ["ro", journalArticlePath(article, "ro")],
          ["en", journalArticlePath(article, "en")],
          ["x-default", journalArticlePath(article, "ro")],
        ] as [string, string][],
        images: [article.hero.src, article.shareImage],
      })),
    ]),
    ...Object.values(englishPaths)
      .filter((path) => path !== "/en/cart")
      .map((path) => ({
        path,
        ...([
          "/en/send-a-gift-to-romania",
          "/en/melodies",
          "/en/collection-archive",
          "/en/corporate-gifts",
          "/en/about-us",
          ...Object.values(magicPaths).map((p) => p.en),
        ].includes(path)
          ? { images: ["/partajare/" + path.slice(1).replaceAll("/", "-") + ".jpg"] }
          : path === "/en/personalised-music-box"
            ? { images: ["/partajare/personalizeaza-atelier.jpg"] }
            : path === "/en/how-a-music-box-works"
              ? { images: aboutBoxImages }
              : {}),
        lastmod:
          path === "/en/melodies"
            ? later(CATALOG_UPDATED, [catalogDate])
            : ["/en/corporate-gifts", "/en/how-a-music-box-works"].includes(path)
              ? GUIDE_AND_CORPORATE_UPDATED
              : [
                    "/en/personalised-music-box",
                    "/en/gift-finder",
                    "/en/messages-and-wishes",
                    "/en/about-us",
                    "/en/send-a-gift-to-romania",
                  ].includes(path)
                ? CATALOG_UPDATED
                : path === "/en/collection-archive"
                  ? later(CATALOG_UPDATED, [catalogDate])
                  : Object.values(magicPaths).some((p) => p.en === path)
                    ? EDITORIAL_RELEASE_UPDATED
                    : path === "/en"
                      ? later(HOME_UPDATED, [catalogDate])
                      : path === "/en/music-boxes"
                        ? later(CATALOG_UPDATED, [catalogDate])
                        : path === "/en/delivery"
                          ? DELIVERY_UPDATED
                          : path === "/en/returns"
                            ? "2026-12-05"
                            : path === "/en/gift-guides"
                              ? later(GUIDE_HUB_UPDATED, [catalogDate, CATALOG_UPDATED])
                              : "2026-12-13",
      })),
    ...products.map((p) => {
      const productDate = date(p.updatedAt);
      const pageUpdated = PRODUCT_EXPERIENCE_UPDATED;
      return {
        path: productPath(p.slug),
        lastmod:
          productDate && productDate > pageUpdated
            ? productDate
            : productDate
              ? pageUpdated
              : undefined,
        images: [
          ...new Set([p.imageUrl, ...(p.gallery ?? []).map((entry) => entry.src)].filter(Boolean)),
        ] as string[],
      };
    }),
  ];
  return entries
    .filter((entry) => isPublicIndexablePath(entry.path))
    .flatMap((entry) => {
      const pair = languagePair(entry.path);
      return pair && entry.path.startsWith("/produs-cutiuta-muzicala-")
        ? [
            entry,
            {
              ...entry,
              path: pair.en,
            },
          ]
        : [entry];
    });
}

export function renderTextSitemap(
  products: SitemapProduct[],
  extra: JournalArticle[] = [],
): string {
  return `${sitemapEntries(products, extra)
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
      const alternates = (entry.alternates ?? languageAlternates(entry.path))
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

export const sitemapComponentPaths = [
  "/sitemap-core.xml",
  "/sitemap-products.xml",
  "/sitemap-guides.xml",
] as const;

export function renderSitemapIndex(): string {
  // Only the static core file has a known revision at build time.
  const coreModified = sitemapEntries([])
    .filter(({ path }) => !isGuideSitemapPath(path))
    .map(({ lastmod }) => lastmod)
    .sort()
    .at(-1);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapComponentPaths
    .map(
      (path) =>
        `  <sitemap><loc>${base}${path}</loc>${path === "/sitemap-core.xml" && coreModified ? `<lastmod>${coreModified}</lastmod>` : ""}</sitemap>`,
    )
    .join("\n")}\n</sitemapindex>`;
}

export function renderSitemap(products: SitemapProduct[], extra: JournalArticle[] = []): string {
  return renderEntries(sitemapEntries(products, extra));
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

export function isGuideSitemapPath(path: string) {
  return (
    path === "/cadouri" ||
    path.startsWith("/cadouri/") ||
    path.startsWith("/articole/") ||
    isJournalPath(path)
  );
}

export function renderGuideSitemap(extra: JournalArticle[] = []) {
  return renderEntries(sitemapEntries([], extra).filter((entry) => isGuideSitemapPath(entry.path)));
}

export function renderCoreSitemap() {
  return renderEntries(sitemapEntries([]).filter((entry) => !isGuideSitemapPath(entry.path)));
}
