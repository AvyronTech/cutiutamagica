import { describe, expect, it } from "vitest";
import { JOURNAL_ARCHIVE_STORY_PATH } from "@/features/journal/paths";
import { storefrontFooterContext } from "./storefront-footer";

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
  ])("keeps the complete shop footer on %s", (path) => {
    expect(storefrontFooterContext(path)).toBeNull();
  });

  it("uses the journal links and adds the way back only in an article", () => {
    const index = storefrontFooterContext("/jurnal")!;
    expect(storefrontFooterContext("/en/journal/")).toEqual(index);
    expect(index.kind).toBe("journal");
    expect(index.primary?.to).toBe("/produse");
    expect(index.links.map((link) => link.to)).toEqual([
      "/melodii",
      "/arhiva-colectiilor",
      "/ghid-cadouri-personalizate",
    ]);
    for (const path of ["/en/journal/independent-article", JOURNAL_ARCHIVE_STORY_PATH]) {
      const article = storefrontFooterContext(path)!;
      expect(article.kind).toBe("journal");
      expect(article.links.map((link) => link.to)).toEqual([
        "/jurnal",
        ...index.links.map((link) => link.to),
      ]);
    }
  });

  it("offers links that fit the archive, tools and legal pages", () => {
    const archive = storefrontFooterContext("/en/collection-archive")!;
    expect(archive.links.map((link) => link.to)).toContain("/melodii");
    expect(archive.links.map((link) => link.to)).not.toContain("/arhiva-colectiilor");
    const messages = storefrontFooterContext("/en/messages-and-wishes")!;
    expect(messages.primary?.to).toBe("/felicitari-personalizate");
    expect(messages.links.map((link) => link.to)).toContain("/asistent-cadouri");
    const privacy = storefrontFooterContext("/politica-de-confidentialitate")!;
    expect(privacy.primary).toBeUndefined();
    expect(privacy.links.map((link) => link.to)).toEqual(["/livrare", "/retur"]);
  });
});
