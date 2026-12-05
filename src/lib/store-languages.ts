export const englishPaths: Record<string, string> = {
  "/": "/en",
  "/produse": "/en/music-boxes",
  "/despre-cutiuta": "/en/how-a-music-box-works",
  "/personalizeaza": "/en/personalised-music-box",
  "/livrare": "/en/delivery",
  "/retur": "/en/returns",
  "/cadouri": "/en/gift-ideas",
  "/despre-noi": "/en/about-us",
  "/magic-rewards": "/en/magic-rewards",
};
export function languagePair(path: string) {
  const clean = path.replace(/\/+$/, "") || "/";
  const ro = englishPaths[clean]
    ? clean
    : Object.keys(englishPaths).find((key) => englishPaths[key] === clean);
  return ro ? { ro, en: englishPaths[ro] } : null;
}
