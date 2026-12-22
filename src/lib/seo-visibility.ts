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

export { isParameterizedSearchPage } from "./seo-search-visibility";
