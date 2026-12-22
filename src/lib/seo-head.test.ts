import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DEFAULT_SOCIAL_IMAGE, productShareImage, seoHead } from "./seo-head";

describe("seoHead", () => {
  it("builds a complete canonical social preview", () => {
    const head = seoHead({
      title: "O pagină | Cutiuța Magică",
      description: "O descriere clară și relevantă pentru previzualizare.",
      path: "/despre-noi",
    });

    expect(head.links).toEqual([
      { rel: "canonical", href: "https://cutiutamagica.eu/despre-noi" },
      { rel: "alternate", hrefLang: "ro", href: "https://cutiutamagica.eu/despre-noi" },
      { rel: "alternate", hrefLang: "en", href: "https://cutiutamagica.eu/en/about-us" },
      { rel: "alternate", hrefLang: "x-default", href: "https://cutiutamagica.eu/despre-noi" },
    ]);
    expect(head.meta).toEqual(
      expect.arrayContaining([
        { property: "og:image", content: DEFAULT_SOCIAL_IMAGE },
        { property: "og:site_name", content: "Cutiuța Magică" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:description", content: expect.stringContaining("descriere") },
        { name: "robots", content: "index, follow, max-image-preview:large" },
      ]),
    );
  });
  it("describes known social card dimensions without inventing product image dimensions", () => {
    const head = seoHead({
      path: "/produse",
      title: "Catalog",
      description: "Catalog",
      image: "/partajare/produse.jpg",
    });
    expect(head.meta).toContainEqual({ property: "og:image:width", content: "1200" });
    expect(head.meta).toContainEqual({ property: "og:image:height", content: "630" });
    expect(head.meta).toContainEqual({ property: "og:locale:alternate", content: "en_GB" });
    const product = seoHead({
      path: "/produs-cutiuta-muzicala-test",
      title: "Box",
      description: "Box",
      image: "/produse/test/card.webp",
    });
    expect(product.meta.some((m) => "property" in m && m.property === "og:image:width")).toBe(
      false,
    );
  });

  it("uses the corresponding social crop only for a certified catalog photo", () => {
    expect(productShareImage("https://cutiutamagica.eu/produse/kitten/card.webp")).toBe(
      "/partajare/produs-cutiuta-muzicala-pisicuta-si-luna.jpg",
    );
    expect(productShareImage("/produse/kitten/new-photo.webp")).toBe(
      "/produse/kitten/new-photo.webp",
    );
    expect(productShareImage("https://example.com/produse/kitten/card.webp")).toBe(
      "https://example.com/produse/kitten/card.webp",
    );
  });

  it("keeps a text-free shared image on the English and Romanian workshop pages", () => {
    for (const path of ["/personalizeaza", "/en/personalised-music-box"]) {
      expect(
        seoHead({
          path,
          title: "Workshop",
          description: "Workshop",
          image: "/partajare/personalizeaza-atelier.jpg",
          sharedImage: true,
        }).meta,
      ).toContainEqual({
        property: "og:image",
        content: "https://cutiutamagica.eu/partajare/personalizeaza-atelier.jpg",
      });
    }
  });

  it("strips attribution and sort from the canonical URL without changing the route", () => {
    const head = seoHead({
      path: "/produse?utm_source=campaign&sort=price",
      title: "Catalog",
      description: "Catalog",
    });
    expect(head.links).toContainEqual({
      rel: "canonical",
      href: "https://cutiutamagica.eu/produse",
    });
    expect(head.links).toContainEqual({
      rel: "alternate",
      hrefLang: "en",
      href: "https://cutiutamagica.eu/en/music-boxes",
    });
  });
  it("keeps transactional pages out of search while preserving their preview", () => {
    const head = seoHead({
      title: "Contul meu | Cutiuța Magică",
      description: "Spațiul privat al clientului.",
      path: "/cont",
      robots: "noindex, nofollow",
    });

    expect(head.meta).toContainEqual({ name: "robots", content: "noindex, nofollow" });
    expect(head.meta).toContainEqual({
      property: "og:url",
      content: "https://cutiutamagica.eu/cont",
    });
  });

  it("lets crawlers read public noindex pages so they can follow their links", () => {
    const head = seoHead({
      title: "Termeni | Cutiuța Magică",
      description: "Informații oficiale despre magazin.",
      path: "/termeni-de-utilizare",
      robots: "noindex, follow",
    });
    const robots = readFileSync(resolve("public/robots.txt"), "utf8");

    expect(head.meta).toContainEqual({ name: "robots", content: "noindex, follow" });
    expect(robots).not.toMatch(/Disallow: \/(auth|comanda|cont|personalizeaza)\b/);
    for (const path of ["sitemap-core.xml", "sitemap-products.xml", "sitemap-guides.xml"]) {
      expect(robots).toContain(`Sitemap: https://cutiutamagica.eu/${path}`);
    }
  });
});
