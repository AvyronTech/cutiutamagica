import { languagePair } from "./store-languages";
import { isJournalPath, journalLanguagePaths } from "@/features/journal/paths";
import { isProductPath, isKnownProductId, productIdFromPathname } from "./product-url";

export const experiencePages = [
  {
    id: "corporate",
    ro: "/cadouri-corporate",
    en: "/en/corporate-gifts",
    label: "Cadouri Corporate",
    english: "Corporate gifts",
  },
  {
    id: "gift",
    ro: "/cadouri-din-strainatate",
    en: "/en/send-a-gift-to-romania",
    label: "Cadou de departe",
    english: "Send a gift to Romania",
  },
  {
    id: "archive",
    ro: "/arhiva-colectiilor",
    en: "/en/collection-archive",
    label: "Arhiva colecțiilor",
    english: "Collection archive",
  },
  {
    id: "journal",
    ro: "/jurnal",
    en: "/en/journal",
    label: "Jurnalul Cutiuței",
    english: "The Cutiuța Journal",
  },
] as const;

export type MenuKey =
  | "catalog"
  | "about"
  | "personalize"
  | "delivery"
  | "returns"
  | "guides"
  | "journal"
  | "gift"
  | "archive";
export const menuDestinations: Record<MenuKey, { to: string; label: string; en: string }> = {
  catalog: { to: "/produse", label: "Cutiuțe Muzicale", en: "Music boxes" },
  about: { to: "/despre-cutiuta", label: "Despre Cutiuță", en: "About the music box" },
  personalize: {
    to: "/personalizeaza",
    label: "Personalizează-ți cutiuța",
    en: "Personalise your music box",
  },
  delivery: { to: "/livrare", label: "Livrare", en: "Delivery" },
  returns: { to: "/retur", label: "Retur", en: "Returns" },
  guides: { to: "/ghid-cadouri-personalizate", label: "Ghiduri", en: "Guides" },
  journal: { to: "/jurnal", label: "Jurnalul Cutiuței", en: "The Cutiuța Journal" },
  gift: { to: "/cadouri-din-strainatate", label: "Cadou de departe", en: "Send a gift to Romania" },
  archive: { to: "/arhiva-colectiilor", label: "Arhiva colecțiilor", en: "Collection archive" },
};

export function storefrontMenuKeys(pathname: string): MenuKey[] {
  const path = languagePair(pathname)?.ro ?? pathname;
  if (path === "/")
    return [
      "catalog",
      "about",
      "personalize",
      "delivery",
      "returns",
      "guides",
      "journal",
      "gift",
      "archive",
    ];
  if (path === "/cos" || path === "/comanda") return ["catalog", "delivery", "returns"];
  if (path === "/cadouri-corporate") return ["catalog", "personalize", "delivery", "guides"];
  if (path === "/cadouri-din-strainatate")
    return ["catalog", "personalize", "delivery", "guides", "journal"];
  if (path === "/arhiva-colectiilor") return ["catalog", "about", "journal", "guides", "gift"];
  if (isJournalPath(path)) return ["catalog", "journal", "guides", "gift", "archive"];
  if (path === "/produse" || isProductPath(path))
    return ["catalog", "personalize", "delivery", "guides", "gift", "archive"];
  if (path === "/personalizeaza") return ["catalog", "delivery", "gift", "journal", "returns"];
  if (path === "/livrare" || path === "/retur") return ["catalog", "delivery", "returns", "gift"];
  return ["catalog", "personalize", "guides", "journal", "gift", "archive"];
}

const trackable = new Set([
  "/cadouri-corporate",
  "/en/corporate-gifts",
  "/",
  "/en",
  "/cont",
  "/auth",
  "/cos",
  "/en/cart",
  "/comanda",
  "/cadouri",
  "/despre-noi",
  "/magic-rewards",
  "/termeni-de-utilizare",
  "/politica-de-confidentialitate",
  ...Object.keys(journalLanguagePaths),
  ...Object.values(journalLanguagePaths),
  ...Object.values(menuDestinations).flatMap(({ to }) => [to, languagePair(to)?.en ?? to]),
]);

/** A bounded list of public paths; never record a customer token, query or fragment. */
export function isNavigationPath(path: string) {
  const canonical = languagePair(path)?.ro ?? path;
  return (
    trackable.has(path) ||
    /^\/(?:cadouri|articole|jurnal|en\/journal)\/[a-z0-9-]{1,100}$/.test(path) ||
    (/^\/produs-cutiuta-muzicala-[a-z0-9-]+$/.test(canonical) &&
      isKnownProductId(productIdFromPathname(canonical) ?? ""))
  );
}
