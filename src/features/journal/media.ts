import type { JournalImage } from "./types";

/** Fotografiile existente ale modelelor: 640×800 WebP, cu variante AVIF 640 și 1120. */
export function productPhoto(
  model: string,
  name: string | number,
  crop?: { focus?: string; aspect?: string },
): JournalImage {
  const base = `/produse/${model}/${name}`;
  return {
    src: `${base}.webp`,
    avifSrcSet: `${base}.avif 640w, ${base}@2x.avif 1120w`,
    width: 640,
    height: 800,
    ...crop,
  };
}

export function productCard(model: string, focus?: string): JournalImage {
  const base = `/produse/${model}/card`;
  return {
    src: `${base}.webp`,
    avifSrcSet: `${base}.avif 640w, ${base}@2x.avif 1120w`,
    width: 640,
    height: 640,
    ...(focus ? { focus } : {}),
  };
}

/** Scene editoriale originale, optimizate separat pentru articol și card. */
export function journalEditorialPhoto(name: string): JournalImage {
  const base = `/jurnal/editorial-v2/${name}`;
  return {
    src: `${base}.webp`,
    avifSrcSet: `${base}-640.avif 640w, ${base}-1280.avif 1280w`,
    width: 1280,
    height: 853,
    focus: "50% 50%",
  };
}

export const JOURNAL_SHARE_IMAGE = "/jurnal/partajare/jurnal-atelier-editorial-v2.jpg";
