/** Explicit bilingual editorial routes; kept independent of the store's translated route aliases. */
export function isJournalPath(pathname: string): boolean {
  return /^\/(?:jurnal|en\/journal)(?:\/|$)/.test(pathname);
}

/** A Romanian editorial archive story keeps its original public article route. */
export const JOURNAL_ARCHIVE_STORY_SLUG = "o-melodie-pentru-o-pauza-fara-ecrane";
export const JOURNAL_ARCHIVE_STORY_PATH = `/articole/${JOURNAL_ARCHIVE_STORY_SLUG}`;

export const journalLanguagePaths = {
  "/jurnal": "/en/journal",
  "/jurnal/winter-is-coming-lupul-si-lemnul-negru":
    "/en/journal/winter-is-coming-the-wolf-and-the-black-wood",
  "/jurnal/pisicuta-si-luna-ilustratia-de-pe-capac":
    "/en/journal/kitten-and-moon-the-picture-under-the-lid",
  "/jurnal/you-are-my-sunshine-un-dar-pentru-omul-tau":
    "/en/journal/you-are-my-sunshine-a-gift-for-your-person",
  "/jurnal/ce-poti-alege-in-atelierul-de-personalizare":
    "/en/journal/what-you-can-choose-in-the-personalisation-workshop",
  "/jurnal/cum-alegi-un-easybox-si-unde-vezi-termenul":
    "/en/journal/how-to-choose-an-easybox-and-where-to-see-the-delivery-estimate",
  "/jurnal/cat-de-mica-e-de-fapt-o-cutiuta-muzicala": "/en/journal/how-small-is-a-music-box-really",
} as const;
