import { existsSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { type Product } from "@/data/products";
import { products } from "@/data/products.fixture";
import { englishPaths, languagePair } from "@/lib/store-languages";
import { needsStorefrontPricing } from "@/lib/storefront-pricing";
import { floatingWidgetMode } from "@/lib/floating-widgets";
import { collectionCopy, collectionRooms, historicalBoxes } from "./model";

vi.mock("@/lib/store-pricing.functions", () => ({ getStorePricing: vi.fn() }));

const seed = products.find((p) => p.id === "kitten")!;
function product(id: string, availability: Product["availability"]): Product {
  return { ...seed, id, availability };
}

describe("collection archive", () => {
  it("preserves four distinct historical editions outside the current catalog", () => {
    expect(historicalBoxes).toHaveLength(4);
    expect(new Set(historicalBoxes.map((p) => p.id)).size).toBe(4);
    for (const box of historicalBoxes) {
      expect(products.some((p) => p.id === box.id)).toBe(false);
      for (const lang of ["ro", "en"] as const) {
        expect(box.story[lang].length).toBeGreaterThan(100);
        expect(box.motif[lang]).toBeTruthy();
      }
      for (const width of [768, 1600, 3840])
        expect(existsSync(`public/arhiva/${box.id}-${width}.webp`)).toBe(true);
    }
  });
  it("uses live availability and retains temporarily unavailable models in their own collection", () => {
    const current = product("kitten", "available");
    const depleted = product("sunshine", "out_of_stock");
    const future = product("future-model", "coming_soon");
    expect(collectionRooms([current, depleted, future])).toEqual({
      current: [current, depleted],
      upcoming: [future],
    });
    expect(collectionRooms([])).toEqual({ current: [], upcoming: [] });
  });
  it("provides localized current product titles without changing the melody from catalog", () => {
    expect(collectionCopy(seed, "ro").title).toBe("Pisicuță și Lună");
    expect(collectionCopy(seed, "en").title).toBe("Kitten and Moon");
    expect(collectionCopy(product("new-box", "available"), "en").description).not.toContain(
      seed.tagline,
    );
  });
  it("shares storefront data and reserves both paths for the later editorial release", () => {
    const ro = "/arhiva-colectiilor";
    const en = "/en/collection-archive";
    expect(languagePair(ro)).toEqual({ ro, en });
    expect(languagePair(en)).toEqual({ ro, en });
    expect(englishPaths[ro]).toBe(en);
    for (const path of [ro, en]) {
      expect(needsStorefrontPricing(path)).toBe(true);
      expect(floatingWidgetMode(path)).toBe("off");
    }
  });
  it("contains responsive images for every room and social cover", () => {
    for (const name of ["hero", "past", "current", "future"])
      for (const width of [768, 1600, 3840])
        expect(existsSync(`public/arhiva/${name}-${width}.webp`)).toBe(true);
    for (const name of ["arhiva-colectiilor", "en-collection-archive"])
      expect(existsSync(`public/partajare/${name}.jpg`)).toBe(true);
  });
});
