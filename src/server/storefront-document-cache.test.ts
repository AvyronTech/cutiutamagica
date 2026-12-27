import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cacheableStorefrontDocument,
  renderStorefrontDocument,
  storefrontDocumentKey,
  storefrontSnapshotKind,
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
  it.each([
    "/cadouri/iubitori-de-pisici",
    "/cadouri-din-strainatate",
    "/en/send-a-gift-to-romania",
    "/en/gift-finder",
    "/mesaje-si-urari",
    "/en/greeting-card-maker",
    "/articole/o-melodie-pentru-o-pauza-fara-ecrane",
  ])("shares only clean public gift documents with commerce invalidation for %s", (path) => {
    expect(storefrontSnapshotKind(path)).toBe("commerce");
    expect(storefrontDocumentKey(page(path), "release", true)).toBeTruthy();
    expect(storefrontDocumentKey(page(path + "?message=private"), "release", true)).toBeNull();
    expect(
      storefrontDocumentKey(page(path, { headers: { cookie: "session=user" } }), "release", true),
    ).toBeNull();
    expect(storefrontSnapshotKind("/cadouri/unknown")).toBeNull();
  });

  it.each([
    "/cadouri/iubitori-de-pisici",
    "/produs-cutiuta-muzicala-pisicuta-si-luna",
    "/en/music-box/pisicuta-si-luna",
  ])("reuses the clean document for Google attribution on %s", (path) => {
    const clean = storefrontDocumentKey(page(path), "release", true);
    expect(clean).not.toBeNull();
    expect(storefrontDocumentKey(page(path + "?srsltid=source"), "release", true)?.url).toBe(
      clean?.url,
    );
    expect(
      storefrontDocumentKey(page(path + "?srsltid=source&message=private"), "release", true),
    ).toBeNull();
    expect(
      storefrontDocumentKey(
        page(path + "?srsltid=source", { headers: { cookie: "sessionid=private" } }),
        "release",
        true,
      ),
    ).toBeNull();
  });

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

describe("revisioned shared storefront snapshots", () => {
  const product = "/produs-cutiuta-muzicala-pisicuta-si-luna";
  function bindings() {
    const pending: Promise<unknown>[] = [];
    const local = new Map<string, Response>();
    const global = new Map<string, { data: string; metadata: unknown }>();
    vi.stubGlobal("caches", {
      open: async () => ({
        match: async (req: Request) => local.get(req.url)?.clone(),
        put: async (req: Request, response: Response) => local.set(req.url, response),
      }),
    });
    const ctx = {
      waitUntil: (p: Promise<unknown>) => pending.push(p),
    } as unknown as ExecutionContext;
    const shared = {
      getWithMetadata: vi.fn(async (key: string) => {
        const item = global.get(key);
        return item
          ? { value: new Response(item.data).body, metadata: item.metadata }
          : { value: null, metadata: null };
      }),
      put: vi.fn(async (key: string, value: ReadableStream, options: { metadata: unknown }) => {
        global.set(key, { data: await new Response(value).text(), metadata: options.metadata });
      }),
    };
    return { local, global, ctx, shared, finish: () => Promise.all(pending.splice(0)) };
  }
  it("reuses one public document across edge locations and validates the current revision on reload", async () => {
    const { local, shared, ctx, finish } = bindings();
    let rev = "1";
    const readRevision = vi.fn(async () => rev);
    const render = vi.fn(async (request: Request) => {
      expect(request.url).toBe(origin + product);
      expect(request.headers.has("cookie")).toBe(false);
      return new Response(`offer-${rev}`, { headers: { "content-type": "text/html" } });
    });
    const read = (request = page(product)) =>
      renderStorefrontDocument(
        request,
        "release",
        render,
        ctx,
        readRevision,
        shared as unknown as KVNamespace,
      );
    expect((await read()).headers.get("x-storefront-cache")).toBe("MISS");
    await finish();
    expect(shared.put).toHaveBeenCalledTimes(1);
    expect((await read()).headers.get("x-storefront-cache")).toBe("HIT");
    local.clear(); // a different Cloudflare location
    const sharedResponse = await read(
      page(product + "?utm_source=facebook", {
        headers: { cookie: "_ga=ok; _fbp=fb.1.2", "cache-control": "max-age=0" },
      }),
    );
    expect(sharedResponse.headers.get("x-storefront-cache")).toBe("SHARED");
    expect(await sharedResponse.text()).toBe("offer-1");
    expect(render).toHaveBeenCalledTimes(1);
    rev = "2"; // a sale, stock change or price revision
    const fresh = await read();
    expect(fresh.headers.get("x-storefront-cache")).toBe("MISS");
    expect(await fresh.text()).toBe("offer-2");
    await finish();
    expect(render).toHaveBeenCalledTimes(2);
  });
  it("never reuses or populates snapshots for private cookies, arbitrary queries, no-store or private routes", async () => {
    const { global, shared, ctx, finish } = bindings();
    const render = vi.fn(async () => html());
    const revision = vi.fn(async () => "1");
    for (const request of [
      page(product, { headers: { cookie: "__Host-cm_reviewer=secret" } }),
      page(product, { headers: { cookie: "_ga=ok; session=secret" } }),
      page(product + "?resume=sensitive"),
      page(product, { headers: { "cache-control": "no-store" } }),
      page("/cont"),
      page("/cos"),
      page("/comanda"),
      page("/admin"),
    ]) {
      await renderStorefrontDocument(
        request,
        "release",
        render,
        ctx,
        revision,
        shared as unknown as KVNamespace,
      );
    }
    await finish();
    expect(global.size).toBe(0);
    expect(shared.getWithMetadata).not.toHaveBeenCalled();
    expect(revision).not.toHaveBeenCalled();
  });
  it("keeps valid local rendering when the global budget is exhausted or a render used a degraded fallback", async () => {
    const { shared, ctx, local, finish } = bindings();
    const render = vi.fn(async () => html());
    const revision = vi.fn(async () => "1");
    const quota = vi.fn(async () => false);
    await renderStorefrontDocument(
      page(product),
      "release",
      render,
      ctx,
      revision,
      shared as unknown as KVNamespace,
      () => true,
      quota,
    );
    await finish();
    expect(quota).toHaveBeenCalledTimes(1);
    expect(shared.put).not.toHaveBeenCalled();
    expect(
      (
        await renderStorefrontDocument(
          page(product),
          "release",
          render,
          ctx,
          revision,
          shared as unknown as KVNamespace,
        )
      ).headers.get("x-storefront-cache"),
    ).toBe("HIT");
    local.clear();
    await renderStorefrontDocument(
      page(product),
      "release",
      render,
      ctx,
      revision,
      shared as unknown as KVNamespace,
      () => false,
    );
    await finish();
    expect(shared.put).not.toHaveBeenCalled();
    expect(local.size).toBe(0);
  });
  it("does not persist a stale XML fallback or write a snapshot during a revision race", async () => {
    const { ctx, shared, local, finish } = bindings();
    const xml = () =>
      new Response("<urlset/>", {
        headers: { "content-type": "application/xml", "x-sitemap-source": "stale-cache" },
      });
    await renderStorefrontDocument(
      page("/sitemap-products.xml?revision=release"),
      "release",
      async () => xml(),
      ctx,
      async () => "1",
      shared as unknown as KVNamespace,
    );
    await finish();
    expect(local.size).toBe(0);
    expect(shared.put).not.toHaveBeenCalled();
    const revision = vi.fn().mockResolvedValueOnce("1").mockResolvedValueOnce("2");
    await renderStorefrontDocument(
      page(product),
      "release",
      async () => html(),
      ctx,
      revision,
      shared as unknown as KVNamespace,
    );
    await finish();
    expect(shared.put).not.toHaveBeenCalled();
  });
});
