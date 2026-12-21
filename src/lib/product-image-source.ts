/** Local copies of legacy catalog photos whose original R2 objects are unavailable. */
const legacyMediaPhotos: Record<string, string> = {
  media_hp_keeper_hero: "/produse/hp-keeper/card.webp",
  media_halloween_hero: "/produse/halloween/card.webp",
  media_hp_always_hero: "/produse/archive/hp-always.webp",
  media_pirates_hero: "/produse/archive/pirates.webp",
  media_kitten_hero: "/produse/kitten/card.webp",
  media_starwars_dad_hero: "/produse/archive/starwars-dad.webp",
  media_lotr_rings_hero: "/produse/archive/lotr-rings.webp",
  media_fairy_hero: "/produse/archive/fairy.webp",
};

export function productImageFallback(src: string): string | null {
  const mediaId = /^\/media\/([a-zA-Z0-9_-]+)$/.exec(src)?.[1];
  return mediaId ? (legacyMediaPhotos[mediaId] ?? null) : null;
}

export function stableProductImageSource(src: string): string {
  return productImageFallback(src) ?? src;
}

/** Doar pozele procesate de noi au variantele AVIF alături. */
export const hasOptimizedVariants = (src: string) =>
  /^\/produse\/(hp-keeper|got-winter|sunshine|kitten|halloween|falling-in-love|preview|vot)\//.test(
    src,
  ) && src.endsWith(".webp");

export function productImageVariants(src: string) {
  if (!hasOptimizedVariants(src)) return null;
  const base = src.slice(0, -".webp".length);
  const preview = base.startsWith("/produse/preview/");
  const vote = base.startsWith("/produse/vot/");
  const responsive = base.startsWith("/produse/falling-in-love/") || preview;
  const avif = responsive
    ? `${preview ? `${base}-384.avif 384w, ` : ""}${base}.avif 640w, ${base}@2x.avif 1120w`
    : vote
      ? `${base}-256.avif 256w, ${base}.avif 480w`
      : `${base}.avif`;
  const webp = responsive
    ? `${preview ? `${base}-384.webp 384w, ` : ""}${src} 640w, ${base}@2x.webp 1120w`
    : vote
      ? `${base}-256.webp 256w, ${src} 480w`
      : src;
  return { avif, webp };
}

// A responsive preload uses exactly the same AVIF candidate selection as the picture.
// Browsers without AVIF discover the WebP fallback in the initial body instead.
export function productPhotoPreload(src: string, sizes: string) {
  const variants = productImageVariants(src);
  if (!variants) return null;
  return variants.avif.includes(" ")
    ? {
        rel: "preload",
        as: "image",
        type: "image/avif",
        imageSrcSet: variants.avif,
        imageSizes: sizes,
        fetchPriority: "high" as const,
      }
    : {
        rel: "preload",
        as: "image",
        type: "image/avif",
        href: variants.avif,
        fetchPriority: "high" as const,
      };
}
