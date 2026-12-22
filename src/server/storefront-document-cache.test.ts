import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cacheableStorefrontDocument,
  renderStorefrontDocument,
  storefrontDocumentKey,
} from "./storefront-document-cache";

const origin = "https://cutiutamagica.eu";
const page = (path = "/", init?: RequestInit) =>
  new Request(origin + path, { ...init, headers: { accept: "text/html", ...init?.headers } });
const html = (headers?: Record<string, string>, status = 200) =>
  new Response("<!doctype html><title>Wooden music boxes</title>", {
    headers: { "content-type": "text/html; charset=utf-8", ...headers },
    status,
  });

afterEach(() => vi.unstubAllGlobals());

describe("public storefront document cache", () => {
  it("isolates locale, canonical URL and the exact Worker release", () => {
    const ro = storefrontDocumentKey(page(), "one")?.url;
    const en = storefrontDocumentKey(page("/en"), "one")?.url;
    expect(ro).toBe(origin + "/?__cm_release=one");
    expect(en).toBe(origin + "/en?__cm_release=one");
    expect(storefrontDocumentKey(page(), "two")?.url).not.toBe(ro);
    expect(storefrontDocumentKey(page("/en/music-box/one-ring"), "one")).toBeTruthy();
  });

  it.each(["/en", "/cadouri"])("uses the same cache entry for attribution on %s", (path) => {
    const attributed = page(path + "?utm_source=search&gclid=click", {
      headers: { cookie: "_ga=value; _ga_ABC123=session" },
    });
    expect(storefrontDocumentKey(attributed, "one")?.url).toBe(
      storefrontDocumentKey(page(path), "one")?.url,
    );
    expect(storefrontDocumentKey(page(path + "?utm_source=test&lang=ro"), "one")).toBeNull();
    expect(storefrontDocumentKey(page(path + "?__cm_release=other"), "one")).toBeNull();
    expect(
      storefrontDocumentKey(
        page(path, { headers: { cookie: "_ga=value; session=private" } }),
        "one",
      ),
    ).toBeNull();
    expect(
      storefrontDocumentKey(
        page(path, { headers: { cookie: "_ga=value, session=private" } }),
        "one",
      ),
    ).toBeNull();
  });

  it.each([
    "/admin",
    "/auth",
    "/cont",
    "/en/account",
    "/cos",
    "/en/cart",
    "/comanda",
    "/dar/qr",
    "/urmareste-comanda/token",
    "/personalizeaza?model=kitten",
    "/personalizeaza",
    "/en/personalised-music-box",
    "/produse?q=cadou",
  ])("excludes %s", (path) => {
    expect(storefrontDocumentKey(page(path), "one")).toBeNull();
  });

  it.each([
    ["cookie", "__Host-cm_reviewer=test"],
    ["authorization", "Bearer test"],
    ["cf-access-jwt-assertion", "test"],
    ["sec-fetch-dest", "empty"],
    ["cache-control", "max-age=0"],
    ["range", "bytes=0-5"],
    ["x-tss-serverfn", "true"],
  ])("bypasses requests with %s", (name, value) => {
    expect(storefrontDocumentKey(page("/", { headers: { [name]: value } }), "one")).toBeNull();
  });

  it.each([
    ["set-cookie", "private=value"],
    ["cache-control", "private, no-store"],
    ["vary", "Cookie"],
    ["x-robots-tag", "noindex"],
  ])("does not store a response with %s", (name, value) => {
    expect(cacheableStorefrontDocument(html({ [name]: value }))).toBe(false);
  });

  it("never stores failures and can serve the origin if cache lookup fails", async () => {
    const match = vi.fn().mockRejectedValue(new Error("unavailable"));
    const put = vi.fn();
    vi.stubGlobal("caches", { open: async () => ({ match, put }) });
    const response = await renderStorefrontDocument(page(), "one", async () => html({}, 503), {
      waitUntil: vi.fn(),
    } as unknown as ExecutionContext);
    expect(response.status).toBe(503);
    expect(put).not.toHaveBeenCalled();
  });

  it("invalidates a cached page when its catalog revision changes", async () => {
    const entries = new Map<string, Response>();
    vi.stubGlobal("caches", {
      open: async () => ({
        match: async (req: Request) => entries.get(req.url)?.clone(),
        put: async (req: Request, res: Response) => entries.set(req.url, res),
      }),
    });
    const ctx = { waitUntil: vi.fn() } as unknown as ExecutionContext;
    const render = vi.fn(async () => html());
    await renderStorefrontDocument(page("/produse"), "one", render, ctx, async () => "1");
    await renderStorefrontDocument(page("/produse"), "one", render, ctx, async () => "1");
    await renderStorefrontDocument(page("/produse"), "one", render, ctx, async () => "2");
    expect(render).toHaveBeenCalledTimes(2);
  });
  it("builds the cache from anonymous HTML and serves hits without re-rendering", async () => {
    const entries = new Map<string, Response>();
    vi.stubGlobal("caches", {
      open: async () => ({
        match: async (request: Request) => entries.get(request.url)?.clone(),
        put: async (request: Request, response: Response) => entries.set(request.url, response),
      }),
    });
    const ctx = { waitUntil: vi.fn() } as unknown as ExecutionContext;
    const render = vi.fn(async (request: Request) => {
      expect(request.headers.has("x-forwarded-host")).toBe(false);
      expect(request.headers.has("cookie")).toBe(false);
      expect(request.url).toBe(origin + "/en");
      return html();
    });
    const request = page("/en?utm_source=search", {
      headers: { "x-forwarded-host": "unused.example.test", cookie: "_ga=consented" },
    });
    const first = await renderStorefrontDocument(request, "one", render, ctx);
    const second = await renderStorefrontDocument(page("/en"), "one", render, ctx);
    expect(first.headers.get("x-storefront-cache")).toBe("MISS");
    expect(second.headers.get("x-storefront-cache")).toBe("HIT");
    expect(second.headers.get("cache-control")).toBe("private, max-age=0");
    expect(await first.text()).toBe(await second.text());
    expect(render).toHaveBeenCalledTimes(1);
  });
});
