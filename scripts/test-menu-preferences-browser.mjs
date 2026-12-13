import assert from "node:assert/strict";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";

const base = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8088";
const output = process.env.MENU_PREFERENCES_OUTPUT || ".local-artifacts/user-menu-preferences";
assert.ok(
  ["localhost", "127.0.0.1"].includes(new URL(base).hostname),
  "Local preview only; no production sessions or carts changed.",
);
await mkdir(output, { recursive: true });
const rpcSource = (
  await Promise.all(
    (await readdir("dist/server/assets"))
      .filter((f) => /display-currency.functions.*\.js$/.test(f))
      .map((f) => readFile("dist/server/assets/" + f, "utf8")),
  )
).join("\n");
const rateId = rpcSource.match(/id:\s*"([a-f0-9]{64})",\s*name:\s*"getDisplayExchangeRate"/)?.[1];
assert.ok(rateId, "Built official rate function exists");
const results = [];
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
    assert.equal(await menu.locator(".atelier-menu-preferences > button").count(), 3);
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
    const numeric = (value) =>
      Number(
        value
          .replace(/[^\d.,]/g, "")
          .replace(/\.(?=\d{3}(?:\D|$))/g, "")
          .replace(",", "."),
      );
    const ronUnit = numeric(await page.locator(".product-price__current").first().innerText());
    await menu.getByRole("button", { name: /(?:Moneda afișată|Display currency):/ }).click();
    await menu.getByRole("button", { name: /(?:Moneda afișată|Display currency): EUR/ }).waitFor();
    const rateText = await menu.locator(".atelier-menu-rate").innerText();
    assert.match(rateText, en ? /Payment remains in RON/ : /Plata rămâne în RON/);
    await page.screenshot({ path: `${output}/${name}-menu.png` });
    await page.keyboard.press("Escape");
    assert.equal(await trigger.evaluate((n) => n === document.activeElement), true);
    const card = page.locator("[data-magic-card]").first();
    await card.scrollIntoViewIfNeeded();
    await page.waitForFunction(() =>
      document.querySelector(".product-price__current")?.textContent?.includes("€"),
    );
    assert.match(await card.locator(".product-price__current").innerText(), /€/);
    const officialRate = await page.evaluate(
      () => JSON.parse(sessionStorage.getItem("cutiuta:display-rate:v1")).value.ronPerEuro,
    );
    assert.equal(
      numeric(await card.locator(".product-price__current").innerText()),
      Math.round((ronUnit * 100) / officialRate) / 100,
    );

    await card.getByRole("button", { name: en ? "Increase" : "Crește", exact: true }).click();
    assert.equal(
      numeric(await card.locator(".product-price__current").innerText()),
      Math.round((ronUnit * 200) / officialRate) / 100,
    );
    const row = card.locator(".catalog-purchase__row");
    if (await row.count()) assert.ok(await row.evaluate((n) => n.scrollWidth <= n.clientWidth + 1));
    await card
      .getByRole("button", { name: en ? "Add to cart" : "Adaugă în coș", exact: true })
      .click();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    await trigger.click();
    await menu.getByRole("button", { name: /^(Coșul meu|My cart)/ }).click();
    const cart = page.getByRole("dialog");
    await cart.waitFor();
    assert.match(await cart.locator(".cart-summary").innerText(), /€/);
    assert.match(await cart.locator(".cart-summary").innerText(), /RON/);
    await cart.evaluate((node) =>
      Promise.all(node.getAnimations().map((animation) => animation.finished.catch(() => {}))),
    );
    await page.screenshot({ path: `${output}/${name}-cart.png` });
    await page.keyboard.press("Escape");
    await page.reload();
    await ready();
    await page.waitForFunction(() =>
      document.querySelector(".product-price__current")?.textContent?.includes("€"),
    );
    await trigger.click();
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
    await page.waitForFunction(() =>
      document.querySelector(".product-price__current")?.textContent?.includes("€"),
    );
    await page.goto(base + "/comanda");
    await ready();
    assert.match(
      await page.locator("main").innerText(),
      /Comanda și plata se finalizează\s+în RON/,
    );
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.deepEqual(errors, []);
    results.push({ name, width, officialRate: rateText, errors });
    console.log("PASS preferences", name);
    if (name === "phone") {
      const failure = await browser.newPage({
        viewport: { width: 390, height: 900 },
        locale: "ro-RO",
        reducedMotion: "reduce",
      });
      await failure.addInitScript(() => {
        sessionStorage.setItem("cutiuta:language-visited", "1");
        localStorage.setItem("cutiuta:store-preferences:v1", JSON.stringify({ currency: "EUR" }));
      });
      await failure.route(`**/_serverFn/${rateId}*`, (route) => route.abort());
      await failure.goto(base + "/produse");
      await failure.getByRole("button", { name: "Meniu utilizator", exact: true }).click();
      await failure
        .locator(".atelier-menu-rate")
        .filter({ hasText: "Curs indisponibil" })
        .waitFor();
      assert.doesNotMatch(
        await failure.locator(".product-price__current").first().innerText(),
        /€/,
      );
      await failure.close();
      console.log("PASS unavailable official feed falls back to RON");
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
