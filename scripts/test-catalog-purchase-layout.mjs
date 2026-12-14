import assert from "node:assert/strict";
import { productPublicSlug } from "../src/lib/product-url.ts";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";

const origin = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8088";
const output = process.env.CATALOG_QA_OUTPUT || ".local-artifacts/catalog-controls-proportions";
const selected = process.env.CATALOG_QA_CASES?.split(",");
const catalog = (await (await fetch(origin + "/api/v1/catalog/products")).json()).data;
const promotion = process.env.CATALOG_QA_PROMOTION
  ? JSON.parse(process.env.CATALOG_QA_PROMOTION)
  : null;
const number = (text) =>
  Number(
    text
      .replace(/[^\d.,]/g, "")
      .replace(/\.(?=\d{3}(?:\D|$))/g, "")
      .replace(",", "."),
  );
await mkdir(output, { recursive: true });
const results = [];
for (const [name, width, engine, en] of [
  ["small", 320, chromium, false],
  ["phone", 390, chromium, false],
  ["large-phone", 430, chromium, false],
  ["wide-phone", 639, chromium, false],
  ["two-columns", 640, chromium, false],
  ["tablet-edge", 767, chromium, false],
  ["tablet", 768, chromium, false],
  ["laptop", 1024, chromium, false],
  ["desktop", 1440, chromium, false],
  ["wide-desktop", 1920, chromium, false],
  ["en-small", 320, chromium, true],
  ["en-phone", 390, chromium, true],
  ["en-desktop", 1440, chromium, true],
  ["webkit-phone", 390, webkit, false],
  ["webkit-tablet", 768, webkit, true],
].filter(([name]) => !selected || selected.includes(name))) {
  const browser = await engine.launch({
    executablePath:
      engine === webkit
        ? process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE
        : process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  });
  try {
    const p = await browser.newPage({
      viewport: { width, height: 900 },
      locale: en ? "en-GB" : "ro-RO",
      reducedMotion: "reduce",
      isMobile: width < 768,
      hasTouch: width < 1024,
    });
    p.setDefaultTimeout(20000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() => {
      sessionStorage.setItem("cutiuta:language-visited", "1");
      localStorage.removeItem("cm_cart");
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
    for (const search of ["", "?q=&available=true"]) {
      await p.goto(origin + (en ? "/en/music-boxes" : "/produse") + search);
      await p.waitForFunction(() => document.body.dataset.storeWidgetMode === "cart");
      await p.locator(".page-story-loader").waitFor({ state: "hidden" });
      await p.evaluate(() => document.fonts.ready);
      const cards = p.locator(".catalog-product");
      assert.ok((await cards.count()) >= 5);
      const measurements = [];
      for (const card of await cards.all()) {
        const box = await card.boundingBox();
        assert.ok(box.width >= 285, `${name}: narrow card ${box.width}`);
        if (width < 640) {
          assert.ok(box.width <= 337);
          assert.ok(Math.abs(box.x + box.width / 2 - width / 2) < 2);
          assert.ok(box.width < width - 23);
        }
        const row = card.locator(".catalog-purchase__row");
        const minus = await row
          .getByRole("button", { name: en ? "Decrease" : "Scade", exact: true })
          .boundingBox();
        const plus = await row
          .getByRole("button", { name: en ? "Increase" : "Crește", exact: true })
          .boundingBox();
        const price = await row.locator(".product-price").boundingBox();
        const count = await row.locator("output").boundingBox();
        assert.ok(minus.x + minus.width <= price.x + 1);
        assert.ok(price.x + price.width <= count.x + 1);
        assert.ok(count.x + count.width <= plus.x + 1);
        assert.ok(count.x - price.x - price.width <= 10, "Quantity stays beside the prices");
        const group = await row.locator(".catalog-purchase__selection").boundingBox();
        const rowBox = await row.boundingBox();
        assert.ok(Math.abs(group.x + group.width / 2 - rowBox.x - rowBox.width / 2) < 2);
        const current = await row.locator(".product-price__current").boundingBox();
        const reference = row.locator("del");
        if (await reference.count()) {
          const previous = await reference.boundingBox();
          assert.ok(
            previous.x + previous.width <= current.x + 1,
            "Original price stays on the left",
          );
          assert.ok(
            previous.y < current.y + current.height && previous.y + previous.height > current.y,
            "Prices share one line",
          );
        }
        assert.ok(Math.abs(count.y + count.height / 2 - current.y - current.height / 2) <= 7);
        assert.ok(minus.width >= 44 && minus.height >= 44 && plus.width >= 44 && plus.height >= 44);
        const add = card.getByRole("button", { name: /Adaugă în coș|Add to cart/ });
        const a = await add.boundingBox();
        const r = await row.boundingBox();
        assert.ok(a.y >= r.y + r.height - 1, "Add to cart must be below quantity/price row");
        assert.ok(Math.abs(a.width - r.width) < 2, "Full-width cart button");
        assert.equal(await card.locator(".product-price").count(), 1);
        assert.equal(await card.locator(".product-price__quantity").count(), 0);
        measurements.push({
          width: box.width,
          height: box.height,
          order: "minus, original/final price, quantity, plus; savings; add to cart",
        });
      }
      const first = cards.first();
      const row = first.locator(".catalog-purchase__row");
      const link = await first.locator("a").first().getAttribute("href");
      const product = catalog.find((c) => link.endsWith(productPublicSlug(c.slug)));
      assert.ok(product, "Resolve actual catalog product");
      const increase = row.getByRole("button", { name: en ? "Increase" : "Crește", exact: true });
      const decrease = row.getByRole("button", { name: en ? "Decrease" : "Scade", exact: true });
      assert.ok(await decrease.isDisabled());
      for (let qty = 1; qty <= 5; qty++) {
        if (qty > 1) await increase.click();
        const unit = Math.min(
          Math.round(product.price * 100 * (qty >= 3 ? 0.85 : qty === 2 ? 0.9 : 1)) / 100,
          promotion && qty >= promotion.minQuantity ? promotion.unitPrice : product.price,
        );
        assert.equal(
          number(await row.locator(".product-price__current").innerText()),
          Math.round(unit * qty * 100) / 100,
        );
        assert.match(await row.locator("output").innerText(), new RegExp(`^${qty} `));
        if (product.originalPrice > unit) {
          assert.equal(number(await row.locator("del").innerText()), product.originalPrice * qty);
          assert.equal(
            number(await first.locator(".product-price__saving").innerText()),
            Math.round((product.originalPrice - unit) * qty * 100) / 100,
          );
        }
      }
      assert.ok(await increase.isDisabled());
      await decrease.click();
      assert.match(await row.locator("output").innerText(), /^4 /);
      await first.getByRole("button", { name: /Adaugă în coș|Add to cart/ }).click();
      const cart = await p.evaluate(() => JSON.parse(localStorage.getItem("cm_cart")));
      assert.ok(cart.some((c) => c.qty === 4));
      await first.scrollIntoViewIfNeeded();
      await p.screenshot({
        path: `${output}/${name}-${search ? "filtered" : "all"}.png`,
        fullPage: false,
      });
      const arrows = p.locator(".catalog-upcoming .product-card-rail__controls");
      if (!search && width < 768 && (await arrows.count())) {
        await arrows.scrollIntoViewIfNeeded();
        const buttons = arrows.locator("button");
        const left = await buttons.nth(0).boundingBox(),
          right = await buttons.nth(1).boundingBox();
        assert.ok(
          Math.abs((left.x + right.x + right.width) / 2 - width / 2) < 2,
          "Upcoming arrows centered",
        );
        const indicator = arrows.locator("span");
        assert.ok(
          (await indicator.boundingBox()).x + (await indicator.boundingBox()).width <= left.x - 2,
        );
        const before = await indicator.innerText();
        await buttons.nth(1).click();
        await p.waitForFunction(
          ({ before }) =>
            document
              .querySelector(".catalog-upcoming .product-card-rail__controls > span")
              ?.textContent.trim() !== before,
          { before: before.trim() },
        );
        await p.screenshot({ path: `${output}/${name}-upcoming.png`, fullPage: false });
      }
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
        false,
      );
      assert.deepEqual(errors, []);
      results.push({
        name,
        width,
        en,
        search,
        cards: measurements,
        quantity: 4,
        cartVerified: true,
      });
    }
    console.log("PASS", name);
  } finally {
    await browser.close();
  }
}
await writeFile(output + "/results.json", JSON.stringify(results, null, 2));
console.log("PASS", results.length, "catalog layout/quantity scenarios");
