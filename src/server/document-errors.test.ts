import { describe, expect, it } from "vitest";
import { renderErrorPage } from "../lib/error-page";
import { normalizeDocumentError } from "./document-errors";

const navigation = (path = "/missing", method = "GET") =>
  new Request("https://cutiutamagica.eu" + path, { method, headers: { accept: "text/html" } });

describe("public error documents", () => {
  it("keeps each failure status, no-store, noindex and protocol-specific headers", async () => {
    for (const status of [
      400, 401, 403, 404, 405, 408, 410, 413, 415, 421, 422, 429, 500, 501, 502, 503, 504, 520, 522,
      530,
    ]) {
      const r = normalizeDocumentError(
        navigation(),
        new Response("secret@example.org / internal exception", {
          status,
          headers: {
            "retry-after": "60",
            "www-authenticate": "Bearer",
            allow: "GET, HEAD",
            etag: "old",
            "content-length": "44",
          },
        }),
      );
      expect(r.status).toBe(status);
      expect(r.headers.get("content-type")).toContain("text/html");
      expect(r.headers.get("cache-control")).toBe("private, no-store");
      expect(r.headers.get("x-robots-tag")).toBe("noindex, nofollow");
      expect(r.headers.get("retry-after")).toBe("60");
      expect(r.headers.get("www-authenticate")).toBe("Bearer");
      expect(r.headers.get("allow")).toBe("GET, HEAD");
      expect(r.headers.has("etag")).toBe(false);
      expect(r.headers.has("content-length")).toBe(false);
      const html = await r.text();
      expect(html).toContain(`HTTP ${status}`);
      expect(html).not.toContain("secret@example.org");
      expect(html).not.toContain("internal exception");
    }
  });
  it("does not replace API, server function, media, asset, non-HTML or POST responses", () => {
    const r = Response.json({ error: "private" }, { status: 403 });
    for (const request of [
      navigation("/api/v1/admin/orders"),
      navigation("/_serverFn/token"),
      navigation("/media/photo"),
      navigation("/assets/file.js"),
      navigation("/submit", "POST"),
      new Request("https://api.cutiutamagica.eu/v1/private", { headers: { accept: "text/html" } }),
      new Request("https://cutiutamagica.eu/private"),
    ]) {
      expect(normalizeDocumentError(request, r)).toBe(r);
    }
  });
  it("does not change successful documents or redirects", () => {
    for (const status of [200, 201, 301, 302, 308]) {
      const r = new Response("original", { status });
      expect(normalizeDocumentError(navigation(), r)).toBe(r);
    }
  });
  it("keeps HEAD bodyless and uses the request language without reflecting its URL", async () => {
    const r = normalizeDocumentError(
      navigation("/en/missing?secret=private", "HEAD"),
      new Response("private", { status: 404 }),
    );
    expect(await r.text()).toBe("");
    const en = await normalizeDocumentError(
      navigation("/en/missing?secret=private"),
      new Response("private", { status: 404 }),
    ).text();
    expect(en).toContain('<html lang="en">');
    expect(en).toContain('href="/en/music-boxes"');
    expect(en).not.toContain("secret=private");
    expect(en).not.toContain("<script");
    expect(en).not.toContain("onclick=");
  });
  it("uses staff sign-in on staff pages and never reflects an arbitrary login destination", async () => {
    const r = normalizeDocumentError(
      navigation("/admin/settings"),
      new Response(null, { status: 401 }),
    );
    expect(await r.text()).toContain('href="/auth"');
    const html = renderErrorPage({ status: 401, signInHref: '" onmouseover="alert(1)' as "/cont" });
    expect(html).toContain('href="/cont"');
    expect(html).not.toContain("onmouseover");
  });
  it("offers a dependency-free offline page with an order resubmission precaution", () => {
    const ro = renderErrorPage({ status: "offline" }),
      en = renderErrorPage({ status: "offline", english: true });
    expect(ro).toContain("e-mailul de confirmare");
    expect(en).toContain("confirmation email");
    for (const html of [ro, en]) {
      expect(html).toContain('href=""');
      expect(html).not.toMatch(/<script|<img|<link|@import|url\(/);
      expect(html).toContain('content="noindex, nofollow"');
    }
  });
});
