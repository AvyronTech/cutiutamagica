/** Explicit bilingual editorial routes; kept independent of the store's translated route aliases. */
export function isJournalPath(pathname: string): boolean {
  return /^\/(?:jurnal|en\/journal)(?:\/|$)/.test(pathname);
}
