import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";

const base = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8088";
const output = process.env.MENU_PREFERENCES_OUTPUT || ".local-artifacts/user-menu-preferences";
assert.ok(
  ["localhost", "127.0.0.1"].includes(new URL(base).hostname),
  "Local preview only; no production sessions or carts changed.",
);
await mkdir(output, { recursive: true });
const results = [];
const assertRon = (price) => {
  assert.match(price, /(?:lei|RON)/);
  assert.doesNotMatch(price, /€|\bEUR\b/);
};
const selected = process.env.MENU_PREFERENCES_CASES?.split(",");
for (const [name, width, engine, en, low] of [
  ["phone-small", 320, chromium, false, false],
  ["phone", 390, chromium, false, false],
  ["tablet", 768, chromium, false, false],
  ["desktop", 1440, chromium, false, false],
  ["en-small", 320, chromium, true, false],
  ["low-power", 390, chromium, false, true],
  ["webkit", 390, webkit, false, false],
  ["webkit-en", 768, webkit, true, false],
].filter(([name]) => !selected || selected.includes(name))) {
  const browser = await engine.launch({
    executablePath:
      engine === webkit
        ? process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE
        : process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  });
  try {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      locale: en ? "en-GB" : "ro-RO",
      isMobile: width < 768,
      hasTouch: width < 768,
      reducedMotion: low ? "reduce" : "no-preference",
    });
    page.setDefaultTimeout(25000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript((low) => {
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
      if (!sessionStorage.getItem("preferences-seeded")) {
        sessionStorage.setItem("preferences-seeded", "1");
        localStorage.setItem("cutiuta:store-preferences:v1", JSON.stringify({ currency: "RON" }));
        sessionStorage.setItem(
          "cutiuta:display-rate:v1",
          JSON.stringify({
            value: { date: new Date().toISOString().slice(0, 10), ronPerEuro: 5 },
            fetched: Date.now(),
          }),
        );
      }
      if (low) Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 2 });
    }, low);
    const path = en ? "/en/music-boxes" : "/produse";
    const ready = async () => {
      await page.locator(".page-story-loader").waitFor({ state: "hidden" });
      await page.waitForFunction(() => !!document.body.dataset.storeWidgetMode);
    };
    await page.goto(base + path);
    await ready();
    const trigger = page.getByRole("button", {
      name: en ? "User menu" : "Meniu utilizator",
      exact: true,
    });
    assert.equal(
      await page.locator(".site-header__actions > button").count(),
      2,
      "Topbar keeps sound and user menu only",
    );
    await trigger.click();
    const menu = page.locator(".atelier-menu-panel");
    await menu.locator(".atelier-menu-preferences").waitFor();
    assert.equal(await menu.locator(".atelier-menu-preferences > button").count(), 3);
    assert.equal(
      await menu.getByRole("button", { name: /Moneda afișată|Display currency|EUR/ }).count(),
      1,
    );
    const glass = await menu.evaluate((node) => {
      const { backgroundColor, backdropFilter } = getComputedStyle(node);
      return { backgroundColor, backdropFilter };
    });
    if (low) {
      assert.equal(glass.backdropFilter, "none");
    } else {
      assert.match(glass.backgroundColor, /rgba\(/);
      assert.match(glass.backdropFilter, /blur\(/);
    }
    await page.waitForFunction(() => {
      const prefs = JSON.parse(localStorage.getItem("cutiuta:store-preferences:v1"));
      return prefs?.currency === "RON";
    });
    await menu.locator(".atelier-menu-currency").click();
    await page.waitForFunction(() =>
      document.querySelector(".product-price__current")?.textContent?.includes("€"),
    );
    assert.match(await menu.locator(".atelier-menu-rate").innerText(), /BCE|ECB/);
    await page.screenshot({ path: `${output}/${name}-menu-eur.png` });
    await menu.locator(".atelier-menu-currency").click();
    await page.waitForFunction(
      () => !document.querySelector(".product-price__current")?.textContent?.includes("€"),
    );
    await page.screenshot({ path: `${output}/${name}-menu.png` });
    assert.equal(await menu.locator(".atelier-menu-logout").count(), 0, "No logout for guests");
    const controls = await menu.locator(".atelier-menu-preferences > button").evaluateAll((nodes) =>
      nodes.map((n) => {
        const r = n.getBoundingClientRect();
        return { x: r.x, y: r.y, right: r.right, height: r.height };
      }),
    );
    assert.ok(
      controls.every((c) => c.height >= 24 && c.x >= 0 && c.right <= innerWidthForTest(width)),
    );
    assert.ok(Math.max(...controls.map((c) => c.y)) - Math.min(...controls.map((c) => c.y)) < 2);
    await menu
      .getByRole("button", { name: en ? "Accessibility" : "Accesibilitate", exact: true })
      .click();
    const larger = menu.getByRole("button", {
      name: en ? "Larger text" : "Mărește textul",
      exact: true,
    });
    await larger.click();
    await larger.click();
    assert.equal(await page.locator("html").evaluate((n) => getComputedStyle(n).fontSize), "20px");
    await menu
      .getByRole("button", { name: en ? "High contrast" : "Contrast ridicat", exact: true })
      .click();
    await menu
      .getByRole("button", { name: en ? "Underline links" : "Subliniază linkurile", exact: true })
      .click();
    assert.equal(await page.locator("html").getAttribute("data-store-contrast"), "true");
    assert.equal(
      await menu
        .locator(".atelier-menu-links a")
        .first()
        .evaluate((n) => getComputedStyle(n).textDecorationLine),
      "underline",
    );
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      "125% text keeps page within viewport",
    );
    await page.screenshot({ path: `${output}/${name}-accessibility.png` });
    await menu
      .getByRole("button", {
        name: en ? "Reset accessibility" : "Resetează accesibilitatea",
        exact: true,
      })
      .click();
    assert.equal(await page.locator("html").evaluate((n) => getComputedStyle(n).fontSize), "16px");
    await page.keyboard.press("Escape");
    assert.equal(await trigger.evaluate((n) => n === document.activeElement), true);
    const card = page.locator("[data-magic-card]").first();
    await card.scrollIntoViewIfNeeded();
    const cardPrice = card.locator(".product-price__current");
    const unitPrice = await cardPrice.innerText();
    assertRon(unitPrice);
    await card.getByRole("button", { name: en ? "Increase" : "Crește", exact: true }).click();
    const increasedPrice = await cardPrice.innerText();
    assertRon(increasedPrice);
    assert.notEqual(increasedPrice, unitPrice);
    const row = card.locator(".catalog-purchase__row");
    if (await row.count()) assert.ok(await row.evaluate((n) => n.scrollWidth <= n.clientWidth + 1));
    await card
      .getByRole("button", { name: en ? "Add to cart" : "Adaugă în coș", exact: true })
      .click();
    const cart = page.getByRole("dialog");
    if (!(await cart.isVisible())) await page.locator('[data-cart-target="floating"]').click();
    await cart.waitFor();
    assertRon(await cart.locator(".cart-summary").innerText());
    await cart.evaluate((node) =>
      Promise.all(node.getAnimations().map((animation) => animation.finished.catch(() => {}))),
    );
    await page.screenshot({ path: `${output}/${name}-cart.png` });
    await page.keyboard.press("Escape");
    await page.reload();
    await ready();
    assertRon(await page.locator(".product-price__current").first().innerText());
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await trigger.press("Enter");
    await menu
      .getByRole("button", {
        name: en ? "Language: English. Change language" : "Limba: română. Schimbă limba",
        exact: true,
      })
      .click();
    assert.equal(await page.locator("#atelier-menu-options button").count(), 1);
    await page.locator("#atelier-menu-options button").click();
    await page.waitForURL(base + (en ? "/produse" : "/en/music-boxes"));
    await ready();
    assertRon(await page.locator(".product-price__current").first().innerText());
    await page.goto(base + (en ? "/cos" : "/en/cart"));
    await ready();
    assertRon(await page.locator(".magic-cart-total").innerText());
    await page.goto(base + "/comanda");
    await ready();
    assertRon(await page.locator(".checkout-mobile-order-review summary strong").textContent());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    if (name === "phone" || name === "desktop") {
      await page.goto(base + "/");
      await ready();
      const playback = page.locator(".store-music-bubble");
      const chapter = page.locator("#inceput");
      const scrollPastHero = () =>
        chapter.evaluate((hero) =>
          window.scrollBy({ top: hero.getBoundingClientRect().bottom + 400, behavior: "instant" }),
        );
      await scrollPastHero();
      assert.equal(await playback.count(), 0);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await page
        .locator(".site-header")
        .getByRole("button", { name: "Pornește muzica de fundal", exact: true })
        .click();
      await page
        .locator(".site-header")
        .getByRole("button", { name: "Pauză muzică de fundal", exact: true })
        .waitFor();
      await scrollPastHero();
      await playback.waitFor();
      const buttonSurface = await playback.evaluate((node) => {
        const { backgroundColor, backgroundImage, borderTopColor } = getComputedStyle(node);
        return { backgroundColor, backgroundImage, borderTopColor };
      });
      assert.deepEqual(buttonSurface, {
        backgroundColor: "rgba(0, 0, 0, 0)",
        backgroundImage: "none",
        borderTopColor: "rgba(0, 0, 0, 0)",
      });
      assert.equal(await playback.locator("svg").getAttribute("width"), "22");
      await playback.locator(".lucide-pause").waitFor();
      if (name === "desktop") {
        await page.locator(".magic-rail-links a").first().click({ trial: true });
      }
      await page.screenshot({ path: `${output}/${name}-music.png` });
      await playback.click();
      await playback.locator(".lucide-play").waitFor();
      await playback.click();
      await playback.locator(".lucide-pause").waitFor();
    }
    assert.deepEqual(errors, []);
    results.push({ name, width, glass, errors });
    console.log("PASS preferences", name);
    if (name === "phone") {
      const contrastPage = await browser.newPage({
        viewport: { width: 390, height: 900 },
        locale: "ro-RO",
        reducedMotion: "reduce",
      });
      await contrastPage.addInitScript(() => {
        sessionStorage.setItem("cutiuta:language-visited", "1");
        localStorage.setItem("cutiuta:store-preferences:v1", JSON.stringify({ contrast: true }));
      });
      for (const [path, variant] of [
        ["/produse", "solid"],
        ["/produse", "glass"],
      ]) {
        await contrastPage.goto(base + path);
        await contrastPage.waitForFunction(
          () => document.documentElement.dataset.storeContrast === "true",
        );
        if (variant === "glass")
          await contrastPage
            .locator(".product-card-themed--solid")
            .first()
            .evaluate((node) => {
              node.classList.remove("product-card-themed--solid");
              node.classList.add("product-card-themed--glass");
            }); // Local CSS variant fixture; never persisted.
        const surface = contrastPage
          .locator(`.product-card-themed--${variant} .product-card-themed__content`)
          .first();
        await surface.waitFor({ state: "attached" });
        const colors = await surface.evaluate((node) => ({
          background: getComputedStyle(node).backgroundColor,
          text: getComputedStyle(node.querySelector("p") || node).color,
        }));
        const lum = (value) =>
          value
            .match(/[\d.]+/g)
            .slice(0, 3)
            .map(Number)
            .map((n) => {
              n /= 255;
              return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
            })
            .reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0);
        const a = lum(colors.background),
          b = lum(colors.text);
        assert.ok((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 4.5, JSON.stringify(colors));
      }
      await contrastPage.close();
      const blocked = await browser.newPage({
        viewport: { width: 320, height: 900 },
        locale: "ro-RO",
        reducedMotion: "reduce",
      });
      await blocked.addInitScript(() => {
        sessionStorage.setItem("cutiuta:language-visited", "1");
        const originalGet = Storage.prototype.getItem,
          originalSet = Storage.prototype.setItem;
        Storage.prototype.getItem = function (key) {
          if (key === "cutiuta:store-preferences:v1")
            throw new DOMException("Blocked", "SecurityError");
          return originalGet.call(this, key);
        };
        Storage.prototype.setItem = function (key, value) {
          if (key === "cutiuta:store-preferences:v1")
            throw new DOMException("Blocked", "SecurityError");
          return originalSet.call(this, key, value);
        };
      });
      await blocked.goto(base + "/produse");
      await blocked.getByRole("button", { name: "Meniu utilizator", exact: true }).click();
      await blocked.getByRole("button", { name: "Accesibilitate", exact: true }).click();
      await blocked.getByRole("button", { name: "Mărește textul", exact: true }).click();
      assert.equal(await blocked.locator("html").getAttribute("data-store-text"), "1");
      await blocked.close();
      console.log("PASS light/dark contrast and blocked preference storage");
    }
  } finally {
    await browser.close();
  }
}
function innerWidthForTest(width) {
  return width;
}
await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
