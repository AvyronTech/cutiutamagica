import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, firefox, webkit, devices } from "playwright";

const origin = new URL(process.env.WORKSHOP_PREVIEW || "http://127.0.0.1:8098");
const out = process.env.WORKSHOP_SCREENSHOTS;
if (out) await mkdir(out, { recursive: true });
const variants = [
  ["chromium", chromium, { viewport: { width: 1440, height: 940 } }],
  [
    "chromium-mobile",
    chromium,
    { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  ],
  ["webkit-iphone", webkit, devices["iPhone 13"]],
  ["webkit-ipad", webkit, devices["iPad Mini"]],
  ["firefox", firefox, { viewport: { width: 1280, height: 800 } }],
];
const failures = [];
const selected = process.env.WORKSHOP_CASES?.split(",");
for (const [name, engine, options] of variants.filter(
  ([name]) => !selected || selected.includes(name),
)) {
  let browser;
  try {
    browser = await engine.launch(
      engine === chromium
        ? {
            executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
            args: ["--enable-unsafe-swiftshader"],
          }
        : {
            executablePath:
              engine === webkit
                ? process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE
                : process.env.PLAYWRIGHT_FIREFOX_EXECUTABLE,
          },
    );
    const page = await browser.newPage({ ...options, locale: "ro-RO" });
    page.setDefaultTimeout(30_000);
    await page.addInitScript(() => {
      localStorage.setItem(
        "cutiuta:cookie-consent:v1",
        JSON.stringify({
          necessary: true,
          experience: false,
          marketing: false,
          savedAt: new Date().toISOString(),
        }),
      );
      window.workshopMetrics = { lcp: null, cls: null };
      for (const type of ["largest-contentful-paint", "layout-shift"]) {
        if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue;
        if (type === "layout-shift") window.workshopMetrics.cls = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (type === "largest-contentful-paint")
              window.workshopMetrics.lcp = Math.round(entry.startTime);
            else if (!entry.hadRecentInput) window.workshopMetrics.cls += entry.value;
          }
        }).observe({ type, buffered: true });
      }
    });
    await page.goto(new URL("/personalizeaza", origin).href);
    const model = page.getByLabel("Model și finisaj"),
      camera = page.getByLabel("Perspectivă");
    await model.waitFor();
    assert.equal(await model.inputValue(), "kitten");
    const trackPicker = page.getByLabel("Alege melodia");
    const tracks = await trackPicker.locator("option").allTextContents();
    assert.deepEqual(tracks, [
      "Can’t Help Falling in Love",
      "You Are My Sunshine",
      "La Vie en Rose",
      "You Are My Sunshine - Refren",
      "Noapte de Halloween",
    ]);
    await trackPicker.selectOption("atelier-la-vie-en-rose");
    assert.equal(
      await page.locator(".work-melody-choice audio").getAttribute("src"),
      "/audio/la-vie-en-rose-atelier.m4a",
    );
    const ready = page.getByRole("button", { name: "Închide capacul" });
    await page.getByRole("button", { name: "Explorează în 3D" }).waitFor();
    assert.equal(await page.locator(".work-canvas canvas").count(), 0);
    const automatic3D = false;
    await page.getByRole("button", { name: "Explorează în 3D" }).click();
    await Promise.race([
      ready.waitFor(),
      page.getByText("Previzualizare fotografică activă.").waitFor(),
    ]);
    if (name === "chromium") await ready.waitFor();
    const three = await ready.isVisible();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    const stats = await page.evaluate(() => ({
      ...window.workshopMetrics,
      ttfb: Math.round(performance.getEntriesByType("navigation")[0].responseStart),
    }));
    console.log(name, JSON.stringify({ ...stats, automatic3D, three }));
    if (out) await page.screenshot({ path: resolve(out, name + ".png") });
    if (three) {
      await ready.click();
      await page.getByRole("button", { name: "Deschide capacul" }).click();
      for (const value of ["Mecanism", "Lateral", "Dedesubt", "Exterior", "Interior"])
        await camera.selectOption(value);
      await page.getByRole("button", { name: "Resetează" }).click();
      assert.equal(await camera.inputValue(), "Ansamblu");
      if (name === "chromium") {
        const canvas = page.locator(".work-canvas canvas"),
          rect = await canvas.boundingBox();
        const before = await canvas.screenshot();
        await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
        await page.mouse.down();
        await page.mouse.move(rect.x + rect.width * 0.8, rect.y + rect.height * 0.55, {
          steps: 10,
        });
        await page.mouse.up();
        assert.notDeepEqual(await canvas.screenshot(), before, "rotația schimbă imaginea randată");
      }
    }
    assert.equal(await page.getByRole("button", { name: "Fotografie", exact: true }).count(), 0);
    assert.deepEqual(await model.locator("option").allTextContents(), ["Bej", "Negru"]);
    // Use a supported PNG from the store. The printed image and bitmap remain local.
    await page
      .locator("input[type=file]")
      .first()
      .setInputFiles(resolve("public/atelier/designs/universe.png"));
    await page.locator(".work-photo canvas").first().waitFor();
    await page.getByRole("button", { name: "Elimină fotografia" }).click();
    assert.equal(await page.locator("input[type=file]").first().inputValue(), "");
    assert.equal(await page.locator(".work-photo canvas").count(), 0);
    const audio = page.locator("audio");
    if ((await audio.count()) && engine === chromium) {
      assert.ok(
        await audio.evaluate(async (e) => {
          e.muted = true;
          await e.play();
          e.pause();
          return e.duration > 0 && e.paused;
        }),
      );
    }
    if (name === "chromium") {
      await page.goto(new URL("/personalizeaza?model=halloween", origin).href);
      assert.equal(await model.inputValue(), "kitten");
      const melody = page.getByLabel("Alege melodia");
      if (await melody.locator('option[value="halloween"]:not(:disabled)').count()) {
        assert.equal(await melody.inputValue(), "halloween");
      }
      const fallback = await browser.newPage({ locale: "ro-RO" });
      await fallback.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          if (type.startsWith("webgl")) return null;
          return original.call(this, type, ...args);
        };
      });
      await fallback.goto(new URL("/personalizeaza?model=sunshine", origin).href);
      assert.equal(await fallback.getByLabel("Model și finisaj").inputValue(), "sunshine");
      await fallback
        .getByRole("button", { name: "Explorează în 3D" })
        .evaluate((button) => button.click());
      await fallback.getByText("Previzualizare fotografică activă.").waitFor();
      assert.equal(
        await fallback.getByLabel("Alege melodia").locator('option[value="hp-keeper"]').count(),
        0,
      );
    }
  } catch (e) {
    failures.push(name + ": " + e.message);
  } finally {
    await browser?.close();
  }
}
if (failures.length) throw Error(failures.join("\n"));
