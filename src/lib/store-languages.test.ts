import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import {
  automaticStoreLanguagePath,
  isLanguageCrawler,
  englishPaths,
  languagePair,
} from "./store-languages";
import { seoHead } from "./seo-head";
describe("English storefront discovery", () => {
  for (const [ro, en] of Object.entries(englishPaths))
    it(en, () => {
      expect(languagePair(ro)).toEqual(languagePair(en + "/"));
      const shared = ro === "/melodii";
      const image = shared
        ? "/partajare/produse.jpg"
        : "/partajare/" + en.slice(1).replaceAll("/", "-") + ".jpg";
      expect(existsSync("public" + image)).toBe(true);
      for (const path of [ro, en]) {
        const head = seoHead({
          path,
          title: "Test",
          description: "Test",
          ...(shared ? { sharedImage: true, image } : {}),
        });
        if (path === en)
          expect(head.meta).toContainEqual({
            property: "og:image",
            content: "https://cutiutamagica.eu" + image,
          });
        if (ro === "/cos") {
          expect(head.meta).toContainEqual({ name: "robots", content: "noindex, follow" });
          expect(head.links.some((link) => link.rel === "alternate")).toBe(false);
          continue;
        }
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
    "/cadouri",
    "/termeni-de-utilizare",
    "/admin",
    "/en/checkout",
  ])
    expect(languagePair(page)).toBeNull();
});

// Search engines must see both canonical language URLs even with an English browser locale.
describe("language detection and crawlers", () => {
  const entry = {
    pathname: "/produse",
    languages: ["en-GB"],
    visited: false,
    internal: false,
    userAgent: "Mozilla/5.0",
  };
  it("selects English on direct entries and preserves configuration/tracking anchors", () => {
    expect(automaticStoreLanguagePath(entry)).toBe("/en/music-boxes");
    expect(
      automaticStoreLanguagePath({
        ...entry,
        pathname: "/personalizeaza",
        search: "?model=kitten&utm_source=gift",
        hash: "#atelier",
      }),
    ).toBe("/en/personalised-music-box?model=kitten&utm_source=gift#atelier");
    expect(automaticStoreLanguagePath({ ...entry, languages: ["fr-FR", "en-US"] })).toBe(
      "/en/music-boxes",
    );
  });
  it("respects explicit choices, sessions, direct EN URLs and unsupported pages", () => {
    for (const change of [
      { preferred: "ro" },
      { visited: true },
      { internal: true },
      { interacting: true },
      { pathname: "/en/music-boxes" },
      { pathname: "/comanda" },
      { languages: ["ro-RO", "en-US"] },
      { userAgent: "Googlebot/2.1" },
    ])
      expect(automaticStoreLanguagePath({ ...entry, ...change })).toBeNull();
    expect(automaticStoreLanguagePath({ ...entry, languages: ["ro-RO"], preferred: "en" })).toBe(
      "/en/music-boxes",
    );
  });
  it.each([
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)",
    "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
    "WhatsApp/2.26.1 A",
    "SkypeUriPreview/0.5",
    "Slack-ImgProxy/0.19",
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

it("keeps the bilingual account private", () => {
  const pair = { ro: "/cont", en: "/en/account" };
  expect(languagePair(pair.ro)).toEqual(pair);
  expect(languagePair(pair.en)).toEqual(pair);
  expect(Object.values(englishPaths)).not.toContain(pair.en);
  const head = seoHead({
    path: pair.en,
    title: "Account",
    description: "Account",
    robots: "noindex, nofollow",
  });
  expect(head.links).toEqual([{ rel: "canonical", href: "https://cutiutamagica.eu/en/account" }]);
  expect(head.meta).toContainEqual({ name: "robots", content: "noindex, nofollow" });
});
