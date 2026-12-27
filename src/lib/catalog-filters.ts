import { isAvailable, type Product } from "@/data/products";
import { collectionFor, type Collection } from "./collections";

export type CatalogSearch = { q?: string; collection?: Collection; available?: true };
export const catalogCollections = [
  {
    id: "story",
    title: "Descoperă povestea",
    subtitle: "Pentru fanii lumilor îndrăgite",
    detail: "Filme, cărți și universuri de colecționat.",
  },
  {
    id: "emotion",
    title: "Trăiește emoția",
    subtitle: "Pentru amintirile voastre",
    detail: "Melodii care spun ce simți, fără cuvinte.",
  },
  {
    id: "dedicated",
    title: "Cutiuțe dedicate",
    subtitle: "Pentru cineva anume",
    detail: "Mici daruri alese după pasiuni și momente.",
  },
] as const;

export function validateCatalogSearch(search: Record<string, unknown>): CatalogSearch {
  return {
    ...(typeof search.q === "string" && search.q ? { q: search.q.slice(0, 100) } : {}),
    ...(catalogCollections.some((c) => c.id === search.collection)
      ? { collection: search.collection as Collection }
      : {}),
    ...(search.available === true || search.available === "true"
      ? { available: true as const }
      : {}),
  };
}

export const featuredKitten = (id: string, available: boolean) =>
  id === "kitten" && available ? -1 : 0;

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/['’‘ʼ]/g, "")
    .toLocaleLowerCase("ro-RO")
    .trim();

export function filterCatalog(
  products: Product[],
  search: CatalogSearch,
  displayText?: (text: string) => string,
): Product[] {
  const words = normalize(search.q ?? "")
    .split(/\s+/)
    .filter(Boolean);
  return products
    .filter((product) => {
      if (search.collection && collectionFor(product) !== search.collection) return false;
      if (search.available && !isAvailable(product)) return false;
      if (!words.length) return true;
      const text = normalize(
        [
          product.name,
          product.shortName,
          product.tagline,
          product.melody,
          product.category,
          product.description,
          ...product.searchTerms,
        ]
          .filter((value): value is string => !!value)
          .map((value) => (displayText ? value + " " + displayText(value) : value))
          .join(" "),
      );
      return words.every((word) => text.includes(word));
    })
    .sort(
      (a, b) =>
        featuredKitten(a.id, isAvailable(a)) - featuredKitten(b.id, isAvailable(b)) ||
        (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
    );
}

export const CATALOG_FILTER_KEY = "cutiuta:catalog-filters:v1";
export function savedCatalogFilters(raw: string | null, now = Date.now()): CatalogSearch | null {
  try {
    const data = JSON.parse(raw ?? "null");
    if (
      !data ||
      typeof data.at !== "number" ||
      now < data.at ||
      now - data.at > 30 * 86400000 ||
      !data.filters ||
      typeof data.filters !== "object"
    )
      return null;
    // Search text may contain personal details. Only commercial filter flags are persisted.
    return validateCatalogSearch({
      collection: data.filters.collection,
      available: data.filters.available,
    });
  } catch {
    return null;
  }
}
