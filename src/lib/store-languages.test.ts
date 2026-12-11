import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { isLanguageCrawler, englishPaths, languagePair } from "./store-languages";
import { seoHead } from "./seo-head";
describe("English storefront discovery", () => {
  for (const [ro, en] of Object.entries(englishPaths))
    it(en, () => {
      expect(languagePair(ro)).toEqual(languagePair(en + "/"));
      expect(existsSync("public/partajare/" + en.slice(1).replaceAll("/", "-") + ".jpg")).toBe(
        true,
      );
      for (const path of [ro, en]) {
        const head = seoHead({ path, title: "Test", description: "Test" });
        if (path === en)
          expect(head.meta).toContainEqual({
            property: "og:image",
            content:
              "https://cutiutamagica.eu/partajare/" + en.slice(1).replaceAll("/", "-") + ".jpg",
          });
        for (const [hrefLang, route] of [
          ["ro", ro],
          ["en", en],
          ["x-default", ro],
        ])
          expect(head.links).toContainEqual({
            rel: "alternate",
            hrefLang,
            href: "https://cutiutamagica.eu" + route,
          });
      }
    });
});

it("maps a product both ways and keeps pages outside the bilingual storefront in Romanian", () => {
  const product = {
    ro: "/produs-cutiuta-muzicala-pisicuta-si-luna",
    en: "/en/music-box/pisicuta-si-luna",
  };
  expect(languagePair(product.ro)).toEqual(product);
  expect(languagePair(product.en)).toEqual(product);
  for (const page of [
    "/comanda",
    "/auth",
    "/cont",
    "/cadouri",
    "/termeni-de-utilizare",
    "/admin",
    "/en/checkout",
  ])
    expect(languagePair(page)).toBeNull();
});

// Search engines must see both canonical language URLs even with an English browser locale.
describe("language detection and crawlers", () => {
  it.each([
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)",
    "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
    "Mozilla/5.0 AppleWebKit/537.36 (compatible; GPTBot/1.0)",
  ])("retains the requested URL for %s", (agent) => {
    expect(isLanguageCrawler(agent)).toBe(true);
  });
  it("keeps automatic language selection for a normal mobile visitor", () => {
    expect(
      isLanguageCrawler(
        "Mozilla/5.0 (Linux; Android 11; moto g power) AppleWebKit/537.36 Chrome/157.0.0.0 Mobile Safari/537.36",
      ),
    ).toBe(false);
  });
});
