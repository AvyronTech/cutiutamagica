import { isJournalPath, JOURNAL_ARCHIVE_STORY_PATH } from "@/features/journal/paths";

const directAccessRoute = /^\/(?:urmareste-comanda|dar|magic-id)(?:\/|$)/;

/** Use the home footer throughout the public storefront and keep direct-access flows compact. */
export function storefrontFooterVariant(pathname: string) {
  if (directAccessRoute.test(pathname)) return "compact";
  if (isJournalPath(pathname) || pathname.replace(/\/+$/, "") === JOURNAL_ARCHIVE_STORY_PATH)
    return "journal";
  return "standard";
}
