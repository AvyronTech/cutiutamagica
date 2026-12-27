import { journalLanguagePaths } from "@/features/journal/paths";
import { giftGuides } from "@/data/gift-guides";
import { editorialArticles, editorialArticlePath } from "@/data/editorial-articles";
import { englishPaths, retiredEnglishPaths } from "./store-languages";
import { productPath, productPublicSlugEntries } from "./product-url";

/** Normalize only known public documents, preserving parameters and all private paths. */
const canonicalPaths = new Map<string, string>();
for (const path of [
  ...Object.keys(englishPaths),
  ...Object.values(englishPaths),
  ...Object.keys(journalLanguagePaths),
  ...Object.values(journalLanguagePaths),
  "/despre-noi",
  "/magic-rewards",
  "/cadouri",
  "/termeni-de-utilizare",
  "/politica-de-confidentialitate",
  ...giftGuides.map((guide) => `/cadouri/${guide.slug}`),
  ...editorialArticles.map((article) => editorialArticlePath(article.slug)),
].filter((path) => path !== "/cos" && path !== "/en/cart"))
  canonicalPaths.set(path, path);
for (const [id, slug] of productPublicSlugEntries) {
  const ro = productPath(id),
    en = `/en/music-box/${slug}`;
  canonicalPaths.set(ro, ro);
  canonicalPaths.set(en, en);
  canonicalPaths.set(`/produs-cutiuta-muzicala-${id}`, ro);
  canonicalPaths.set(`/en/music-box/${id}`, en);
}
canonicalPaths.set("/cadouri/craciun", "/cadouri");
for (const [from, to] of Object.entries(retiredEnglishPaths)) canonicalPaths.set(from, to);

export function publicCanonicalRedirect(pathname: string): string | null {
  const clean = pathname.replace(/\/+$/, "").toLowerCase() || "/";
  const target = canonicalPaths.get(clean);
  return target && target !== pathname ? target : null;
}

export { isParameterizedSearchPage } from "./seo-visibility";
