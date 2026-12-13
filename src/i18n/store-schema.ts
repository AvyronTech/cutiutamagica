import { safeJsonLd } from "@/lib/product-discovery";
import { isEnglishStore, storeHref, storeText } from "./storefront";

const origin = "https://cutiutamagica.eu";
function localize(value: unknown, key: string): unknown {
  if (Array.isArray(value)) return value.map((item) => localize(item, key));
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (["Review", "Person", "Brand"].includes(String(record["@type"]))) return record;
    return Object.fromEntries(
      Object.entries(record).map(([field, item]) => [field, localize(item, field)]),
    );
  }
  if (typeof value !== "string") return value;
  // The global policy is declared by the root OnlineStore with this stable identity.
  // Translate customer-facing links, but keep Offer references on that same entity.
  if (key === "@id" && value === origin + "/retur") return value;
  if (value.startsWith(origin + "/") && !value.startsWith(origin + "/#")) {
    return origin + storeHref(value.slice(origin.length));
  }
  if (key === "inLanguage" && value === "ro-RO") return "en-GB";
  return ["name", "description", "material", "category", "value"].includes(key)
    ? storeText(value)
    : value;
}

export function storeSchema(value: unknown): string {
  return safeJsonLd(isEnglishStore() ? localize(value, "") : value);
}
