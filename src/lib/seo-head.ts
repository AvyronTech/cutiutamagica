import { storeHref, storeText } from "@/i18n/storefront";
import { englishPaths, languageAlternates, languagePair } from "./store-languages";
import { isPublicIndexablePath } from "./seo-visibility";
export const SITE_ORIGIN = "https://cutiutamagica.eu";
export const DEFAULT_SOCIAL_IMAGE = `${SITE_ORIGIN}/scenes/catalog-atelier.webp`;

// Each certified share crop corresponds to its catalog primary image. If an
// administrator replaces that image, use the new source until a crop is prepared.
const productShareImages: Readonly<Record<string, string>> = {
  "/produse/hp-keeper/card.webp": "harry-potter-hedwig",
  "/produse/got-winter/card.webp": "winter-is-coming",
  "/produse/kitten/card.webp": "pisicuta-si-luna",
  "/produse/halloween/card.webp": "halloween",
  "/produse/sunshine/card.webp": "you-are-sunshine",
  "/produse/falling-in-love/card.webp": "cant-help-falling-in-love",
  "/produse/archive/lotr-rings.webp": "one-ring",
  "/produse/archive/pirates.webp": "piratii-din-caraibe",
};

export function productShareImage(source: string): string {
  const url = new URL(source, SITE_ORIGIN);
  const crop = url.origin === SITE_ORIGIN && productShareImages[url.pathname];
  return crop ? `/partajare/produs-cutiuta-muzicala-${crop}.jpg` : source;
}

type SeoHeadOptions = {
  title: string;
  description: string;
  path: string;
  image?: string;
  imageAlt?: string;
  sharedImage?: boolean;
  type?: "website" | "article" | "product";
  robots?: "index, follow, max-image-preview:large" | "noindex, follow" | "noindex, nofollow";
};

function absoluteUrl(value: string): string {
  return new URL(value, SITE_ORIGIN).href;
}

export function seoHead({
  title,
  description,
  path,
  image = DEFAULT_SOCIAL_IMAGE,
  imageAlt = "Cutiuțe muzicale din lemn, daruri cu melodie și poveste",
  sharedImage = false,
  type = "website",
  robots,
}: SeoHeadOptions) {
  path = storeHref(new URL(path, SITE_ORIGIN).pathname);
  robots ??= isPublicIndexablePath(path)
    ? "index, follow, max-image-preview:large"
    : "noindex, follow";
  title = storeText(title).trim();
  description = storeText(description).trim();
  imageAlt = storeText(imageAlt).trim();
  const url = absoluteUrl(path);
  const pair = languagePair(path);
  const englishCard =
    !sharedImage && type !== "product" && pair && path === pair.en && englishPaths[pair.ro];
  const socialImage = absoluteUrl(
    englishCard ? "/partajare/" + englishCard.slice(1).replaceAll("/", "-") + ".jpg" : image,
  );

  return {
    meta: [
      { title },
      { property: "og:locale", content: path.startsWith("/en") ? "en_GB" : "ro_RO" },
      ...(pair
        ? [{ property: "og:locale:alternate", content: path.startsWith("/en") ? "ro_RO" : "en_GB" }]
        : []),
      { property: "og:site_name", content: "Cutiuța Magică" },
      { name: "description", content: description },
      { name: "robots", content: robots },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: url },
      { property: "og:type", content: type },
      { property: "og:image", content: socialImage },
      { property: "og:image:secure_url", content: socialImage },
      { property: "og:image:alt", content: imageAlt },
      ...(socialImage.includes("/partajare/") && socialImage.endsWith(".jpg")
        ? [
            { property: "og:image:type", content: "image/jpeg" },
            { property: "og:image:width", content: "1200" },
            { property: "og:image:height", content: "630" },
          ]
        : []),
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: socialImage },
      { name: "twitter:image:alt", content: imageAlt },
    ],
    links: [
      { rel: "canonical", href: url },
      ...(!robots.startsWith("noindex")
        ? languageAlternates(path).map(([hrefLang, route]) => ({
            rel: "alternate",
            hrefLang,
            href: absoluteUrl(route),
          }))
        : []),
    ],
  };
}
