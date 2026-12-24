import { isJournalPath, JOURNAL_ARCHIVE_STORY_PATH } from "@/features/journal/paths";
import { magicPaths } from "@/features/magic/paths";
import { isProductPath } from "./product-url";
import { languagePair } from "./store-languages";

type FooterLink = { to: string; ro: string; en: string };

export type FooterContext = {
  kind: "journal" | "context";
  path: string;
  primary?: FooterLink;
  links: FooterLink[];
};

export const footerLinks = {
  catalog: { to: "/produse", ro: "Descoperă cutiuțele", en: "Discover the music boxes" },
  melodies: { to: "/melodii", ro: "Melodii", en: "Melodies" },
  archive: { to: "/arhiva-colectiilor", ro: "Arhiva colecțiilor", en: "Collection archive" },
  journal: { to: "/jurnal", ro: "Jurnalul Cutiuței", en: "The Cutiuța Journal" },
  guides: { to: "/ghid-cadouri-personalizate", ro: "Ghiduri de cadouri", en: "Gift guides" },
  gifts: { to: "/cadouri", ro: "Idei de cadouri", en: "Gift ideas (RO)" },
  about: { to: "/despre-cutiuta", ro: "Despre cutiuță", en: "About the music box" },
  workshop: {
    to: "/personalizeaza",
    ro: "Personalizează cutiuța",
    en: "Personalise your music box",
  },
  finder: { to: magicPaths.gifts.ro, ro: "Asistent de cadouri", en: "Gift finder" },
  messages: { to: magicPaths.library.ro, ro: "Mesaje și urări", en: "Messages and wishes" },
  cards: {
    to: magicPaths.cards.ro,
    ro: "Creează o felicitare",
    en: "Create a greeting card",
  },
  account: { to: "/cont", ro: "Contul tău", en: "Your account" },
  delivery: { to: "/livrare", ro: "Livrare", en: "Delivery" },
  returns: { to: "/retur", ro: "Retur și garanție", en: "Returns and warranty" },
} satisfies Record<string, FooterLink>;

const fullFooterPaths = new Set([
  "/",
  "/produse",
  "/personalizeaza",
  "/cos",
  "/comanda",
  "/cont",
  "/livrare",
  "/retur",
  "/despre-noi",
  "/despre-cutiuta",
  "/cadouri-corporate",
  "/cadouri-din-strainatate",
]);

const contexts: Readonly<Record<string, { primary?: FooterLink; links: FooterLink[] }>> = {
  "/melodii": {
    primary: footerLinks.catalog,
    links: [footerLinks.archive, footerLinks.about, footerLinks.journal],
  },
  "/arhiva-colectiilor": {
    primary: footerLinks.catalog,
    links: [footerLinks.melodies, footerLinks.journal, footerLinks.about],
  },
  "/ghid-cadouri-personalizate": {
    primary: footerLinks.catalog,
    links: [footerLinks.gifts, footerLinks.workshop, footerLinks.journal],
  },
  "/cadouri": {
    primary: footerLinks.catalog,
    links: [footerLinks.guides, footerLinks.melodies, footerLinks.workshop],
  },
  [magicPaths.gifts.ro]: {
    primary: footerLinks.catalog,
    links: [footerLinks.messages, footerLinks.cards, footerLinks.guides],
  },
  [magicPaths.library.ro]: {
    primary: footerLinks.cards,
    links: [footerLinks.finder, footerLinks.catalog, footerLinks.journal],
  },
  [magicPaths.cards.ro]: {
    primary: footerLinks.catalog,
    links: [footerLinks.messages, footerLinks.finder, footerLinks.workshop],
  },
  "/magic-rewards": {
    primary: footerLinks.account,
    links: [footerLinks.catalog, footerLinks.melodies],
  },
};

/** The complete home footer is the shared footer for primary store and service pages. */
export function storefrontFooterContext(pathname: string): FooterContext | null {
  const clean = pathname.replace(/\/+$/, "") || "/";
  const path = languagePair(clean)?.ro ?? clean;
  if (fullFooterPaths.has(path) || isProductPath(path)) return null;

  if (isJournalPath(path) || path === JOURNAL_ARCHIVE_STORY_PATH) {
    return {
      kind: "journal",
      path,
      primary: footerLinks.catalog,
      links: [
        ...(path === "/jurnal" ? [] : [footerLinks.journal]),
        footerLinks.melodies,
        footerLinks.archive,
        footerLinks.guides,
      ],
    };
  }

  const base = { kind: "context" as const, path };
  const preset = contexts[path];
  if (preset) return { ...base, ...preset };
  if (path.startsWith("/cadouri/"))
    return {
      ...base,
      primary: footerLinks.catalog,
      links: [footerLinks.gifts, footerLinks.melodies, footerLinks.workshop],
    };
  if (path.startsWith("/articole/"))
    return {
      ...base,
      primary: footerLinks.guides,
      links: [footerLinks.catalog, footerLinks.melodies],
    };
  if (
    /^\/(?:urmareste-comanda|dar|magic-id)(?:\/|$)/.test(path) ||
    ["/termeni-de-utilizare", "/politica-de-confidentialitate", "/retragere"].includes(path)
  )
    return { ...base, links: [footerLinks.delivery, footerLinks.returns] };
  return {
    ...base,
    primary: footerLinks.catalog,
    links: [footerLinks.melodies, footerLinks.guides],
  };
}
