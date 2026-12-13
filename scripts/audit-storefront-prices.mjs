import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { productPublicSlug, productIdFromPublicSlug } from "../src/lib/product-url.ts";
const origin = process.env.STOREFRONT_PREVIEW || "https://cutiutamagica.eu";
const output = process.env.PRICE_QA_OUTPUT || ".local-artifacts/price-scenarios";
await mkdir(output, { recursive: true });
const catalog = (await (await fetch(origin + "/api/v1/catalog/products")).json()).data.filter(
  (p) => p.availability === "available",
);
const prices = new Map(catalog.map((p) => [p.slug, p]));
const amount = (text) => {
  const raw = text.replace(/[^0-9.,]/g, "");
  const m = raw.match(/[.,](\d{1,2})$/);
  return m
    ? Number(raw.slice(0, -m[0].length).replace(/[.,]/g, "") + "." + m[1])
    : Number(raw.replace(/[.,]/g, ""));
};
const results = [];
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
});
try {
  for (const en of [false, true]) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: en ? "en-GB" : "ro-RO",
      isMobile: true,
      hasTouch: true,
      reducedMotion: "reduce",
    });
    await context.addInitScript(() => {
      sessionStorage.setItem("cutiuta:language-visited", "1");
      localStorage.setItem(
        "cutiuta:cookie-consent:v1",
        JSON.stringify({
          necessary: true,
          experience: false,
          marketing: false,
          savedAt: new Date().toISOString(),
        }),
      );
    });
    const p = await context.newPage();
    p.setDefaultTimeout(20000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const ready = async () => {
      await p.waitForFunction(() => !!document.body.dataset.storeWidgetMode);
      await p.locator(".page-story-loader").waitFor({ state: "hidden" });
    };
    const verifyPrice = async (node, product, qty) => {
      assert.equal(
        amount(await node.locator(".product-price__current").textContent()),
        product.price * qty,
      );
      if (product.originalPrice > product.price)
        assert.equal(amount(await node.locator("del").textContent()), product.originalPrice * qty);
    };
    for (const product of catalog) {
      const path =
        (en ? "/en/music-box/" : "/produs-cutiuta-muzicala-") + productPublicSlug(product.slug);
      const ssr = await context.newPage();
      await ssr.route("**/*", (route) =>
        route.request().resourceType() === "script" ? route.abort() : route.continue(),
      );
      await ssr.goto(origin + path);
      await verifyPrice(ssr.locator(".product-detail-price .product-price"), product, 1);
      const schemas = await ssr.locator('script[type="application/ld+json"]').allTextContents();
      const offers = [];
      const walk = (v) => {
        if (!v || typeof v !== "object") return;
        if (v["@type"] === "Offer") offers.push(v);
        for (const x of Object.values(v))
          if (typeof x === "object") Array.isArray(x) ? x.forEach(walk) : walk(x);
      };
      schemas.map(JSON.parse).forEach(walk);
      assert.ok(offers.some((o) => Number(o.price) === product.price && o.priceCurrency === "RON"));
      await ssr.close();
      await p.goto(origin + path);
      await ready();
      const main = p.locator(".product-detail-price .product-price"),
        controls = p.locator(".product-quantity-control");
      for (const qty of [1, 2, 5]) {
        while (Number((await controls.locator("output").textContent()).trim()) < qty)
          await controls.locator("button").last().click();
        await verifyPrice(main, product, qty);
        await verifyPrice(p.locator(".product-mobile-buy-bar .product-price"), product, qty);
        results.push({
          en,
          surface: "product-and-mobile-bar",
          product: product.slug,
          quantity: qty,
          total: product.price * qty,
          ssrOffer: product.price,
        });
      }
    }
    for (const search of ["", "?q=&available=true"]) {
      await p.goto(origin + (en ? "/en/music-boxes" : "/produse") + search);
      await ready();
      const cards = p.locator(".catalog-grid .catalog-product");
      for (const card of await cards.all()) {
        const href = await card.locator("a").first().getAttribute("href");
        const slug = productIdFromPublicSlug(
          href.replace(/^.*(?:produs-cutiuta-muzicala-|en\/music-box\/)/, ""),
        );
        const product = prices.get(slug);
        assert.ok(product, href);
        await verifyPrice(card.locator(".product-price"), product, 1);
        results.push({
          en,
          surface: "catalog",
          filtered: !!search,
          product: slug,
          total: product.price,
        });
      }
    }
    const cases = [
      [{ id: "kitten", qty: 1 }],
      [{ id: "kitten", qty: 2 }],
      [{ id: "kitten", qty: 5 }],
      catalog.map((p) => ({ id: p.slug, qty: 1 })),
      [
        { id: "kitten", qty: 2 },
        { id: "sunshine", qty: 1 },
      ],
    ];
    for (const lines of cases) {
      await p.evaluate(
        (lines) =>
          localStorage.setItem(
            "cm_cart",
            JSON.stringify(
              lines.map((i) => ({ ...i, price: 75, unitPrice: 75, promotion: { unitPrice: 75 } })),
            ),
          ),
        lines,
      );
      await p.reload();
      await ready();
      await p.locator(".store-cart-bubble").click();
      const panel = p.locator(".cart-panel");
      await panel.locator(".cart-item").first().waitFor();
      let total = 0;
      for (const row of await panel.locator(".cart-item").all()) {
        const href = await row.locator("a").first().getAttribute("href");
        const id = productIdFromPublicSlug(
          href.replace(/^.*(?:produs-cutiuta-muzicala-|en\/music-box\/)/, ""),
        );
        const qty = Number((await row.locator("output").textContent()).trim());
        assert.equal(qty, lines.find((i) => i.id === id).qty);
        await verifyPrice(row.locator(".product-price"), prices.get(id), qty);
        total += prices.get(id).price * qty;
      }
      assert.equal(amount(await panel.locator(".cart-summary .font-display").textContent()), total);
      if (en && lines.length === 1 && lines[0].qty === 1)
        await p.screenshot({ path: `${output}/english-single-current-price.png` });
      results.push({ en, surface: "saved-cart-with-obsolete-price-fields", lines, total });
      await p.keyboard.press("Escape");
    }
    assert.deepEqual(errors, []);
    await context.close();
    console.log(
      "PASS",
      en ? "EN" : "RO",
      catalog.length,
      "products; quantities 1/2/5; SSR+offers; catalog+filters; saved carts",
    );
  }
} finally {
  await browser.close();
}
await writeFile(
  `${output}/results.json`,
  JSON.stringify(
    {
      catalog: catalog.map((p) => ({
        slug: p.slug,
        price: p.price,
        originalPrice: p.originalPrice,
      })),
      promotion: "inactive offer scenario (verify authoritative promotion state before running)",
      checks: results,
    },
    null,
    2,
  ),
);
