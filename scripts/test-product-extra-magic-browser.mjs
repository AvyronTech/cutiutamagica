import { productPublicSlug } from "../src/lib/product-url.ts";
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
const origin = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8089";
assert.match(origin, /^http:\/\/(127\.0\.0\.1|localhost):/, "Disposable local QA only.");
const out = ".local-artifacts/product-extra-magic";
await mkdir(out, { recursive: true });
const results = [];
for (const [name, width, engine, en, id] of [
  ["small-ro", 320, chromium, false, "kitten"],
  ["phone-ro", 390, chromium, false, "sunshine"],
  ["tablet-en", 768, chromium, true, "halloween"],
  ["desktop-ro", 1440, chromium, false, "got-winter"],
  ["webkit-en", 390, webkit, true, "hp-keeper"],
].filter(
  ([name]) =>
    !process.env.EXTRA_MAGIC_QA_CASES || process.env.EXTRA_MAGIC_QA_CASES.split(",").includes(name),
)) {
  const browser = await engine.launch({
    executablePath:
      engine === webkit
        ? process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE
        : process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  });
  try {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      locale: en ? "en-GB" : "ro-RO",
      reducedMotion: "reduce",
      isMobile: width < 768,
      hasTouch: width < 1024,
    });
    await context.addInitScript((en) => {
      sessionStorage.setItem("cutiuta:language-visited", "1");
      localStorage.setItem("cutiuta:menu-language", en ? "en" : "ro");
      localStorage.setItem(
        "cutiuta:cookie-consent:v1",
        JSON.stringify({
          necessary: true,
          experience: false,
          marketing: false,
          savedAt: new Date().toISOString(),
        }),
      );
    }, en);
    const page = await context.newPage(),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/api/v1/orders", () => {
      throw Error("Order submission forbidden in browser QA");
    });
    const loaded = await page.goto(
      origin + (en ? "/en/music-box/" : "/produs-cutiuta-muzicala-") + productPublicSlug(id),
    );
    assert.equal(loaded.status(), 200);
    await page.waitForFunction(() => Boolean(document.body.dataset.storeWidgetMode));
    await page.locator(".page-story-loader").waitFor({ state: "hidden" });
    const panel = page.locator(".extra-magic");
    await panel.locator("summary").click();
    await page.waitForFunction(() => document.querySelector(".extra-magic")?.open);
    assert.equal(await panel.locator('input[type="checkbox"]').count(), 5);
    assert.equal(await panel.locator("input:checked").count(), 0);
    const extraBounds = await panel.boundingBox(),
      expressBounds = await page.locator(".product-delivery-promise").boundingBox();
    assert.ok(extraBounds.y < expressBounds.y);
    const share = page.locator(".product-share:not(.extra-magic)");
    assert.ok(Math.abs((await panel.boundingBox()).width - (await share.boundingBox()).width) < 2);
    const base = page.locator(".product-detail-price .product-price__current");
    assert.match(await base.innerText(), /119/);
    for (const input of await panel.locator("input").all()) {
      assert.equal(await input.isEnabled(), true);
      await input.check();
    }
    assert.match(await base.innerText(), /283/);
    await page
      .locator(".product-quantity-control")
      .getByRole("button", { name: en ? "Increase quantity" : "Crește cantitatea" })
      .click();
    assert.match(await base.innerText(), /517[,.]2/);
    await page.locator(".product-add-button").click();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("cm_cart")));
    assert.equal(saved[0].qty, 2);
    assert.equal(saved[0].extras.length, 4);
    assert.deepEqual(saved[0].fragranceUnits, [0, 1]);
    await page.goto(origin + (en ? "/en/cart" : "/cos"));
    await page.locator(".page-story-loader").waitFor({ state: "hidden" });
    assert.match(await page.locator(".magic-cart-total dd").innerText(), /517[,.]2/);
    assert.equal(await page.locator(".cart-extra-magic input:checked").count(), 8);
    await page.reload();
    await page.locator(".page-story-loader").waitFor({ state: "hidden" });
    assert.match(await page.locator(".magic-cart-total dd").innerText(), /517[,.]2/);
    // Remove gift wrapping from just the second box: other unit choices and once-per-order priority survive.
    await page.locator(".cart-extra-magic > div").first().locator("input").nth(1).uncheck();
    assert.match(await page.locator(".magic-cart-total dd").innerText(), /497[,.]2/);
    await page.goto(origin + "/comanda");
    await page.locator(".page-story-loader").waitFor({ state: "hidden" });
    await page.locator(".checkout-mobile-order-review").waitFor({ state: "attached" });
    if (await page.locator(".checkout-mobile-order-review summary").isVisible())
      await page.locator(".checkout-mobile-order-review summary").click();
    await page.locator(".cart-extra-magic:visible").first().waitFor();
    assert.equal(await page.locator(".cart-extra-magic:visible").count(), 1);
    assert.match(
      await page.locator("body").innerText(),
      /Procesare Prioritară|Priority atelier processing/,
    );
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
      false,
    );
    await page.goto(origin + (en ? "/en/music-boxes" : "/produse"));
    await page.locator(".store-cart-bubble").click();
    await page.locator(".cart-panel .cart-extra-magic").waitFor();
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
      false,
    );
    await page.screenshot({ path: `${out}/${name}-mini-cart.png` });
    await page.goto(origin + (en ? "/en/gift-guides" : "/ghid-cadouri-personalizate"));
    await page.locator("#recipient-title").waitFor();
    assert.equal(await page.locator("#destinatar h3").count(), 3);
    await page.locator("#destinatar").scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${out}/${name}-guide.png` });
    await page.goto(
      origin + (en ? "/en/music-box/" : "/produs-cutiuta-muzicala-") + productPublicSlug(id),
    );
    await page.waitForFunction(() => Boolean(document.body.dataset.storeWidgetMode));
    await page.locator(".extra-magic summary").click();
    await page.locator(".extra-magic").scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const img = document.querySelector(".product-main-visual__trigger img");
      return !img || (img.complete && img.naturalWidth > 0);
    });
    await page.screenshot({ path: `${out}/${name}-product.png` });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
      false,
    );
    assert.deepEqual(errors, []);
    results.push({
      name,
      id,
      width,
      en,
      selected: 5,
      cartPersistence: true,
      perUnitEdit: true,
      guideRecipients: 3,
      errors,
    });
  } finally {
    await browser.close();
  }
}
await writeFile(out + "/results.json", JSON.stringify(results, null, 2));
console.log(
  "PASS",
  results.length,
  "Extra Magic scenarios; no real orders, payments, invoices or emails.",
);
