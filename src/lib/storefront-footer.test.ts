import { describe, expect, it } from "vitest";
import { JOURNAL_ARCHIVE_STORY_PATH } from "@/features/journal/paths";
import { storefrontFooterVariant } from "./storefront-footer";

describe("footer navigation by page", () => {
  it.each([
    "/",
    "/en",
    "/produse",
    "/en/music-box/harry-potter-hedwig",
    "/en/personalised-music-box",
    "/cos",
    "/comanda",
    "/en/account",
    "/en/delivery",
    "/retur",
    "/despre-noi",
    "/despre-cutiuta",
    "/en/corporate-gifts",
    "/cadouri-din-strainatate",
    "/en/collection-archive",
    "/melodii",
    "/en/messages-and-wishes",
    "/cadouri/aniversare-cuplu",
    "/en/gift-guides",
    "/articole/alt-articol",
    "/politica-de-confidentialitate",
    "/termeni-de-utilizare",
    "/retragere",
  ])("uses the complete home footer on %s", (path) => {
    expect(storefrontFooterVariant(path)).toBe("standard");
  });

  it.each([
    "/jurnal",
    "/en/journal/",
    "/en/journal/independent-article",
    JOURNAL_ARCHIVE_STORY_PATH,
  ])("uses the home layout with journal preferences on %s", (path) =>
    expect(storefrontFooterVariant(path)).toBe("journal"),
  );

  it.each(["/urmareste-comanda/123", "/dar/123", "/magic-id/123"])(
    "keeps a short utility footer in the direct-access flow %s",
    (path) => expect(storefrontFooterVariant(path)).toBe("compact"),
  );
});
