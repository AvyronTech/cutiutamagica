import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it("starts after consent, strips private URL data and disposes the tag on withdrawal", async () => {
  const page = new URL("https://cutiutamagica.eu/produse?email=private@example.test#token");
  let consent = false;
  const target = {
    dataLayer: [] as ArrayLike<unknown>[],
    document: { createElement: () => ({}), head: { appendChild: vi.fn() } },
  };
  const frame = { contentWindow: target, remove: vi.fn(), onload: () => {} };
  const append = vi.fn();
  vi.stubGlobal("location", page);
  vi.stubGlobal("window", {
    location: page,
    localStorage: {
      getItem: () =>
        JSON.stringify({
          necessary: true,
          experience: consent,
          marketing: false,
          savedAt: new Date().toISOString(),
        }),
    },
  });
  vi.stubGlobal("document", {
    referrer: "https://www.google.ro/search?q=private",
    title: "Cutiuțe muzicale",
    createElement: () => frame,
    body: { appendChild: append },
  });
  const { googlePageView, googleShopEvent } = await import("./google-analytics");
  googlePageView();
  expect(append).not.toHaveBeenCalled();
  consent = true;
  googlePageView();
  googlePageView();
  frame.onload();
  expect(append).toHaveBeenCalledTimes(1);
  expect(target.document.head.appendChild).toHaveBeenCalledTimes(1);
  googleShopEvent("begin_checkout", { currency: "RON", value: 119 });
  expect(target.dataLayer.map((args) => Array.from(args))).toContainEqual([
    "set",
    "send_page_view",
    false,
  ]);
  const events = target.dataLayer
    .map((args) => Array.from(args))
    .filter((args) => args[0] === "event");
  expect(events.map((e) => e[1])).toEqual(["page_view", "begin_checkout"]);
  expect(events[0][2]).toMatchObject({
    page_location: "https://cutiutamagica.eu/produse",
    page_referrer: "https://www.google.ro",
  });
  expect(JSON.stringify(events)).not.toContain("private");
  consent = false;
  googlePageView();
  expect(frame.remove).toHaveBeenCalledOnce();
  consent = true;
  page.pathname = "/cont";
  googlePageView();
  expect(append).toHaveBeenCalledTimes(1);
});
