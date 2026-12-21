import { chromium, webkit, devices } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const base = process.env.QA_ORIGIN || "http://127.0.0.1:8107",
  out = ".local-artifacts/languages-header-20261213";
let results = [];
await fs.mkdir(out, { recursive: true });

const publicOrigin = "https://cutiutamagica.eu";
const bot = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
});
try {
  const page = await bot.newPage({ javaScriptEnabled: false, userAgent: "Googlebot/2.1" });
  for (const [path, lang] of [
    ["/", "ro"],
    ["/en", "en"],
  ]) {
    const url = publicOrigin + path;
    const response = await page.goto(base + path);
    assert.equal(response.status(), 200);
    assert.equal(new URL(page.url()).pathname, path);
    assert.equal(await page.locator("html").getAttribute("lang"), lang);
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), url);
    assert.equal(
      await page.locator('link[rel="alternate"][hreflang="ro"]').getAttribute("href"),
      publicOrigin + "/",
    );
    assert.equal(
      await page.locator('link[rel="alternate"][hreflang="en"]').getAttribute("href"),
      publicOrigin + "/en",
    );
    const schema = (await page.locator('script[type="application/ld+json"]').allTextContents()).map(
      (node) => JSON.parse(node),
    );
    const featured = schema.find((node) => node["@type"] === "ItemList");
    assert.equal(featured["@id"], url + "#featured-products");
    if (lang === "en") {
      const englishHome = schema.find((node) => node["@type"] === "WebPage");
      assert.equal(englishHome.url, url);
      assert.equal(englishHome.inLanguage, "en-GB");
      assert.match(await page.title(), /delivered in Romania/);
      await page
        .locator("summary")
        .filter({ hasText: "Can I send a music box to someone in Romania?" })
        .waitFor();
      assert.equal(englishHome.mainEntity["@id"], featured["@id"]);
      assert.equal(
        await page
          .getByRole("link", { name: "Delivery options", exact: true })
          .getAttribute("href"),
        "/en/delivery",
      );
    }
    results.push({ name: `homepage-canonical-${lang}`, url });
    console.log("PASS homepage canonical", lang);
  }
} finally {
  await bot.close();
}

for (const v of [
  { name: "english-entry", locale: "en-GB", path: "/produse", expected: "/en/music-boxes" },
  {
    name: "english-product",
    locale: "en-US",
    path: "/produs-cutiuta-muzicala-pisicuta-si-luna",
    expected: "/en/music-box/pisicuta-si-luna",
  },
  {
    name: "english-query",
    locale: "en-GB",
    path: "/produse?utm_source=language#catalog-alegere",
    expected: "/en/music-boxes?utm_source=language#catalog-alegere",
  },
  { name: "romanian", locale: "ro-RO", path: "/produse", expected: "/produse" },
  { name: "manual-ro", locale: "en-GB", preference: "ro", path: "/produse", expected: "/produse" },
  { name: "explicit-en", locale: "ro-RO", path: "/en/music-boxes", expected: "/en/music-boxes" },
  {
    name: "storage-blocked",
    locale: "en-GB",
    block: true,
    path: "/produse",
    expected: "/en/music-boxes",
  },
  { name: "crawler", locale: "en-GB", crawler: true, path: "/produse", expected: "/produse" },
  {
    name: "preserve-early-input",
    locale: "en-GB",
    path: "/produse",
    expected: "/produse",
    delayed: true,
  },
]) {
  const b = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  });
  try {
    const p = await b.newPage({ locale: v.locale, viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(45000);
    let errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript((v) => {
      localStorage.setItem(
        "cutiuta:cookie-consent:v1",
        JSON.stringify({
          necessary: true,
          experience: false,
          marketing: false,
          savedAt: new Date().toISOString(),
        }),
      );
      if (v.preference) localStorage.setItem("cutiuta:menu-language", v.preference);
      if (v.crawler) Object.defineProperty(navigator, "userAgent", { get: () => "Googlebot/2.1" });
      if (v.block) {
        const orig = Storage.prototype.getItem;
        Storage.prototype.getItem = function (k) {
          if (k.startsWith("cutiuta:menu-language") || k.startsWith("cutiuta:language-visited"))
            throw new DOMException("Blocked", "SecurityError");
          return orig.call(this, k);
        };
      }
    }, v);
    if (v.delayed) {
      let release;
      const gate = new Promise((resolve) => {
        release = resolve;
      });
      await p.route("**/assets/*.js", async (route) => {
        await gate;
        await route.continue();
      });
      await p.goto(base + v.path, { waitUntil: "commit" });
      await p.locator("input[name=q]").pressSequentially("Harry Potter", { delay: 15 });
      release();
    } else await p.goto(base + v.path);
    await p.waitForURL(base + v.expected);
    await p.locator(".store-cart-bubble").waitFor({ state: "attached" });
    await p.waitForTimeout(100);
    assert.equal(
      new URL(p.url()).pathname + new URL(p.url()).search + new URL(p.url()).hash,
      v.expected,
    );
    if (v.delayed) assert.equal(await p.locator("input[name=q]").inputValue(), "Harry Potter");
    assert.deepEqual(errors, []);
    results.push({ name: v.name, url: p.url(), errors });
    console.log("PASS language", v.name);
  } finally {
    await b.close();
  }
}
for (const v of [
  { name: "desktop", engine: chromium, options: { viewport: { width: 1440, height: 950 } } },
  {
    name: "mobile-320",
    engine: chromium,
    options: { viewport: { width: 320, height: 780 }, isMobile: true, hasTouch: true },
  },
  { name: "iphone", engine: webkit, options: devices["iPhone 13"] },
  {
    name: "low-device",
    engine: chromium,
    low: true,
    options: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  },
]) {
  const b = await v.engine.launch({
    executablePath:
      (v.engine === webkit
        ? process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE_PATH
        : process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) || undefined,
  });
  try {
    let p = await b.newPage({ ...v.options, locale: "en-GB" });
    let errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() => {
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
    if (v.low) {
      await p.emulateMedia({ reducedMotion: "reduce" });
      await p.addInitScript(() => {
        Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 2 });
        Object.defineProperty(navigator, "deviceMemory", { get: () => 2 });
        Object.defineProperty(navigator, "connection", {
          get: () => ({ saveData: true, effectiveType: "3g" }),
        });
      });
    }
    await p.goto(base + "/en/music-boxes");
    await p.locator(".store-cart-bubble").waitFor({ state: "attached" });
    const art = p.locator(".site-header__atelier-art");
    await art.waitFor();
    assert.equal(await art.getAttribute("aria-hidden"), "true");
    assert.equal(await art.evaluate((e) => getComputedStyle(e).animationName), "none");
    const bounds = await p.locator(".site-header__brand,.site-header__actions").evaluateAll((ns) =>
      ns.map((n) => {
        const r = n.getBoundingClientRect();
        return { left: r.left, right: r.right };
      }),
    );
    assert.ok(bounds[0].right <= bounds[1].left + 1, JSON.stringify(bounds));
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await p.screenshot({ path: `${out}/header-${v.name}.png` });
    const menu = p.getByRole("button", { name: "User menu", exact: true });
    await menu.click();
    await p.locator("#atelier-popover").waitFor();
    assert.ok((await p.locator("#atelier-popover").innerText()).includes("Music boxes"));
    await p.keyboard.press("Escape");
    assert.equal(await menu.evaluate((e) => e === document.activeElement), true);
    await menu.click();
    await p
      .getByRole("button", { name: "Language: English. Change language", exact: true })
      .click();
    assert.equal(await p.locator("#atelier-menu-options button").count(), 1);
    assert.equal(
      (await p.locator("#atelier-menu-options button").innerText()).trim(),
      "RO · Română",
    );
    await p.locator("#atelier-menu-options button").click();
    await p.waitForURL(base + "/produse");
    assert.equal(await p.evaluate(() => localStorage.getItem("cutiuta:menu-language")), "ro");
    await p.evaluate(() => document.fonts.ready);
    const romanianBounds = await p
      .locator(".site-header__brand,.site-header__actions")
      .evaluateAll((nodes) =>
        nodes.map((node) => {
          const rect = node.getBoundingClientRect();
          return { left: rect.left, right: rect.right };
        }),
      );
    assert.ok(
      romanianBounds[0].right <= romanianBounds[1].left + 1,
      JSON.stringify(romanianBounds),
    );
    assert.deepEqual(errors, []);
    results.push({ name: v.name, bounds, romanianBounds, errors });
    console.log("PASS header", v.name);
  } finally {
    await b.close();
  }
}
await fs.writeFile(
  out + "/" + (process.env.QA_LABEL || "browser") + ".json",
  JSON.stringify(results, null, 2),
);
