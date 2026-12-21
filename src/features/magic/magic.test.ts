import { describe, expect, it } from "vitest";
import { pdfPageSize } from "./card-export";
import {
  CARD_FORMATS,
  CARD_TEMPLATES,
  DEFAULT_CARD,
  layoutCard,
  parseCardState,
  wrapLines,
} from "./card-render";
import { coreMessages } from "./corpus/core";
import { loadFullCorpus } from "./corpus/load";
import { budgetOptions, giftTags, recommendGifts, type GiftProduct } from "./gift-engine";
import { customKey, parseFavorites, parseTransfer, toggleFavorite } from "./local-store";
import {
  cleanInput,
  generateOriginalMessage,
  composeMessage,
  filterMessages,
  messagePool,
  pickVariant,
  sortMessages,
} from "./message-engine";
import { MAGIC_TOOLS, magicPair, magicPaths } from "./paths";
import { magicCopy, magicHead } from "./seo";
import { LENGTHS, OCCASIONS, RECIPIENTS, STYLES, TONES } from "./taxonomy";
import { englishPaths, languageAlternates, languagePair } from "@/lib/store-languages";
import { renderSitemap, renderTextSitemap } from "@/lib/seo-sitemap";

const box = (slug: string, over: Partial<GiftProduct> = {}): GiftProduct => ({
  slug,
  name: slug,
  tagline: "",
  melody: null,
  price: 119,
  imageUrl: null,
  availability: "available",
  collection: "story",
  ...over,
});

describe("canonical digital experience pages", () => {
  it("publishes three bilingual pages and consolidates both old message paths", async () => {
    const { publicCanonicalRedirect } = await import("@/lib/seo-url-integrity");
    const { storefrontMenuKeys } = await import("@/lib/storefront-navigation");
    expect(publicCanonicalRedirect("/biblioteca-mesaje")).toBe("/mesaje-si-urari");
    expect(publicCanonicalRedirect("/generator-mesaje")).toBe("/mesaje-si-urari");
    expect(publicCanonicalRedirect("/en/message-generator")).toBe("/en/messages-and-wishes");
    expect(magicPair("/produse")).toBeNull();
    const xml = renderSitemap([]) + renderTextSitemap([]);
    for (const id of MAGIC_TOOLS) {
      const p = magicPaths[id];
      expect(languagePair(p.en)).toEqual(p);
      expect(languageAlternates(p.ro)).toHaveLength(3);
      expect(englishPaths[p.ro]).toBe(p.en);
      expect(xml).toContain(p.ro);
      expect(xml).toContain(p.en);
      const head = magicHead(id);
      expect(head.meta.find((m) => "name" in m && m.name === "robots")).toMatchObject({
        content: "index, follow, max-image-preview:large",
      });
      expect(head.links.find((l) => l.rel === "canonical")).toMatchObject({
        href: `https://cutiutamagica.eu${p.ro}`,
      });
      expect(head.links.filter((l) => "hrefLang" in l)).toHaveLength(3);
      expect(magicCopy[id].ro.faq.length).toBeGreaterThanOrEqual(3);
    }
    expect(storefrontMenuKeys("/").slice(1, 3)).toEqual(["about", "archive"]);
    expect(storefrontMenuKeys("/")).not.toContain("gifts");
  });
  it("composes meaningful fallback text in both languages when a template is missing", () => {
    const criteria = {
      occasion: "wedding",
      recipient: "friend",
      tone: "solemn",
      length: "long",
    } as const;
    expect(generateOriginalMessage(criteria, "ro")).toContain("viață");
    expect(generateOriginalMessage(criteria, "en")).toContain("life together");
    expect(generateOriginalMessage({ occasion: "", recipient: "friend" }, "ro")).toContain(
      "gând bun",
    );
    expect(generateOriginalMessage(criteria, "ro", 1)).not.toBe(
      generateOriginalMessage(criteria, "ro", 0),
    );
  });
});

describe("message corpus", () => {
  it("holds at least 300 unique bilingual messages with valid categories", async () => {
    const all = await loadFullCorpus();
    expect(all.length).toBeGreaterThanOrEqual(300);
    expect(new Set(all.map((m) => m.id)).size).toBe(all.length);
    expect(new Set(all.map((m) => m.ro)).size).toBe(all.length);
    expect(new Set(all.map((m) => m.en)).size).toBe(all.length);
    for (const m of all) {
      expect(m.ro.trim().length).toBeGreaterThan(20);
      expect(m.en.trim().length).toBeGreaterThan(20);
      expect(m.ro).not.toMatch(/[şţŞŢ<>{}]/);
      expect(m.en).not.toMatch(/[ăâîșț<>{}]/i);
      expect(m.occasion in OCCASIONS).toBe(true);
      expect(m.recipient in RECIPIENTS).toBe(true);
      expect(m.tone in TONES).toBe(true);
      expect(m.style in STYLES).toBe(true);
      expect(m.length in LENGTHS).toBe(true);
    }
    for (const occasion of Object.keys(OCCASIONS))
      expect(all.filter((m) => m.occasion === occasion).length).toBeGreaterThanOrEqual(15);
    for (const length of Object.keys(LENGTHS))
      expect(all.some((m) => m.length === length)).toBe(true);
    expect(coreMessages.length).toBeGreaterThanOrEqual(24);
  });
});

describe("message engine", () => {
  it("combines search and filters, ignoring diacritics", async () => {
    const all = await loadFullCorpus();
    const found = filterMessages(all, { q: "mama", occasion: "christmas" }, "ro");
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((m) => m.occasion === "christmas" && /mam[ăa]/i.test(m.ro))).toBe(true);
    expect(filterMessages(all, { q: "zzzqqq" }, "ro")).toEqual([]);
    const forMum = sortMessages(
      filterMessages(all, { recipient: "mama", occasion: "birthday" }, "ro"),
      "relevance",
      "ro",
      "mama",
    );
    expect(forMum[0]!.recipient).toBe("mama");
    expect(forMum.every((m) => m.recipient === "mama" || m.recipient === "any")).toBe(true);
    const short = sortMessages(all, "short", "en");
    expect(short[0]!.en.length).toBeLessThanOrEqual(short[short.length - 1]!.en.length);
  });

  it("never repeats a variant until every one was shown", async () => {
    const all = await loadFullCorpus();
    const { pool, relaxed } = messagePool(all, { occasion: "birthday", recipient: "mama" });
    expect(relaxed).toEqual([]);
    expect(pool.length).toBeGreaterThanOrEqual(4);
    expect(pool.every((m) => m.recipient === "mama")).toBe(true);
    const thin = messagePool(all, { occasion: "easter", recipient: "sibling" }).pool;
    expect(thin.some((m) => m.recipient === "any")).toBe(true);
    const seen = new Set<string>();
    let last: string | undefined;
    for (let i = 0; i < pool.length; i++) {
      const pick = pickVariant(pool, seen, 42, last);
      expect(pick.exhausted).toBe(false);
      expect(seen.has(pick.message!.id)).toBe(false);
      seen.add(pick.message!.id);
      last = pick.message!.id;
    }
    const again = pickVariant(pool, seen, 42, last);
    expect(again.exhausted).toBe(true);
    expect(again.message!.id).not.toBe(last);
  });

  it("widens the choice openly when nothing matches exactly", async () => {
    const all = await loadFullCorpus();
    const { pool, relaxed } = messagePool(all, {
      occasion: "easter",
      recipient: "teacher",
      tone: "funny",
      length: "long",
    });
    expect(pool.length).toBeGreaterThan(0);
    expect(relaxed.length).toBeGreaterThan(0);
    expect(pickVariant([], new Set(), 1).message).toBeNull();
  });

  it("adds the name and signature only when given, and bounds user input", () => {
    expect(composeMessage("La mulți ani!", { tone: "warm" }, "ro")).toBe("La mulți ani!");
    expect(
      composeMessage("La mulți ani!", { name: " Ioana ", signature: "Andrei", tone: "warm" }, "ro"),
    ).toBe("Dragă Ioana,\n\nLa mulți ani!\n\nCu drag,\nAndrei");
    expect(
      composeMessage(
        "Happy birthday!",
        { name: "Emma", signature: "James", tone: "romantic" },
        "en",
      ),
    ).toBe("Dear Emma,\n\nHappy birthday!\n\nAll my love,\nJames");
    expect(cleanInput("a\u0000b\u200Bc\u202E", 10)).toBe("abc");
    expect(cleanInput("x".repeat(100), 40)).toHaveLength(40);
    expect(cleanInput(undefined, 40)).toBe("");
    expect(cleanInput("Șțăîâ ȘȚĂÎÂ", 40)).toBe("Șțăîâ ȘȚĂÎÂ");
  });
});

describe("local favourites and transfer", () => {
  it("accepts only well-formed stored data", () => {
    expect(
      parseFavorites(
        '[{"key":"birthday-1"},{"key":"birthday-1"},{"key":"<script>"},{"key":"c:abc","text":"Salut"},7]',
      ),
    ).toEqual([{ key: "birthday-1" }, { key: "c:abc", text: "Salut" }]);
    expect(parseFavorites("not json")).toEqual([]);
    expect(parseFavorites('{"key":"a"}')).toEqual([]);
    expect(
      parseTransfer('{"text":"Salut","recipient":"mama","occasion":"../x","extra":1}'),
    ).toEqual({
      text: "Salut",
      recipient: "mama",
    });
    expect(parseTransfer("[]")).toBeNull();
    expect(parseTransfer('{"text":""}')).toBeNull();
  });

  it("adds, removes and clears favourites", () => {
    const one = toggleFavorite([], { key: "birthday-1" });
    const two = toggleFavorite(one, { key: customKey("Salut"), text: "Salut" });
    expect(two).toHaveLength(2);
    expect(toggleFavorite(two, { key: "birthday-1" })).toEqual([
      { key: customKey("Salut"), text: "Salut" },
    ]);
    expect(customKey("Salut")).toBe(customKey("Salut"));
    expect(customKey("Salut")).toMatch(/^c:[a-z0-9]+$/);
  });
});

describe("gift finder", () => {
  const catalog = Object.keys(giftTags).map((slug) => box(slug));

  it("recommends only real, orderable products that match an answer", () => {
    const { main, alternatives } = recommendGifts(catalog, {
      recipient: "tata",
      theme: "adventure",
    });
    expect(main?.product.slug).toBe("starwars-dad");
    expect(main?.reasons).toEqual(["theme", "recipient"]);
    expect(alternatives.length).toBeLessThanOrEqual(2);
    expect(alternatives.every((a) => a.reasons.length > 0)).toBe(true);
    expect(recommendGifts(catalog, {}).main).toBeNull();
    expect(recommendGifts([], { recipient: "mama" }).main).toBeNull();
  });

  it("never offers out-of-stock or unpriced products and prefers what can be ordered now", () => {
    const stock = [
      box("sunshine", { availability: "out_of_stock" }),
      box("fairy", { price: null }),
      box("kitten", { availability: "coming_soon" }),
      box("hp-always"),
    ];
    const love = recommendGifts(stock, { recipient: "partner", occasion: "love", theme: "tender" });
    expect(love.main?.product.slug).toBe("hp-always");
    expect([love.main, ...love.alternatives].map((m) => m?.product.slug)).not.toContain("sunshine");
    expect(
      recommendGifts([box("sunshine", { availability: "out_of_stock" })], { recipient: "mama" })
        .main,
    ).toBeNull();
  });

  it("derives budget steps from catalogue prices and respects the limit", () => {
    expect(budgetOptions(catalog)).toEqual([]);
    const mixed = [
      box("sunshine", { price: 119 }),
      box("fairy", { price: 149 }),
      box("kitten", { price: 99 }),
    ];
    expect(budgetOptions(mixed)).toEqual([99, 119, 149]);
    const cheap = recommendGifts(mixed, { recipient: "child", budget: 99 });
    expect(cheap.main?.product.slug).toBe("kitten");
    expect(cheap.overBudget).toBe(2);
    expect(recommendGifts(mixed, { recipient: "grand", budget: 99 }).main).toBeNull();
  });

  it("falls back to the catalogue collection for a product it has no notes on", () => {
    const fresh = [box("model-nou", { collection: "emotion" })];
    expect(recommendGifts(fresh, { theme: "tender" }).main?.product.slug).toBe("model-nou");
    expect(recommendGifts(fresh, { recipient: "mama" }).main).toBeNull();
  });
});

describe("greeting cards", () => {
  const measure = (font: string) => {
    const size = Number(/(\d+)px/.exec(font)?.[1] ?? 10);
    return (text: string) => text.length * size * 0.5;
  };

  it("offers 10 to 15 templates with three palettes each", () => {
    expect(CARD_TEMPLATES.length).toBeGreaterThanOrEqual(10);
    expect(CARD_TEMPLATES.length).toBeLessThanOrEqual(15);
    expect(new Set(CARD_TEMPLATES.map((t) => t.id)).size).toBe(CARD_TEMPLATES.length);
    for (const template of CARD_TEMPLATES)
      for (const palette of template.palettes)
        for (const color of palette) expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("uses exact print dimensions for A6", () => {
    expect(CARD_FORMATS.a6.mm).toEqual([105, 148]);
    // 300 dpi: 105 mm = 1240 px, 148 mm = 1748 px.
    expect(CARD_FORMATS.a6.w).toBe(Math.round((105 / 25.4) * 300));
    expect(CARD_FORMATS.a6.h).toBe(Math.round((148 / 25.4) * 300));
    const [w, h] = pdfPageSize("a6");
    expect(w).toBeCloseTo(297.64, 1);
    expect(h).toBeCloseTo(419.53, 1);
    expect(pdfPageSize("square")).toEqual([810, 810]);
  });

  it("wraps text, keeps line breaks and splits words that are too long", () => {
    expect(wrapLines("unu doi trei", 70, (t) => t.length * 10)).toEqual(["unu doi", "trei"]);
    expect(wrapLines("sus\n\njos", 100, (t) => t.length * 10)).toEqual(["sus", "", "jos"]);
    expect(wrapLines("abcdefghij", 40, (t) => t.length * 10)).toEqual(["abcd", "efgh", "ij"]);
    expect(wrapLines("Să-ți fie ziua bună", 1000, (t) => t.length * 10)).toEqual([
      "Să-ți fie ziua bună",
    ]);
  });

  it("shrinks long text to fit and says when it cannot", () => {
    const long = { ...DEFAULT_CARD, title: "La mulți ani!", message: "cuvânt ".repeat(60) };
    const fitted = layoutCard(long, 1080, 1080, measure);
    expect(fitted.fits).toBe(true);
    expect(fitted.scale).toBeLessThan(1);
    const fixed = layoutCard({ ...long, autoFit: false }, 1080, 1080, measure);
    expect(fixed.scale).toBe(1);
    expect(fixed.fits).toBe(false);
    const short = layoutCard({ ...DEFAULT_CARD, title: "Salut" }, 1080, 1080, measure);
    expect(short).toMatchObject({ fits: true, scale: 1 });
    const impossible = layoutCard(
      { ...DEFAULT_CARD, message: "cuvânt ".repeat(85) },
      1080,
      1080,
      (font) => (t) => t.length * Number(/(\d+)px/.exec(font)?.[1] ?? 10) * 4,
    );
    expect(impossible.fits).toBe(false);
  });

  it("reopens a saved card with only known values", () => {
    const parsed = parseCardState(
      {
        template: "nu-exista",
        palette: 9,
        format: "poster",
        title: "x".repeat(200),
        font: "comic",
        scale: 99,
        color: "red",
        align: "justify",
        autoFit: false,
      },
      cleanInput,
    );
    expect(parsed).toMatchObject({
      template: CARD_TEMPLATES[0]!.id,
      palette: 0,
      format: "square",
      font: "serif",
      scale: 1.4,
      color: "",
      align: "center",
      position: "middle",
      autoFit: false,
    });
    expect(parsed!.title).toHaveLength(60);
    expect(parseCardState("nope", cleanInput)).toBeNull();
    expect(
      parseCardState({ ...DEFAULT_CARD, color: "#AbCdEf", palette: 2 }, cleanInput),
    ).toMatchObject({ color: "#AbCdEf", palette: 2 });
  });
});
