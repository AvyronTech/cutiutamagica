import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const source = readFileSync(new URL("../../../public/sw.js", import.meta.url), "utf8");
function worker(fetch = vi.fn(async () => new Response("personal page"))) {
  const handlers: Record<string, (event: unknown) => void> = {};
  const cache = { addAll: vi.fn(async () => undefined), match: vi.fn(), put: vi.fn() };
  const caches = {
    open: vi.fn(async () => cache),
    match: vi.fn(async () => new Response("fixed public offline page")),
  };
  runInNewContext(source, {
    self: {
      addEventListener: (type: string, handler: (e: unknown) => void) => (handlers[type] = handler),
      location: { origin: "https://cutiutamagica.eu" },
      skipWaiting: vi.fn(),
    },
    fetch,
    caches,
    URL,
    Response,
  });
  function navigate(path: string) {
    let response: Promise<Response> | undefined;
    handlers.fetch({
      request: { url: "https://cutiutamagica.eu" + path, method: "GET", mode: "navigate" },
      respondWith: (p: Promise<Response>) => (response = p),
    });
    return response!;
  }
  return { handlers, cache, caches, navigate };
}

describe("offline privacy boundary", () => {
  it("pre-caches only two fixed public documents", async () => {
    const w = worker();
    let installed: Promise<unknown> | undefined;
    w.handlers.install({ waitUntil: (p: Promise<unknown>) => (installed = p) });
    await installed;
    expect(w.cache.addAll.mock.calls[0]).toEqual([["/offline.html", "/offline-en.html"]]);
  });
  it("never stores online navigation responses, including private pages", async () => {
    const w = worker();
    for (const path of [
      "/",
      "/admin/orders",
      "/cont",
      "/en/account",
      "/comanda",
      "/en/customize",
    ]) {
      expect(await (await w.navigate(path)).text()).toBe("personal page");
    }
    expect(w.cache.put).not.toHaveBeenCalled();
    expect(w.caches.open).not.toHaveBeenCalled();
    expect(w.caches.match).not.toHaveBeenCalled();
  });
  it("shows only the fixed offline screen on network failure, keeping 503/no-store/noindex", async () => {
    const w = worker(
      vi.fn(async () => {
        throw new TypeError("network unavailable");
      }),
    );
    for (const path of ["/admin/orders", "/comanda", "/en/music-boxes"]) {
      const r = await w.navigate(path);
      expect(r.status).toBe(503);
      expect(r.headers.get("cache-control")).toBe("private, no-store");
      expect(r.headers.get("x-robots-tag")).toBe("noindex, nofollow");
      expect(await r.text()).toBe("fixed public offline page");
    }
    expect(w.caches.match.mock.calls.at(-1)).toEqual(["/offline-en.html"]);
    expect(w.cache.put).not.toHaveBeenCalled();
  });
  it("does not intercept API fetches or resubmit writes", () => {
    const w = worker();
    const respondWith = vi.fn();
    for (const [path, method, mode] of [
      ["/api/v1/admin/orders", "GET", "cors"],
      ["/comanda", "POST", "navigate"],
      ["/_serverFn/token", "POST", "cors"],
    ]) {
      w.handlers.fetch({
        request: { url: "https://cutiutamagica.eu" + path, method, mode },
        respondWith,
      });
    }
    expect(respondWith).not.toHaveBeenCalled();
  });
});
