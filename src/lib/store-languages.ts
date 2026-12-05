export const englishPaths: Record<string, string> = {
  "/": "/en",
  "/produse": "/en/music-boxes",
  "/despre-cutiuta": "/en/how-a-music-box-works",
  "/personalizeaza": "/en/personalised-music-box",
  "/livrare": "/en/delivery",
  "/retur": "/en/returns",
};
const pairs = Object.entries(englishPaths);
const productRoutes = { ro: "/produs-cutiuta-muzicala-", en: "/en/music-box/" };
export function languagePair(path: string) {
  const clean = path.replace(/\/+$/, "") || "/";
  const match = pairs.find(([ro, en]) => ro === clean || en === clean);
  if (match) return { ro: match[0], en: match[1] };
  const prefix = Object.values(productRoutes).find((candidate) => clean.startsWith(candidate));
  const slug = prefix && clean.slice(prefix.length);
  return slug && /^[a-z0-9-]+$/.test(slug)
    ? { ro: productRoutes.ro + slug, en: productRoutes.en + slug }
    : null;
}

export const retiredEnglishPaths: Readonly<Record<string, string>> = {
  "/en/about-us": "/despre-noi",
  "/en/gift-ideas": "/cadouri",
  "/en/magic-rewards": "/magic-rewards",
};
