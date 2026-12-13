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
    const layout = await main.evaluate((n) => {
      const r = n.getBoundingClientRect(),
        m = n.querySelector(".product-gallery-melody").getBoundingClientRect(),
        b = n.querySelector(".limited-edition-seal").getBoundingClientRect(),
        a = n.querySelector(".product-gallery-autoplay")?.getBoundingClientRect();
      const intersects = (x, y) =>
        x.left < y.right && x.right > y.left && x.top < y.bottom && x.bottom > y.top;
      return {
        bottomGap: r.bottom - m.bottom,
        leftGap: m.left - r.left,
        topGap: m.top - r.top,
        badgeOverlap: intersects(m, b),
        controlOverlap: a ? intersects(m, a) : false,
      };
    });
    if (width < 768) {
      const bounds = await main.boundingBox();
      assert.ok(bounds.width <= width - 32, "main image must fit the mobile column");
      assert.ok(Math.abs(bounds.x + bounds.width / 2 - width / 2) < 2, "main image stays centered");
      assert.ok(layout.bottomGap >= 8 && layout.bottomGap <= 18);
      assert.ok(layout.leftGap >= 8 && layout.leftGap <= 18);
      assert.equal(layout.badgeOverlap, false);
      assert.equal(layout.controlOverlap, false);
      const y = await photos.evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().y));
      assert.ok(Math.max(...y) - Math.min(...y) < 1, "thumbnails must stay on one row");
      assert.equal(await row.evaluate((n) => getComputedStyle(n).display), "flex");
    } else {
      assert.ok(layout.topGap >= 12 && layout.topGap <= 20);
      assert.equal(await row.evaluate((n) => getComputedStyle(n).display), "grid");
    }
    const autoplay = p.locator(".product-gallery-autoplay");
    if (!reduced) {
      if (engine !== webkit) {
        await autoplay.click({ force: true });
        assert.equal(await autoplay.getAttribute("aria-pressed"), "true");
        await p.clock.pauseAt(new Date((await p.evaluate(() => Date.now())) + 100));
        await autoplay.click({ force: true });
      }
      await p.mouse.move(0, 0);
      await settle();
      const advance = async (ms) => {
        if (engine === webkit) await new Promise((resolve) => setTimeout(resolve, ms));
        else await p.clock.runFor(ms);
        await settle();
      };
      assert.equal(await active(), 0);
      await advance(engine === webkit ? 9000 : width < 768 ? 9900 : 11900);
      assert.equal(await active(), 0);
      await advance(engine === webkit ? 1500 : 200);
      assert.equal(await active(), 1);
      await advance(engine === webkit ? 3500 : 4800);
      assert.equal(await active(), 1);
      await advance(engine === webkit ? 1200 : 200);
      assert.equal(await active(), 2);
      if (width < 768 && engine !== webkit) {
        for (let i = 3; i <= count; i++) {
          await advance(5000);
          assert.equal(await active(), i % count);
        }
        await advance(5000);
        assert.equal(await active(), 1, "after wrapping, the first photo must last five seconds");
      }
      await autoplay.click({ force: true });
      const paused = await active();
      await advance(engine === webkit ? 5500 : 10000);
      assert.equal(await active(), paused);
      if (engine !== webkit) await p.clock.resume();
    } else {
      assert.equal(await autoplay.count(), 0);
      if (engine !== webkit)
        await p.clock.pauseAt(new Date((await p.evaluate(() => Date.now())) + 100));
      await p.clock.runFor(16000);
      assert.equal(await active(), 0);
      if (engine !== webkit) await p.clock.resume();
    }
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
      layout,
      initialDelay: width < 768 ? 10000 : 12000,
      nextDelay: 5000,
      reduced,
      errors,
    });
    console.log("PASS", name);
  } finally {
    await browser.close();
  }
}
await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
