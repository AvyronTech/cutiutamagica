import { languagePair } from "./store-languages";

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
