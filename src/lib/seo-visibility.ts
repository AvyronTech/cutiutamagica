import { editorialArticles, editorialArticlePath } from "@/data/editorial-articles";
import { giftGuides } from "@/data/gift-guides";
import { englishPaths, languagePair } from "./store-languages";

const publicDocuments = new Set([
  ...Object.keys(englishPaths).filter((path) => path !== "/cos"),
  "/despre-noi",
  "/magic-rewards",
  "/cadouri",
  "/jurnal",
  "/en/journal",
  ...giftGuides.map((guide) => `/cadouri/${guide.slug}`),
  ...editorialArticles.map((article) => editorialArticlePath(article.slug)),
]);

/** Dynamic documents are eligible only after their existing loader confirms publication. */
export function isPublicIndexablePath(pathname: string): boolean {
  const path = languagePair(pathname)?.ro ?? pathname;
  return (
    publicDocuments.has(path) ||
    /^\/produs-cutiuta-muzicala-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path) ||
    /^\/(?:jurnal|en\/journal)\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path)
  );
}

const attribution = new Set(["gclid", "fbclid", "msclkid"]);
export function isParameterizedSearchPage(url: URL): boolean {
  const path = languagePair(url.pathname)?.ro ?? url.pathname;
  return (
    (path === "/produse" &&
      ["q", "collection", "available", "sort", "page"].some((key) => url.searchParams.has(key))) ||
    (path === "/personalizeaza" && ["model", "resume"].some((key) => url.searchParams.has(key))) ||
    (path === "/asistent-cadouri" &&
      [...url.searchParams.keys()].some((key) => !key.startsWith("utm_") && !attribution.has(key)))
  );
}
