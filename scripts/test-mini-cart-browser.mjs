import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";

const origin = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8108";
const output = process.env.CART_QA_OUTPUT || ".local-artifacts/catalog-mini-cart";
const chosen = process.env.CART_QA_CASES?.split(",");
const baseline = process.env.CART_QA_BASELINE === "1";
// Active offers are explicit test fixtures; never infer one from a price seen in a preview.
const promotion = process.env.CART_QA_ACTIVE_PROMOTION
  ? JSON.parse(process.env.CART_QA_ACTIVE_PROMOTION)
  : null;
const catalog = (await (await fetch(origin + "/api/v1/catalog/products")).json()).data;
const basePrice = (id) => catalog.find((p) => p.slug === id).price;
const amount = (text) => {
  const raw = text.replace(/[^0-9.,]/g, "");
  const match = raw.match(/[.,](\d{1,2})$/);
  return match
    ? Number(raw.slice(0, -match[0].length).replace(/[.,]/g, "") + "." + match[1])
    : Number(raw.replace(/[.,]/g, ""));
};

await mkdir(output, { recursive: true });
const ids = ["kitten", "sunshine", "halloween", "hp-keeper", "got-winter"];
const results = [];
for (const [name, width, engine, en] of [
  ["small-phone", 320, chromium, false],
  ["english", 390, chromium, true],
  ["tablet", 768, chromium, false],
  ["desktop", 1440, chromium, false],
  ["webkit", 390, webkit, false],
].filter(([name]) => !chosen || chosen.includes(name))) {
  const browser = await engine.launch({
    executablePath:
      engine === webkit
        ? process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE
        : process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  });
  try {
    const p = await browser.newPage({
      viewport: { width, height: 844 },
      locale: en ? "en-GB" : "ro-RO",
      isMobile: width < 768,
      hasTouch: width < 768,
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(20000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript((ids) => {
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
      if (!sessionStorage.getItem("cart-qa-seeded")) {
        localStorage.setItem("cm_cart", JSON.stringify(ids.map((id) => ({ id, qty: 1 }))));
        sessionStorage.setItem("cart-qa-seeded", "1");
      }
    }, ids);
    for (const search of ["?q=&available=true", ""]) {
      await p.goto(origin + (en ? "/en/music-boxes" : "/produse") + search);
      await p.waitForFunction(() => !!document.body.dataset.storeWidgetMode);
      await p.locator(".page-story-loader").waitFor({ state: "hidden" });
      await p.evaluate(() => document.fonts.ready);
      if (!baseline) {
        assert.equal(await p.locator("body").getAttribute("data-store-widget-mode"), "cart");
        assert.equal(await p.locator(".chat-widget, .floating-contacts").count(), 0);
        const grid = p.locator(".catalog-grid");
        assert.ok(
          Math.abs(
            (await grid.boundingBox()).x + (await grid.boundingBox()).width / 2 - width / 2,
          ) < 2,
        );
        if (width < 540) {
          const box = await grid.locator(".catalog-product").first().boundingBox();
          assert.ok(Math.abs(box.x + box.width / 2 - width / 2) < 2);
        }
        assert.equal(
          await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
          false,
        );
      }
    }
    const trigger = p.locator(".store-cart-bubble");
    const panel = p.locator(".cart-panel");
    const open = async () => {
      await trigger.click();
      await panel.waitFor();
      await panel.locator("ul > li").first().waitFor();
    };
    await open();
    if (baseline) {
      const heights = await panel
        .locator("ul > li")
        .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().height));
      await p.screenshot({ path: `${output}/${name}.png` });
      results.push({ name, heights });
      console.log("BASELINE", name, heights);
      continue;
    }
    const lines = panel.locator(".cart-item");
    assert.equal(await lines.count(), 5);
    if (en) {
      assert.doesNotMatch(await panel.locator(".cart-summary").textContent(), /Lions/);
      assert.match(await panel.locator(".cart-summary").textContent(), /RON/);
    }
    const layout = await panel.evaluate((node) => {
      const label = node.querySelector(".cart-checkout-action__label").getBoundingClientRect(),
        button = node.querySelector(".cart-checkout-action").getBoundingClientRect();
      const list = node.querySelector(".cart-items").getBoundingClientRect();
      const rows = [...node.querySelectorAll(".cart-item")].map((n) => n.getBoundingClientRect());
      return {
        centered: Math.abs(label.x + label.width / 2 - button.x - button.width / 2) < 1,
        fits: node.scrollWidth <= node.clientWidth + 1,
        visibleRows: rows.filter((r) => r.top >= list.top && r.bottom <= list.bottom + 1).length,
        heights: rows.map((r) => r.height),
      };
    });
    assert.ok(
      layout.centered && layout.fits && layout.visibleRows >= 3,
      JSON.stringify({ name, layout }),
    );
    const prices = await lines.locator(".product-price__current").allTextContents();
    const expectedUnits = ids.map((id) =>
      Math.min(
        basePrice(id),
        promotion && ids.length >= promotion.minQuantity ? promotion.unitPrice : Infinity,
      ),
    );
    assert.deepEqual(prices.map(amount), expectedUnits);
    assert.equal(
      amount(await panel.locator(".cart-summary .font-display").textContent()),
      expectedUnits.reduce((a, b) => a + b, 0),
    );
    const first = lines.first();
    await first.locator(".cart-item__increase").click();
    assert.equal((await first.locator("output").textContent()).trim(), "2");
    await p.waitForFunction(() =>
      JSON.parse(localStorage.getItem("cm_cart") || "[]").some((i) => i.qty === 2),
    );
    const twice = await first.locator(".product-price__current").textContent();
    const duoUnit = Math.min(Math.round(basePrice(ids[0]) * 100 * 0.9) / 100, expectedUnits[0]);
    assert.equal(amount(twice), duoUnit * 2);
    const priceLayout = await first.evaluate((n) => {
      const qty = n.querySelector(".cart-item__quantity").getBoundingClientRect(),
        price = n.querySelector(".product-price__current").getBoundingClientRect(),
        saving = n.querySelector(".product-price__saving")?.getBoundingClientRect();
      return {
        beside: qty.right <= price.left && Math.abs(qty.top - price.top) < 12,
        savingBelow: !saving || saving.top >= price.bottom,
      };
    });
    assert.ok(priceLayout.beside && priceLayout.savingBelow, JSON.stringify(priceLayout));
    const reference = Math.max(
      basePrice(ids[0]),
      catalog.find((p) => p.slug === ids[0]).originalPrice ?? 0,
    );
    const saving = Math.round((reference - duoUnit) * 200) / 100;
    assert.equal(await first.locator(".product-price__saving").count(), saving > 0 ? 1 : 0);
    if (saving > 0)
      assert.equal(amount(await first.locator(".product-price__saving").textContent()), saving);
    for (let i = 0; i < 3; i++) await first.locator(".cart-item__increase").click();
    assert.equal((await first.locator("output").textContent()).trim(), "5");
    assert.equal(await first.locator(".cart-item__increase").isDisabled(), true);
    for (let i = 0; i < 4; i++) await first.locator(".cart-item__decrease").click();
    assert.equal((await first.locator("output").textContent()).trim(), "1");
    await p.screenshot({ path: `${output}/${name}.png` });
    await panel
      .getByRole("button", { name: en ? "Close Basket" : "Închide coșul", exact: true })
      .click();
    await panel.waitFor({ state: "hidden" });
    await p.waitForFunction(() => document.activeElement?.classList.contains("store-cart-bubble"));
    await open();
    await p.keyboard.press("Escape");
    await panel.waitFor({ state: "hidden" });
    if (width < 640 && engine === chromium) {
      const cdp = await p.context().newCDPSession(p);
      const swipe = async (target, dx, dy) => {
        const box = await target.boundingBox(),
          x = box.x + box.width * 0.4,
          y = box.y + Math.min(box.height / 2, 20);
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
        for (let i = 1; i <= 5; i++)
          await cdp.send("Input.dispatchTouchEvent", {
            type: "touchMove",
            touchPoints: [{ x: x + (dx * i) / 5, y: y + (dy * i) / 5 }],
          });
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      };
      await open();
      await swipe(panel.locator(".cart-panel__drag"), 0, 25);
      assert.equal(await panel.isVisible(), true);
      await swipe(panel.locator(".cart-panel__drag"), 70, 5);
      assert.equal(await panel.isVisible(), true);
      await swipe(panel.locator(".cart-items"), 0, -70);
      assert.equal(await panel.isVisible(), true);
      await swipe(panel.locator(".cart-panel__drag"), 0, 100);
      await panel.waitFor({ state: "hidden" });
      await cdp.detach();
    }
    await open();
    for (let i = 0; i < 4; i++) await lines.first().locator(".cart-item__remove").click();
    assert.equal(await lines.count(), 1);
    assert.equal(
      amount(await lines.first().locator(".product-price__current").textContent()),
      basePrice(ids.at(-1)),
      "one remaining unit uses its actual catalog price",
    );
    await panel.locator(".cart-checkout-action").click();
    await p.locator("#checkout-form").waitFor();
    assert.equal(await p.locator("#checkout-form").evaluate((n) => n.checkValidity()), false);
    await p.goto(origin + (en ? "/en/music-boxes" : "/produse"));
    await p.locator(".page-story-loader").waitFor({ state: "hidden" });
    await open();
    await lines.first().locator(".cart-item__remove").click();
    await p.waitForFunction(() => JSON.parse(localStorage.getItem("cm_cart") || "[]").length === 0);
    assert.equal(await lines.count(), 0);
    await panel
      .getByRole("button", { name: en ? "Close Basket" : "Închide coșul", exact: true })
      .click();
    assert.deepEqual(errors, []);
    results.push({
      name,
      layout,
      priceLayout,
      mixedPromotion: true,
      checkoutValidated: true,
      touchSwipe: width < 640 && engine === chromium,
    });
    console.log("PASS", name);
  } finally {
    await browser.close();
  }
}
await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
