import { magicPaths, magicPair } from "@/features/magic/paths";
import { englishPaths, isCustomerAccountPath, languagePair } from "./store-languages";
import { isJournalPath, journalLanguagePaths } from "@/features/journal/paths";
import { isProductPath, isKnownProductId, productIdFromPathname } from "./product-url";

export const experiencePages = [
  ...Object.entries(magicPaths).map(([id, path]) => ({
    id: `magic-${id}`,
    ...path,
    label:
      id === "gifts"
        ? "Asistent de cadouri"
        : id === "library"
          ? "Mesaje și urări"
          : "Felicitări personalizate",
    english:
      id === "gifts" ? "Gift finder" : id === "library" ? "Messages and wishes" : "Greeting cards",
  })),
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
  archive: { to: "/arhiva-colectiilor", label: "Arhiva Cutiuței", en: "Collection archive" },
};

export function storefrontMenuKeys(pathname: string): MenuKey[] {
  const path = languagePair(pathname)?.ro ?? pathname;
  if (path === "/")
    return [
      "catalog",
      "about",
      "archive",
      "personalize",
      "delivery",
      "returns",
      "guides",
      "journal",
      "gift",
    ];
  if (magicPair(path)) return ["catalog", "about", "archive", "personalize", "guides"];
  if (path === "/cos" || path === "/comanda") return ["catalog", "delivery", "returns"];
  if (path === "/cadouri-corporate") return ["catalog", "personalize", "delivery", "guides"];
  if (path === "/cadouri-din-strainatate")
    return ["catalog", "personalize", "delivery", "guides", "journal"];
  if (path === "/arhiva-colectiilor")
    return ["catalog", "about", "archive", "journal", "guides", "gift"];
  if (isJournalPath(path)) return ["catalog", "journal", "guides", "gift", "about", "archive"];
  if (path === "/produse" || isProductPath(path))
    return ["catalog", "personalize", "delivery", "guides", "gift", "about", "archive"];
  if (path === "/personalizeaza") return ["catalog", "delivery", "gift", "journal", "returns"];
  if (path === "/livrare" || path === "/retur") return ["catalog", "delivery", "returns", "gift"];
  return ["catalog", "personalize", "guides", "journal", "gift", "about", "archive"];
}

/** The popover has a consistent order, retaining the contextual destination set. */
const headerMenuOrder: MenuKey[] = [
  "catalog",
  "about",
  "delivery",
  "archive",
  "returns",
  "guides",
  "gift",
  "journal",
  "personalize",
];

export function storefrontHeaderMenuKeys(pathname: string, signedInCustomer = false): MenuKey[] {
  const allowed = new Set(storefrontMenuKeys(pathname));
  if (signedInCustomer)
    return headerMenuOrder.flatMap<MenuKey>((key) => {
      if (key === "journal") return ["personalize", "journal"];
      return key !== "personalize" && allowed.has(key) ? [key] : [];
    });
  return headerMenuOrder.filter((key) => allowed.has(key));
}

export const monitoredExperiencePages = [
  ...experiencePages,
  { id: "home", ro: "/", en: "/en", label: "Pagina principală", english: "Home" },
  { id: "melodies", ro: "/melodii", en: "/en/melodies", label: "Melodii", english: "Melodies" },
  { id: "about", ro: "/despre-noi", en: "/en/about-us", label: "Despre noi", english: "About us" },
  {
    id: "guides",
    ro: "/ghid-cadouri-personalizate",
    en: "/en/gift-guides",
    label: "Ghiduri",
    english: "Guides",
  },
] as const;

const trackable = new Set([
  ...Object.keys(englishPaths),
  ...Object.values(englishPaths),
  "/cont",
  "/en/account",
  "/auth",
  "/comanda",
  "/cadouri",
  "/magic-rewards",
  "/termeni-de-utilizare",
  "/politica-de-confidentialitate",
  "/retragere",
  ...Object.keys(journalLanguagePaths),
  ...Object.values(journalLanguagePaths),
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

/** Private account/authentication screens may be destinations but never measurement sources. */
export function isMeasuredStorefrontPath(path: string) {
  return isNavigationPath(path) && !isCustomerAccountPath(path) && path !== "/auth";
}
