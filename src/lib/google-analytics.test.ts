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
  const { googlePageView, googleShopEvent, googlePurchase } = await import("./google-analytics");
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
  page.pathname = "/cos";
  googleShopEvent("view_cart", {
    currency: "RON",
    value: 119,
    items: [{ item_id: "CM-SUNSHINE", price: 119, quantity: 1 }],
  });
  page.pathname = "/comanda";
  googlePurchase(
    {
      orderId: "test-order",
      orderNumber: "test-number",
      publicToken: "secret-token",
      subtotal: 119,
      discount: 10,
      total: 120.99,
      currency: "RON",
      shipping: 11.99,
      shippingPending: false,
      analyticsItems: [{ item_id: "CM-SUNSHINE", item_name: "Sunshine", price: 109, quantity: 1 }],
    },
    [{ id: "private-studio-id", qty: 1 }],
  );
  const commercialEvents = target.dataLayer
    .map((args) => Array.from(args))
    .filter((args) => args[0] === "event");
  expect(commercialEvents).toContainEqual([
    "event",
    "view_cart",
    expect.objectContaining({ items: [{ item_id: "CM-SUNSHINE", price: 119, quantity: 1 }] }),
  ]);
  expect(commercialEvents).toContainEqual([
    "event",
    "purchase",
    expect.objectContaining({
      value: 109,
      shipping: 11.99,
      transaction_id: "test-order",
      items: [{ item_id: "CM-SUNSHINE", item_name: "Sunshine", price: 109, quantity: 1 }],
    }),
  ]);
  expect(JSON.stringify(commercialEvents)).not.toMatch(
    /secret-token|test-number|private-studio-id/,
  );
  consent = false;
  googlePageView();
  expect(frame.remove).toHaveBeenCalledOnce();
  consent = true;
  for (const pathname of ["/cont", "/en/account"]) {
    page.pathname = pathname;
    googlePageView();
    expect(append).toHaveBeenCalledTimes(1);
  }
});

it("measures navigation and contact actions without collecting query data or duplicating share clicks", async () => {
  const page = new URL("https://cutiutamagica.eu/produse");
  let consent = true;
  const target = {
    dataLayer: [] as ArrayLike<unknown>[],
    document: { createElement: () => ({}), head: { appendChild: vi.fn() } },
  };
  const frame = { contentWindow: target, remove: vi.fn(), onload: () => {} };
  const listeners = new Map<string, (e: unknown) => void>();
  class Anchor {
    constructor(
      public href: string,
      public share = false,
    ) {}
    getAttribute() {
      return this.href;
    }
    closest(selector: string): unknown {
      if (selector === "a[href]") return this;
      return selector === ".product-share" && this.share ? this : null;
    }
  }
  vi.stubGlobal("Element", Anchor);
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
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
  vi.stubGlobal("document", {
    title: "Catalog",
    referrer: "",
    createElement: () => frame,
    body: { appendChild: vi.fn() },
    addEventListener: (name: string, handler: (e: unknown) => void) => listeners.set(name, handler),
    removeEventListener: vi.fn(),
  });
  const { listenGoogleConsent } = await import("./google-analytics");
  const stop = listenGoogleConsent();
  frame.onload();
  const click = (href: string, share = false) =>
    listeners.get("click")!({ target: new Anchor(href, share) });
  click("/en/music-boxes?email=private@example.test#token");
  click("https://wa.me/?text=private");
  click("/cont?email=private@example.test");
  click("/en/account?email=private@example.test");
  click("https://wa.me/?text=private", true);
  const events = target.dataLayer
    .map((args) => Array.from(args))
    .filter((args) => args[0] === "event");
  expect(events.map((e) => e[1])).toEqual(["page_view", "navigation_click", "contact_click"]);
  expect(JSON.stringify(events)).not.toContain("private");
  consent = false;
  click("/livrare");
  expect(
    target.dataLayer.map((args) => Array.from(args)).filter((args) => args[0] === "event"),
  ).toHaveLength(3);
  stop();
});

it.each([
  ["facebook", "organic_social", "facebook", "cadouri_dec2026"],
  ["instagram", "organic_social", "instagram", "cadouri_dec2026"],
  ["instagram", "story", "instagram", "halloween_2026"],
  ["facebook", "reel", "facebook", "halloween_2026"],
  ["", "", undefined, "halloween_2026"],
  ["facebook", "private@example.test", undefined, "halloween_2026"],
  ["facebook", "organic_social", "facebook", "private-token"],
])(
  "isolates campaign attribution for %s / %s after consent",
  async (source, medium, expected, campaign) => {
    const page = new URL("https://cutiutamagica.eu/produs-cutiuta-muzicala-pisicuta-si-luna");
    if (source)
      page.search = new URLSearchParams({
        utm_source: source,
        utm_medium: medium,
        utm_campaign: campaign ?? "",
        utm_content: "private-token",
        email: "private@example.test",
        token: "secret-token",
      }).toString();
    page.hash = "#private-fragment";
    let consent = false;
    const target = {
      dataLayer: [] as ArrayLike<unknown>[],
      document: {
        createElement: () => ({}),
        head: { appendChild: vi.fn() },
      },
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
      referrer: "",
      title: "Product",
      createElement: () => frame,
      body: { appendChild: append },
    });
    const { googlePageView, googleShopEvent } = await import("./google-analytics");
    googlePageView();
    expect(append).not.toHaveBeenCalled();
    expect(target.dataLayer).toEqual([]);
    consent = true;
    googlePageView();
    frame.onload();
    googlePageView();
    page.pathname = "/cos";
    page.search =
      "?utm_source=instagram&utm_medium=organic_social&utm_campaign=halloween_2026&token=secret-token";
    googleShopEvent("view_cart", {});
    const commands = target.dataLayer.map((args) => Array.from(args));
    const campaigns = commands.filter((args) => args[0] === "set" && typeof args[1] === "object");
    expect(campaigns).toEqual(
      expected
        ? [
            [
              "set",
              {
                campaign_source: expected,
                campaign_medium: "organic_social",
                ...(["halloween_2026", "cadouri_dec2026"].includes(campaign ?? "")
                  ? { campaign_name: campaign }
                  : {}),
              },
            ],
          ]
        : [],
    );
    if (expected)
      expect(commands.indexOf(campaigns[0])).toBeLessThan(
        commands.findIndex((args) => args[0] === "config"),
      );
    expect(commands.filter((args) => args[0] === "event").map((args) => args[1])).toEqual([
      "page_view",
      "page_view",
      "view_cart",
    ]);
    expect(JSON.stringify(commands)).not.toMatch(/private|secret-token|utm_|#/);
  },
);
