import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { readProductDiscovery, safeJsonLd } from "./product-discovery";
import {
  DISCOVERY_UPDATED,
  GIFT_HUB_IMAGE,
  GIFT_HUB_UPDATED,
  giftGuide,
  giftGuides,
} from "@/data/gift-guides";
import {
  EDITORIAL_PUBLISHED,
  editorialArticles,
  editorialArticlePath,
  editorialImage,
  findEditorialArticle,
} from "@/data/editorial-articles";
import { renderLlmsTxt } from "./seo-llms";
import {
  isGuideSitemapPath,
  renderProductSitemap,
  renderSitemapIndex,
  renderSitemap,
  renderTextSitemap,
  sitemapEntries,
} from "./seo-sitemap";
import type { SitemapProduct } from "./seo-sitemap";

describe("product discovery and search metadata", () => {
  it("keeps the static guide sitemap aligned with canonical guide routes", () => {
    const xml = readFileSync(resolve("public/sitemap-guides.xml"), "utf8");
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
    const expected = [...renderSitemap([]).matchAll(/<loc>([^<]+)<\/loc>/g)]
      .map((match) => match[1])
      .filter((url) => isGuideSitemapPath(new URL(url).pathname));
    expect(urls).toEqual(expected);
    expect(new Set(urls).size).toBe(expected.length);
    expect((xml.match(/<lastmod>/g) ?? []).length).toBe(expected.length);
    expect(xml).toContain(
      `<loc>https://cutiutamagica.eu/cadouri</loc><lastmod>${GIFT_HUB_UPDATED}</lastmod>`,
    );
    for (const guide of giftGuides)
      expect(xml).toContain(
        `<loc>https://cutiutamagica.eu/cadouri/${guide.slug}</loc><lastmod>${DISCOVERY_UPDATED}</lastmod>`,
      );
    expect(renderSitemap([])).toContain(`https://cutiutamagica.eu${GIFT_HUB_IMAGE}`);
    const core = readFileSync(resolve("public/sitemap-core.xml"), "utf8");
    const coreUrls = [...core.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
    const allStaticUrls = [...renderSitemap([]).matchAll(/<url><loc>([^<]+)<\/loc>/g)].map(
      (match) => match[1],
    );
    expect(coreUrls).toEqual(
      allStaticUrls.filter((url) => !isGuideSitemapPath(new URL(url).pathname)),
    );
    expect(new Set([...coreUrls, ...urls]).size).toBe(coreUrls.length + urls.length);
    const dynamicEntries = new Map(
      [...renderSitemap([]).matchAll(/<url><loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g)].map(
        (m) => [m[1], m[2]],
      ),
    );
    for (const [, url, lastmod] of core.matchAll(
      /<url><loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g,
    ))
      expect(lastmod).toBe(dynamicEntries.get(url));
    const robots = readFileSync(resolve("public/robots.txt"), "utf8");
    for (const path of [
      "sitemap-core.xml",
      "sitemap-products.xml",
      "sitemap-guides.xml",
      "sitemap-index.xml",
    ])
      expect(robots).toContain(`Sitemap: https://cutiutamagica.eu/${path}`);
  });
  it("declares XML discovery endpoints and keeps the text mirror usable independently", () => {
    const robots = readFileSync(resolve("public/robots.txt"), "utf8");
    const xml = readFileSync(resolve("public/sitemap.xml"), "utf8").trim();
    expect(xml).toBe(renderSitemapIndex().trim());
    expect(readFileSync(resolve("public/sitemap-index.xml"), "utf8").trim()).toBe(xml);
    expect(xml).toContain("sitemap-core.xml</loc><lastmod>2026-12-27</lastmod>");
    expect(robots).not.toContain("Sitemap: https://cutiutamagica.eu/sitemap.txt");
    expect(renderTextSitemap([])).toContain("https://cutiutamagica.eu/melodii");
    for (const agent of ["DeepseekBot", "xAI-Bot"])
      expect(robots).toContain(`User-agent: ${agent}\nDisallow: /`);
  });

  it("uses the same verified change date for related RO and EN pages", () => {
    const dates = new Map(
      sitemapEntries([{ slug: "kitten", imageUrl: null, gallery: [], updatedAt: "invalid" }]).map(
        ({ path, lastmod }) => [path, lastmod],
      ),
    );
    for (const [ro, en] of [
      ["/despre-cutiuta", "/en/how-a-music-box-works"],
      ["/cadouri-corporate", "/en/corporate-gifts"],
    ]) {
      expect(dates.get(ro)).toBe("2026-12-27");
      expect(dates.get(en)).toBe(dates.get(ro));
    }
    for (const [ro, en] of [
      ["/jurnal", "/en/journal"],
      ["/despre-noi", "/en/about-us"],
      ["/cadouri-din-strainatate", "/en/send-a-gift-to-romania"],
      ["/arhiva-colectiilor", "/en/collection-archive"],
      ["/personalizeaza", "/en/personalised-music-box"],
      ["/livrare", "/en/delivery"],
      ["/melodii", "/en/melodies"],
      ["/asistent-cadouri", "/en/gift-finder"],
      ["/mesaje-si-urari", "/en/messages-and-wishes"],
    ]) {
      expect(dates.get(ro)).toBe("2026-12-27");
      expect(dates.get(en)).toBe(dates.get(ro));
    }
    expect(dates.has("/en/music-box/pisicuta-si-luna")).toBe(true);
    expect(dates.get("/en/music-box/pisicuta-si-luna")).toBeUndefined();
  });

  it("publishes original articles with canonical images and discovery links", () => {
    const sitemap = renderSitemap([]);
    const llms = renderLlmsTxt([]);
    expect(editorialArticles).toHaveLength(4);
    expect(new Set(editorialArticles.map(({ image }) => image)).size).toBe(4);
    expect(findEditorialArticle("inexistent")).toBeUndefined();
    for (const article of editorialArticles) {
      const url = "https://cutiutamagica.eu" + editorialArticlePath(article.slug);
      expect(findEditorialArticle(article.slug)).toEqual(article);
      expect(sitemap).toContain(`<loc>${url}</loc><lastmod>${EDITORIAL_PUBLISHED}</lastmod>`);
      expect(sitemap).toContain(
        `<image:loc>https://cutiutamagica.eu${editorialImage(article)}</image:loc>`,
      );
      expect(llms).toContain(url);
      expect(JSON.stringify(article)).not.toMatch(/harry potter|hp-keeper/i);
      for (const suffix of ["-1600.jpg", "-800.jpg", "-4x3.jpg", "-square.jpg"]) {
        const image = readFileSync(resolve("public" + article.image + suffix));
        expect(image.subarray(0, 2).toString("hex")).toBe("ffd8");
      }
    }
  });
  it("has distinct valid editorial profiles for all ten models", () => {
    const entries = Object.values(
      JSON.parse(readFileSync(resolve("content/product-discovery.json"), "utf8")),
    ) as Array<
      Record<string, unknown> & {
        title: string;
        description: string;
        keywords: string[];
        guides: string[];
      }
    >;
    expect(entries).toHaveLength(10);
    expect(new Set(entries.map((p) => p.title)).size).toBe(10);
    expect(new Set(entries.map((p) => p.intro)).size).toBe(10);
    for (const entry of entries) {
      expect(readProductDiscovery(entry)).not.toBeNull();
      expect(entry.title.length).toBeLessThanOrEqual(70);
      expect(entry.description.length).toBeLessThanOrEqual(180);
      expect(entry.keywords.join(", ").length).toBeLessThanOrEqual(1200);
      expect(entry.guides.every((slug) => giftGuide(slug))).toBe(true);
    }
  });
  it("rejects invalid editorial data and unknown occasion routes", () => {
    expect(readProductDiscovery("invalid json")).toBeNull();
    expect(
      readProductDiscovery({
        intro: "x",
        audience: "x",
        moments: [],
        occasions: [],
        guides: ["not-a-guide"],
      }),
    ).toBeNull();
    expect(giftGuide("invented-page")).toBeUndefined();
  });
  it("publishes distinct, substantial search guides backed by real catalog products", () => {
    const productIds = new Set([
      "hp-keeper",
      "got-winter",
      "sunshine",
      "kitten",
      "halloween",
      "falling-in-love",
    ]);
    expect(giftGuide("craciun")).toBeUndefined();
    expect(giftGuide("iubitori-de-pisici")?.productIds).toEqual(["kitten"]);
    expect(giftGuide("valentines-day")?.productIds[0]).toBe("kitten");
    expect(giftGuides.length).toBeGreaterThanOrEqual(16);
    expect(new Set(giftGuides.map((guide) => guide.slug)).size).toBe(giftGuides.length);
    expect(new Set(giftGuides.map((guide) => guide.title)).size).toBe(giftGuides.length);
    for (const guide of giftGuides) {
      expect(guide.description.length).toBeGreaterThan(90);
      expect(guide.description.length).toBeLessThanOrEqual(180);
      expect(guide.intro.length).toBeGreaterThan(140);
      expect(guide.sections).toHaveLength(3);
      expect(guide.productIds.length).toBeGreaterThan(0);
      expect(guide.productIds.every((id) => productIds.has(id))).toBe(true);
    }
  });
  it("keeps every requested recipient page distinct and practically useful", () => {
    const recipientSlugs = [
      "pentru-iubita",
      "pentru-iubit",
      "pentru-sora",
      "pentru-mama",
      "pentru-colega",
      "secret-santa",
    ];
    const recipientGuides = recipientSlugs.map((slug) => giftGuide(slug));
    expect(recipientGuides.every(Boolean)).toBe(true);
    expect(new Set(recipientGuides.map((guide) => guide?.intro)).size).toBe(recipientSlugs.length);
    expect(new Set(recipientGuides.map((guide) => guide?.description)).size).toBe(
      recipientSlugs.length,
    );
    for (const guide of recipientGuides) {
      expect(guide?.decisionGuide?.checkpoints).toHaveLength(3);
      expect(guide?.decisionGuide?.messagePrompts).toHaveLength(3);
      expect(guide?.decisionGuide?.avoid.length).toBeGreaterThan(80);
    }
  });
  it("keeps administrator content from closing JSON-LD script elements", () => {
    const value = { name: '</script><script>alert("x")</script>' };
    const serialized = safeJsonLd(value);
    expect(serialized).not.toContain("<");
    expect(JSON.parse(serialized)).toEqual(value);
  });
  it("escapes image URLs and omits invalid media protocols and dates", () => {
    const products = [
      { slug: "music & joy", imageUrl: "/photo.webp?a=1&b=2", updatedAt: "2026-09-23T12:00:00Z" },
      { slug: "future", imageUrl: "javascript:alert(1)", updatedAt: "invalid" },
    ] as SitemapProduct[];
    const xml = renderSitemap(products);
    expect(xml).toContain("/produs-cutiuta-muzicala-music-joy</loc>");
    expect(xml).toContain("photo.webp?a=1&amp;b=2");
    expect(xml).not.toContain("javascript:");
    expect(xml).not.toContain("invalid");
    const invalidMediaEntry = xml.match(
      /<url><loc>https:\/\/cutiutamagica\.eu\/produs-cutiuta-muzicala-future<\/loc>(.*?)<\/url>/,
    )?.[1];
    expect(invalidMediaEntry).toBeDefined();
    expect(invalidMediaEntry).not.toMatch(/<image:image>|<lastmod>/);
  });
  it("does not invent product URLs when the published catalog is empty", () => {
    const xml = renderSitemap([]);
    expect(xml).not.toContain("/produs-cutiuta-muzicala-");
    expect(xml).toContain("https://cutiutamagica.eu/cadouri");
  });
  it("keeps the text sitemap aligned with the XML sitemap", () => {
    const products = [
      { slug: "got-winter", imageUrl: "/produse/got-winter/card.webp", updatedAt: "2026-10-20" },
    ] as SitemapProduct[];
    const xml = renderSitemap(products);
    const urls = [...xml.matchAll(/<url><loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
    expect(renderTextSitemap(products).trimEnd().split("\n")).toEqual(urls);
    const productUrls = [
      ...renderProductSitemap(products).matchAll(/<url><loc>([^<]+)<\/loc>/g),
    ].map((match) => match[1]);
    expect(productUrls).toEqual([
      "https://cutiutamagica.eu/produs-cutiuta-muzicala-winter-is-coming",
      "https://cutiutamagica.eu/en/music-box/winter-is-coming",
    ]);
  });

  it("links only published reciprocal language alternates in both XML sitemaps", () => {
    const product = {
      slug: "got-winter",
      imageUrl: "/produse/got-winter/card.webp",
      updatedAt: "2026-10-20",
      gallery: [],
    };
    const xml = renderSitemap([product]);
    const home = [
      ...xml.matchAll(/<url><loc>https:\/\/cutiutamagica\.eu(?:\/|\/en)<\/loc>(.*?)<\/url>/g),
    ];
    expect(home).toHaveLength(2);
    for (const [, entry] of home) {
      expect(entry).toContain('hreflang="ro" href="https://cutiutamagica.eu/"');
      expect(entry).toContain('hreflang="en" href="https://cutiutamagica.eu/en"');
      expect(entry).toContain('hreflang="x-default" href="https://cutiutamagica.eu/"');
    }
    expect(xml).not.toContain("/en/cart");
    for (const [, entry] of renderProductSitemap([product]).matchAll(/<url>(.*?)<\/url>/g)) {
      expect(entry).toContain(
        'hreflang="en" href="https://cutiutamagica.eu/en/music-box/winter-is-coming"',
      );
      expect(entry).toContain(
        'hreflang="ro" href="https://cutiutamagica.eu/produs-cutiuta-muzicala-winter-is-coming"',
      );
    }
  });
});
