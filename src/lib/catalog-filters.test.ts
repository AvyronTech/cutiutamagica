import { describe, expect, it } from "vitest";
import { isAvailable } from "@/data/products";
import { products } from "@/data/products.fixture";
import {
  catalogCollections,
  filterCatalog,
  validateCatalogSearch,
  savedCatalogFilters,
} from "./catalog-filters";
import { collectionFor } from "./collections";
import {
  DEFAULT_CHAT_SIDE,
  CHAT_SIDE_KEY,
  preferredChatSide,
  oppositeSide,
  showFloatingCart,
} from "./floating-widgets";

describe("small catalogue browsing", () => {
  it("shows every model by default, with each model in exactly one landing collection", () => {
    expect(filterCatalog(products, {})).toHaveLength(products.length);
    const grouped = catalogCollections.flatMap((c) =>
      filterCatalog(products, { collection: c.id }),
    );
    expect(new Set(grouped.map((p) => p.id)).size).toBe(products.length);
    expect(grouped).toHaveLength(products.length);
    for (const collection of catalogCollections)
      expect(grouped.some((p) => collectionFor(p) === collection.id)).toBe(true);
  });
  it("finds Romanian text without diacritics and words in any order", () => {
    const matched = filterCatalog(products, { q: "  POTTER cutiuta  " });
    expect(matched.map((p) => p.id)).toContain("hp-keeper");
    expect(matched.every((p) => /Potter/.test(p.name))).toBe(true);
  });
  it("searches the displayed short title and its English translation", () => {
    const product = { ...products[0], shortName: "Pisicuță și Lună" };
    expect(filterCatalog([product], { q: "pisicuta luna" })).toEqual([product]);
    expect(
      filterCatalog([product], { q: "kitten moon" }, (value) =>
        value === "Pisicuță și Lună" ? "Kitten and Moon" : value,
      ),
    ).toEqual([product]);
  });
  it("combines search, collection and actual availability without leaking other collections", () => {
    expect(filterCatalog(products, { q: "Harry Potter", collection: "emotion" })).toEqual([]);
    const ready = filterCatalog(products, { available: true });
    expect(ready).toHaveLength(products.filter(isAvailable).length);
    expect(ready.every(isAvailable)).toBe(true);
    const emotion = {
      ...products[0],
      collection: "emotion" as const,
      availability: "out_of_stock" as const,
    };
    expect(filterCatalog([emotion], { collection: "story" })).toEqual([]);
    expect(filterCatalog([emotion], { collection: "emotion" })).toEqual([emotion]);
    expect(filterCatalog([emotion], { available: true })).toEqual([]);
  });
  it("ignores invalid URL filters, preserves typing spaces and bounds the query", () => {
    expect(validateCatalogSearch({ collection: "unknown", available: "false", q: 123 })).toEqual(
      {},
    );
    expect(validateCatalogSearch({ q: "Harry ", collection: "story", available: "true" })).toEqual({
      q: "Harry ",
      collection: "story",
      available: true,
    });
    expect(validateCatalogSearch({ q: "a".repeat(200) }).q).toHaveLength(100);
  });
});

describe("floating cart access", () => {
  it("keeps a compact cart available on public pages, including empty carts, and excludes private flows", () => {
    expect(showFloatingCart("/", 1)).toBe(true);
    expect(showFloatingCart("/en", 0)).toBe(true);
    expect(showFloatingCart("/cont", 1)).toBe(false);
    expect(showFloatingCart("/auth", 1)).toBe(false);
    expect(showFloatingCart("/produse", 0)).toBe(true);
    expect(showFloatingCart("/comanda/", 1)).toBe(false);
    expect(showFloatingCart("/admin/products", 1)).toBe(false);
    expect(showFloatingCart("/produse", 1)).toBe(true);
    expect(showFloatingCart("/produs-cutiuta-muzicala-harry-potter-hedwig", 1)).toBe(true);
  });
  it("starts opposite a right-hand chat and ignores invalid stored preferences", () => {
    expect(DEFAULT_CHAT_SIDE).toBe("right");
    expect(CHAT_SIDE_KEY).not.toBe("cutiuta:chat-side");
    expect(preferredChatSide(null, DEFAULT_CHAT_SIDE)).toBe("right");
    expect(preferredChatSide("invalid", DEFAULT_CHAT_SIDE)).toBe("right");
    expect(oppositeSide(preferredChatSide("right", DEFAULT_CHAT_SIDE))).toBe("left");
  });
  it("follows the opposite edge when the visitor moves the chat", () => {
    expect(oppositeSide("right")).toBe("left");
    expect(oppositeSide("left")).toBe("right");
  });
});

describe("saved commercial preferences", () => {
  it("expires saved filters and never restores free-text personal searches", () => {
    const now = Date.now();
    expect(
      savedCatalogFilters(
        JSON.stringify({
          at: now,
          filters: { q: "private@example.test", available: true, collection: "story" },
        }),
        now,
      ),
    ).toEqual({ available: true, collection: "story" });
    expect(
      savedCatalogFilters(
        JSON.stringify({ at: now - 31 * 86400000, filters: { available: true } }),
        now,
      ),
    ).toBeNull();
    expect(savedCatalogFilters("broken", now)).toBeNull();
  });
});
