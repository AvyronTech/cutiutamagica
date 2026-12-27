import { languagePair } from "./store-languages";

const attribution = new Set(["gclid", "fbclid", "msclkid", "srsltid"]);
export function isParameterizedSearchPage(url: URL): boolean {
  return hasSearchParameters(url.pathname, [...url.searchParams.keys()]);
}

export function hasSearchParameters(pathname: string, keys: string[]): boolean {
  const path = languagePair(pathname)?.ro ?? pathname;
  return (
    (path === "/produse" &&
      ["q", "collection", "available", "sort", "page"].some((key) => keys.includes(key))) ||
    (path === "/personalizeaza" && ["model", "resume"].some((key) => keys.includes(key))) ||
    (path === "/asistent-cadouri" &&
      keys.some((key) => !key.startsWith("utm_") && !attribution.has(key)))
  );
}
