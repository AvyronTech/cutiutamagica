import { coreMessages } from "./core";
import type { MagicMessage } from "./types";

let full: Promise<MagicMessage[]> | undefined;

/** The birthday set ships with the page; the rest arrives on demand, once. */
export function loadFullCorpus(): Promise<MagicMessage[]> {
  full ??= Promise.all([
    import("./part-seasons"),
    import("./part-love"),
    import("./part-everyday"),
  ]).then(([seasons, love, everyday]) => [
    ...coreMessages,
    ...seasons.seasonMessages,
    ...love.loveMessages,
    ...everyday.everydayMessages,
  ]);
  full.catch(() => {
    full = undefined;
  });
  return full;
}
