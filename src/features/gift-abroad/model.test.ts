import { giftCardPrintHtml } from "./print-card";
import { describe, expect, it } from "vitest";
import { giftCountries, giftCardTemplates, GIFT_CARD_PRICE_BANI } from "@/lib/gift-cards";
import { languagePair, englishPaths } from "@/lib/store-languages";
import { renderSitemap } from "@/lib/seo-sitemap";
import { renderLlmsTxt } from "@/lib/seo-llms";
import { products } from "@/data/products";
import { giftStandardPrice } from "./model";
describe("gift abroad", () => {
  it("keeps preview pages out of published discovery documents while EN routing works", () => {
    const path = "/cadouri-din-strainatate";
    const en = "/en/send-a-gift-to-romania";
    expect(languagePair(path)).toEqual({ ro: path, en });
    expect(languagePair(en)).toEqual({ ro: path, en });
    expect(englishPaths[path]).toBeUndefined();
    expect(renderSitemap([])).not.toContain(en);
    expect(renderLlmsTxt([])).not.toContain(en);
  });
  it("keeps twelve distinct printable templates and quantity pricing", () => {
    expect(new Set(giftCardTemplates.map((x) => x.id)).size).toBe(12);
    expect(GIFT_CARD_PRICE_BANI).toBe(2500);
    expect(giftCountries).toContain("FR");
    const print = giftCardPrintHtml({
      templateId: "stars",
      message: "<script>alert(1)</script>",
      language: "en",
    });
    expect(print).not.toContain("<script>");
    expect(print).toContain("&lt;script&gt;");
    expect(print).toContain("A6 landscape");
    const product = { ...products.find((x) => x.id === "kitten")!, price: 119 };
    expect(giftStandardPrice(product, 2, 2, null)).toBe(10710);
    expect(giftStandardPrice(product, 3, 3, null)).toBe(10115);
  });
});
