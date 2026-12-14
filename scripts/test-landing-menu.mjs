import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";

const origin = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8107";
const output = process.env.STOREFRONT_CONTROLS_OUTPUT || ".local-artifacts/landing-menu-glass";
await mkdir(output, { recursive: true });
const cases = process.env.CONTROL_CASES?.split(",");
const results = [];
for (const [name, width, engine, english, low] of [
  ["desktop", 1440, chromium, false, false],
  ["phone", 390, chromium, false, false],
  ["english", 320, chromium, true, false],
  ["low-power", 390, chromium, false, true],
  ["webkit", 390, webkit, false, false],
].filter(([name]) => !cases || cases.includes(name))) {
  const b = await engine.launch({
    executablePath:
      engine === webkit
        ? process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE
        : process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  });
  try {
    const p = await b.newPage({
      viewport: { width, height: 900 },
      locale: english ? "en-GB" : "ro-RO",
      isMobile: width < 768,
      hasTouch: width < 768,
      reducedMotion: low ? "reduce" : "no-preference",
    });
    p.setDefaultTimeout(20000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript((low) => {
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
      if (low) Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 2 });
    }, low);
    const ready = async () => {
      await p.waitForFunction(() => !!document.body.dataset.storeWidgetMode);
      await p.locator(".page-story-loader").waitFor({ state: "hidden" });
      await p.evaluate(() => document.fonts.ready);
    };
    const home = origin + (english ? "/en" : "/");
    await p.goto(home);
    await ready();
    const art = p.locator(".site-header__atelier-art");
    assert.equal(await art.locator("pattern").count(), 1);
    const pattern = await art.locator("pattern").getAttribute("id");
    assert.equal(await art.locator(":scope > rect").getAttribute("fill"), `url(#${pattern})`);
    const trigger = p.getByRole("button", {
      name: english ? "User menu" : "Meniu utilizator",
      exact: true,
    });
    await trigger.click();
    const menu = p.locator(".atelier-menu-panel");
    await menu.waitFor();
    const glass = await menu.evaluate((n) => {
      const s = getComputedStyle(n),
        r = n.getBoundingClientRect();
      return {
        background: s.backgroundImage,
        filter: s.backdropFilter || s.webkitBackdropFilter,
        effects: n.dataset.effects,
        right: r.right,
        left: r.left,
        bottom: r.bottom,
        scrollY,
      };
    });
    assert.ok(
      glass.background.includes("radial-gradient") && glass.background.includes("linear-gradient"),
    );
    assert.ok(glass.left >= 0 && glass.right <= width && glass.bottom <= 900);
    assert.equal(glass.filter, low ? "none" : "blur(14px) saturate(1.25)");
    await p.waitForTimeout(500);
    assert.equal(await menu.isVisible(), true);
    assert.equal(await p.evaluate(() => scrollY), glass.scrollY);
    assert.equal(
      await menu
        .getByRole("link", { name: english ? "Guides" : "Ghiduri", exact: true })
        .getAttribute("href"),
      english ? "/en/gift-guides" : "/ghid-cadouri-personalizate",
    );
    await p.screenshot({ path: `${output}/${name}-menu.png` });
    await p.keyboard.press("Escape");
    await menu.waitFor({ state: "hidden" });
    assert.equal(await trigger.evaluate((n) => n === document.activeElement), true);
    await trigger.click();
    await menu.waitFor();
    await p.mouse.click(1, 300);
    await menu.waitFor({ state: "hidden" });
    const calendar = p.locator(".gift-calendar-cta");
    // Let the review carousel enter/leave view before navigating. Three reviews
    // fit on desktop, so autoplay must not start an uninitialized plugin there.
    const reviews = p.locator(".review-viewport");
    await reviews.scrollIntoViewIfNeeded();
    const transform = () =>
      p.locator(".review-track").evaluate((n) => getComputedStyle(n).transform);
    const before = await transform();
    await p.waitForTimeout(1600);
    if (width < 768 && !low)
      assert.notEqual(await transform(), before, "scrollable reviews must still autoplay");
    if (name === "desktop") {
      await p.setViewportSize({ width: 390, height: 900 });
      await reviews.scrollIntoViewIfNeeded();
      await p.waitForTimeout(300);
      const narrow = await transform();
      await p.waitForTimeout(1600);
      assert.notEqual(await transform(), narrow, "autoplay must resume after a scrollable resize");
      await p.setViewportSize({ width, height: 900 });
      await reviews.scrollIntoViewIfNeeded();
      await p.waitForTimeout(1600);
    }
    assert.equal(
      (await calendar.textContent()).trim(),
      english ? "Create your account" : "Creează-ți contul",
    );
    assert.equal(await calendar.getAttribute("href"), "/cont");
    await calendar.click();
    await p.waitForURL("**/cont");
    await p.locator(".customer-account-page").waitFor();
    await p.goto(home);
    await ready();
    const rewards = p.locator(".landing-rewards__actions .magic-button");
    assert.equal(
      (await rewards.textContent()).trim(),
      english ? "Go to Magic Star" : "Către Magic Star",
    );
    assert.equal(await rewards.getAttribute("href"), "/magic-rewards");
    await rewards.click();
    await p.waitForURL("**/magic-rewards");
    await p.getByRole("heading", { level: 1, name: /Magic Stars/ }).waitFor();
    assert.deepEqual(errors, []);
    results.push({ name, glass, calendar: "/cont", rewards: "/magic-rewards", errors });
    console.log("PASS", name);
  } finally {
    await b.close();
  }
}
await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
