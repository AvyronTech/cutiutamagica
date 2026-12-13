import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";
const origin = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8108";
const output = process.env.BUY_QA_OUTPUT || ".local-artifacts/quantity-controls";
await mkdir(output, { recursive: true });
const results = [];
for (const [name, width, engine, en, slug] of [
  ["small-phone", 320, chromium, false, "pisicuta-si-luna"],
  ["english", 390, chromium, true, "you-are-sunshine"],
  ["english-small", 320, chromium, true, "harry-potter-hedwig"],
  ["large-phone", 430, chromium, false, "halloween"],
  ["webkit", 390, webkit, false, "winter-is-coming"],
  ["desktop", 1440, chromium, false, "you-are-sunshine"],
]) {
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
      isMobile: width < 768,
      hasTouch: width < 768,
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(20000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() => {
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
    await p.goto(origin + (en ? `/en/music-box/${slug}` : `/produs-cutiuta-muzicala-${slug}`));
    await p.waitForFunction(() => !!document.body.dataset.storeWidgetMode);
    await p.locator(".page-story-loader").waitFor({ state: "hidden" });
    await p.evaluate(() => document.fonts.ready);
    const bar = p.locator(".product-mobile-buy-bar");
    assert.equal(await bar.locator(".product-mobile-buy-bar__audio").count(), 0);
    if (width >= 768) {
      assert.equal(await bar.isVisible(), false);
      results.push({ name, desktopUnchanged: true });
      assert.deepEqual(errors, []);
      continue;
    }
    await p
      .locator("#product-story-title")
      .evaluate((n) => n.scrollIntoView({ block: "start", behavior: "instant" }));
    await p.locator(".product-mobile-buy-bar[data-visible]").waitFor();
    const plus = bar.getByRole("button", {
      name: en ? "Increase quantity" : "Crește cantitatea",
      exact: true,
    });
    const minus = bar.getByRole("button", {
      name: en ? "Decrease quantity" : "Scade cantitatea",
      exact: true,
    });
    assert.equal(await minus.isDisabled(), true);
    const initialPrice = await bar.locator(".product-price__current").textContent();
    for (let i = 0; i < 4; i++) await plus.click();
    assert.equal(await plus.isDisabled(), true);
    assert.match(await bar.locator("output").textContent(), /5/);
    assert.notEqual(await bar.locator(".product-price__current").textContent(), initialPrice);
    assert.equal((await p.locator(".product-quantity-control output").textContent()).trim(), "5");
    assert.equal(await bar.locator(".product-price del").isVisible(), true);
    const layout = await bar.evaluate((node) => {
      const rect = (s) => node.querySelector(s).getBoundingClientRect();
      const controls = rect(".product-mobile-buy-bar__quantity"),
        price = rect(".product-price"),
        add = rect(".product-mobile-buy-bar__add");
      const buttons = node.querySelectorAll(".product-mobile-buy-bar__quantity button");
      return {
        ordered: price.right <= controls.left && controls.right <= add.left,
        horizontal:
          buttons[0].getBoundingClientRect().right <= buttons[1].getBoundingClientRect().left &&
          Math.abs(buttons[0].getBoundingClientRect().y - buttons[1].getBoundingClientRect().y) < 1,
        minusFirst:
          buttons[0].getAttribute("aria-label") ===
          (document.documentElement.lang === "en" ? "Decrease quantity" : "Scade cantitatea"),
        fits:
          node.scrollWidth <= node.clientWidth + 1 &&
          document.documentElement.scrollWidth <= innerWidth + 1,
      };
    });
    assert.ok(Object.values(layout).every(Boolean), JSON.stringify({ name, layout }));
    await minus.click();
    await minus.click();
    assert.match(await bar.locator("output").textContent(), /3/);
    await p.screenshot({ path: `${output}/${name}-buy-bar.png` });
    await bar.locator(".product-mobile-buy-bar__add").click();
    await p.waitForFunction(() =>
      JSON.parse(localStorage.getItem("cm_cart") || "[]").some((i) => i.qty === 3),
    );
    assert.deepEqual(errors, []);
    results.push({ name, slug, layout, quantityAdded: 3 });
    console.log("PASS", name);
  } finally {
    await browser.close();
  }
}
await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
