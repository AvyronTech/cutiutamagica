import { magicPaths } from "@/features/magic/paths";
import { journalLanguagePaths } from "@/features/journal/paths";

export const englishPaths: Record<string, string> = {
  "/": "/en",
  "/cos": "/en/cart",
  "/produse": "/en/music-boxes",
  "/melodii": "/en/melodies",
  "/despre-cutiuta": "/en/how-a-music-box-works",
  "/despre-noi": "/en/about-us",
  "/personalizeaza": "/en/personalised-music-box",
  "/livrare": "/en/delivery",
  "/retur": "/en/returns",
  "/ghid-cadouri-personalizate": "/en/gift-guides",

  ...Object.fromEntries(Object.values(magicPaths).map(({ ro, en }) => [ro, en])),
  "/cadouri-corporate": "/en/corporate-gifts",
  "/cadouri-din-strainatate": "/en/send-a-gift-to-romania",
  "/arhiva-colectiilor": "/en/collection-archive",
};
// Account language paths share the existing private route and must never be
// enumerated as public storefront documents or sitemap entries.
export const privateEnglishPaths = { "/cont": "/en/account" } as const;
export function isCustomerAccountPath(path: string) {
  const clean = path.replace(/\/+$/, "");
  return clean === "/cont" || clean === privateEnglishPaths["/cont"];
}
const pairs = new Map(
  Object.entries({ ...englishPaths, ...privateEnglishPaths, ...journalLanguagePaths }).flatMap(
    ([ro, en]) => {
      const pair = { ro, en };
      return [
        [ro, pair],
        [en, pair],
      ] as const;
    },
  ),
);
const productRoutes = { ro: "/produs-cutiuta-muzicala-", en: "/en/music-box/" };
export function languagePair(path: string) {
  const clean = path.replace(/\/+$/, "") || "/";
  const match = pairs.get(clean);
  if (match) return match;
  const prefix = Object.values(productRoutes).find((candidate) => clean.startsWith(candidate));
  const slug = prefix && clean.slice(prefix.length);
  return slug && /^[a-z0-9-]+$/.test(slug)
    ? { ro: productRoutes.ro + slug, en: productRoutes.en + slug }
    : null;
}

export function languageAlternates(path: string) {
  const pair = languagePair(path);
  return pair ? Object.entries({ ...pair, "x-default": pair.ro }) : [];
}

export const retiredEnglishPaths: Readonly<Record<string, string>> = {
  // A collection-level URL without a product slug leads to the English catalog.
  "/en/message-library": "/en/messages-and-wishes",
  "/en/message-generator": "/en/messages-and-wishes",
  "/biblioteca-mesaje": "/mesaje-si-urari",
  "/generator-mesaje": "/mesaje-si-urari",
  "/en/music-box": "/en/music-boxes",
  "/en/gift-ideas": "/cadouri",
  "/en/magic-rewards": "/magic-rewards",
};

/** Language hints must not move search/preview crawlers off the requested canonical URL.
 * This is a presentation choice only; it grants no access or security exemption. */
export function isLanguageCrawler(userAgent: string): boolean {
  return /bot\b|crawler|spider|slurp|Google-InspectionTool|facebookexternalhit|WhatsApp|SkypeUriPreview|Slack-ImgProxy|Mediapartners-Google/i.test(
    userAgent,
  );
}

/** Browser-only first-entry preference; explicit EN links and crawler URLs stay put. */
export function automaticStoreLanguagePath({
  pathname,
  search = "",
  hash = "",
  preferred,
  languages,
  visited,
  internal,
  userAgent,
  interacting = false,
}: {
  pathname: string;
  search?: string;
  hash?: string;
  preferred?: string | null;
  languages: readonly string[];
  visited: boolean;
  internal: boolean;
  userAgent: string;
  interacting?: boolean;
}): string | null {
  const pair = languagePair(pathname);
  if (
    !pair ||
    pathname.replace(/\/+$/, "") === pair.en ||
    visited ||
    internal ||
    interacting ||
    isLanguageCrawler(userAgent)
  )
    return null;
  const explicit = preferred === "ro" || preferred === "en" ? preferred : null;
  const language =
    explicit ??
    languages.map((l) => l.toLowerCase().split(/[-_]/)[0]).find((l) => l === "en" || l === "ro");
  return language === "en" ? pair.en + search + hash : null;
}
