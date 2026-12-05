import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { englishPaths, languagePair } from "./store-languages";
import { englishStore, type EnglishPath } from "@/data/english-store";
import { seoHead } from "./seo-head";
describe("English storefront discovery", () => {
  for (const [ro, en] of Object.entries(englishPaths))
    it(en, () => {
      expect(languagePair(ro)).toEqual(languagePair(en + "/"));
      const page = englishStore[en as EnglishPath];
      expect(page.intro.length).toBeGreaterThan(50);
      expect(existsSync("public/partajare/" + en.slice(1).replaceAll("/", "-") + ".jpg")).toBe(
        true,
      );
      for (const path of [ro, en]) {
        const head = seoHead({ path, title: page.title, description: page.intro });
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
