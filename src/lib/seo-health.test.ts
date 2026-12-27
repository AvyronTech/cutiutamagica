import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { inspectSeoResponse, SEO_ORIGIN } from "./seo-health";
const path = "/produse";
const html = (extra = "", canonical = SEO_ORIGIN + path) =>
  `<!doctype html><html lang="ro"><head><title>Catalog</title><meta name="description" content="Colecția magazinului"><link rel="canonical" href="${canonical}"><meta name="robots" content="index,follow"><meta property="og:image" content="${SEO_ORIGIN}/icon-192.png"><meta property="og:title" content="Catalog"><meta property="og:url" content="${canonical}">${extra}</head><body><main><h1>Cutiuțe muzicale</h1><p>Descoperă colecția de cutiuțe muzicale din lemn și melodii de poveste.</p><a href="/livrare">Livrare</a></main></body></html>`;
const headers = new Headers({ "content-type": "text/html" });
describe("SEO response checks", () => {
  it("requires informational markup for future models, preserving indexability and rejecting fake commerce", () => {
    const schema = {
      "@type": "WebPage",
      "@id": SEO_ORIGIN + path,
      url: SEO_ORIGIN + path,
      identifier: "CM-FUTURE",
      name: "Model viitor",
      description: "Avanpremieră",
      image: ["/image.webp"],
    };
    const check = (node: Record<string, unknown>, availability: "coming_soon" | "available") =>
      inspectSeoResponse(
        path,
        "page",
        {
          product: {
            availability,
            sku: "CM-FUTURE",
            price: availability === "available" ? 139 : undefined,
          },
        },
        200,
        headers,
        html(`<script type="application/ld+json">${JSON.stringify(node)}</script>`),
      );
    expect(check(schema, "coming_soon").issues).toEqual([]);
    expect(check(schema, "available").issues.map((i) => i.code)).toContain("product-schema");
    expect(
      check({ ...schema, "@type": "Product", sku: "CM-FUTURE" }, "coming_soon").issues.map(
        (i) => i.code,
      ),
    ).toContain("product-schema");
  });
  it("extracts useful SSR signals without inventing index status", () => {
    const r = inspectSeoResponse(path, "page", {}, 200, headers, html());
    expect(r.issues).toEqual([]);
    expect(r.observation.links).toEqual(["/livrare"]);
  });
  it("flags bad canonical, invalid JSON-LD, noindex and soft 404", () => {
    const r = inspectSeoResponse(
      path,
      "page",
      {},
      200,
      new Headers({ "content-type": "text/html", "x-robots-tag": "noindex" }),
      html('<script type="application/ld+json">{bad</script>', SEO_ORIGIN + "/bad").replace(
        "<h1>Cutiuțe muzicale</h1>",
        "<h1>Pagina nu a fost găsită</h1>",
      ),
    );
    expect(r.issues.map((i) => i.code)).toEqual(
      expect.arrayContaining(["canonical", "json-ld", "noindex", "soft-404"]),
    );
  });
  it("accepts XML-only discovery while still detecting missing or blocked sitemaps", () => {
    const robots = readFileSync("public/robots.txt", "utf8");
    const check = (body: string) =>
      inspectSeoResponse(
        "/robots.txt",
        "document",
        {},
        200,
        new Headers({ "content-type": "text/plain" }),
        body,
      ).issues;
    expect(check(robots)).toEqual([]);
    expect(check(robots.replace("/sitemap-index.xml", "/sitemap.xml"))[0]?.code).toBe(
      "robots-invalid",
    );
    expect(check(robots.replace("Allow: /", "Disallow: /"))[0]?.code).toBe("robots-invalid");
  });

  it("detects a repeated sitemap URL and wrong merchant price", () => {
    expect(
      inspectSeoResponse(
        "/sitemap.xml",
        "document",
        { urls: [SEO_ORIGIN + path] },
        200,
        headers,
        `<urlset><url><loc>${SEO_ORIGIN + path}</loc></url><url><loc>${SEO_ORIGIN + path}</loc></url></urlset>`,
      ).issues[0]?.code,
    ).toBe("sitemap-mismatch");
    expect(
      inspectSeoResponse(
        "/google-products.xml",
        "document",
        { merchant: [{ url: SEO_ORIGIN + path, sku: "CM1", price: 139 }] },
        200,
        headers,
        `<item><g:link>${SEO_ORIGIN + path}</g:link><g:id>CM1</g:id><g:availability>in_stock</g:availability><g:price>149.00 RON</g:price></item>`,
      ).issues[0]?.code,
    ).toBe("feed-mismatch");
  });
  it("distinguishes a noindex public filter from a private route", () => {
    const h = new Headers({ "x-robots-tag": "noindex, follow" });
    expect(
      inspectSeoResponse("/produse?q=x", "private", { publicExcluded: true }, 200, h).issues,
    ).toEqual([]);
    expect(inspectSeoResponse("/cont", "private", {}, 200, h).issues[0]?.code).toBe(
      "private-cache",
    );
    expect(
      inspectSeoResponse("/api/v1/admin/reviews", "private", { privateApi: true }, 200, h).issues[0]
        ?.code,
    ).toBe("private-indexing");
  });
});
