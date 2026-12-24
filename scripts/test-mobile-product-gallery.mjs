import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";
const origin = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8107";
const output = process.env.GALLERY_QA_OUTPUT || ".local-artifacts/mobile-product-gallery";
await mkdir(output, { recursive: true });
const chosen = process.env.GALLERY_QA_CASES?.split(",");
const results = [];
const settle = () => new Promise((resolve) => setTimeout(resolve, 80));
for (const [name, width, engine, english, reduced] of [
  ["desktop", 1440, chromium, false, false],
  ["small-phone", 320, chromium, false, false],
  ["phone", 390, chromium, false, false],
  ["english", 390, chromium, true, false],
  ["webkit", 390, webkit, false, false],
  ["reduced", 390, chromium, false, true],
].filter(([name]) => !chosen || chosen.includes(name))) {
  const browser = await engine.launch({
    executablePath:
      engine === webkit
        ? process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE
        : process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  });
  try {
    const p = await browser.newPage({
      viewport: { width, height: 900 },
      locale: english ? "en-GB" : "ro-RO",
      isMobile: width < 768,
      hasTouch: width < 768,
      reducedMotion: reduced ? "reduce" : "no-preference",
    });
    p.setDefaultTimeout(20000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    if (engine !== webkit) await p.clock.install();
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
    const path = english
      ? "/en/music-box/winter-is-coming"
      : "/produs-cutiuta-muzicala-winter-is-coming";
    await p.goto(origin + path);
    await p.waitForFunction(() => !!document.body.dataset.storeWidgetMode);
    await p.locator(".page-story-loader").waitFor({ state: "hidden" });
    await p.evaluate(() => document.fonts.ready);
    const main = p.locator(".product-main-visual"),
      row = p.locator(".product-gallery-thumbnails");
    await main.evaluate((n) => n.scrollIntoView({ block: "center", behavior: "instant" }));
    await settle();
    const photos = row.locator('button:not([aria-label*="360"])');
    const count = await photos.count();
    assert.ok(count >= 3, "seed approved catalog photos for Winter before testing");
    const active = () =>
      photos.evaluateAll((nodes) =>
        nodes.findIndex((n) => n.getAttribute("aria-pressed") === "true"),
      );
    const bounds = await main.boundingBox();
    assert.ok(bounds.width <= width - 32, "main image must fit its column");
    if (width < 768) {
      assert.ok(Math.abs(bounds.x + bounds.width / 2 - width / 2) < 2, "main image stays centered");
      const y = await photos.evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().y));
      assert.ok(Math.max(...y) - Math.min(...y) < 1, "thumbnails must stay on one row");
      assert.equal(await row.evaluate((n) => getComputedStyle(n).display), "flex");
    } else {
      assert.equal(await row.evaluate((n) => getComputedStyle(n).display), "grid");
    }
    assert.equal(await main.locator("button").count(), 1, "the image has only its zoom control");
    assert.equal(await p.locator(".product-gallery-autoplay").count(), 0);
    assert.equal(await active(), 0);
    if (engine === webkit) await p.waitForTimeout(13_000);
    else await p.clock.runFor(13_000);
    assert.equal(await active(), 0, "the image does not advance without interaction");
    const trigger = main.locator(".product-main-visual__trigger");
    if (width < 768) {
      await trigger.dispatchEvent("pointerdown", {
        pointerType: "touch",
        clientX: 260,
        clientY: 100,
      });
      await trigger.dispatchEvent("pointerup", {
        pointerType: "touch",
        clientX: 110,
        clientY: 102,
      });
      assert.equal(await active(), 1, "swipe still moves the gallery");
    }
    await trigger.focus();
    await p.keyboard.press("Enter");
    await p.getByRole("dialog").waitFor();
    await p.keyboard.press("Escape");
    await p.getByRole("dialog").waitFor({ state: "hidden" });
    const scrollBefore = await p.evaluate(() => scrollY);
    await photos.last().evaluate((n) => n.click());
    await new Promise((resolve) => setTimeout(resolve, 600));
    assert.equal(await active(), count - 1);
    if (width < 768) {
      assert.ok(await row.evaluate((n) => n.scrollLeft > 0));
      assert.ok(
        Math.abs((await p.evaluate(() => scrollY)) - scrollBefore) < 2,
        "thumbnail tracking must not move the page vertically",
      );
    }
    await main.screenshot({ path: `${output}/${name}-main.png` });
    await row.screenshot({ path: `${output}/${name}-thumbnails.png` });
    assert.deepEqual(errors, []);
    results.push({
      name,
      count,
      autoplay: false,
      width,
      reduced,
      errors,
    });
    console.log("PASS", name);
  } finally {
    await browser.close();
  }
}
await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
