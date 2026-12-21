import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";

const base = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8183";
assert.equal(new URL(base).hostname, "127.0.0.1", "Use an isolated local preview");
const output = process.env.STOREFRONT_CONTROLS_OUTPUT || ".local-artifacts/release-experiences";
await mkdir(output, { recursive: true });
const sitemap = await (await fetch(base + "/sitemap.xml")).text();
const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map(([, url]) => new URL(url).pathname)
  .filter((path) =>
    /^\/(?:jurnal(?:\/|$)|en\/journal(?:\/|$)|cadouri-din-strainatate$|arhiva-colectiilor$|en\/send-a-gift-to-romania$|en\/collection-archive$)/.test(
      path,
    ),
  );
assert.equal(paths.length, 18);
const report = [];
for (const [engine, viewport, executablePath] of [
  [chromium, { width: 1440, height: 900 }, process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE],
  [webkit, { width: 390, height: 844 }, process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE],
]) {
  const browser = await engine.launch({ executablePath });
  try {
    const page = await browser.newPage({ viewport, locale: "ro-RO", reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript(() => {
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
    for (const path of [
      ...paths,
      "/",
      "/en",
      "/produse",
      "/en/music-boxes",
      "/produs-cutiuta-muzicala-falling-in-love",
      "/en/music-box/falling-in-love",
      "/cos",
      "/auth",
      "/cont",
    ]) {
      console.log(engine.name(), path);
      errors.length = 0;
      const response = await page.goto(base + path, {
        waitUntil: "domcontentloaded",
        timeout: 30000,
      });
      assert.equal(response.status(), 200, path);
      await page.locator("h1").first().waitFor();
      await page.waitForFunction(() => document.readyState !== "loading");
      const title = await page.title();
      const h1 = await page.locator("h1").first().innerText();
      assert.ok(title && h1, path);
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        `${path}: overflow`,
      );
      if (paths.includes(path)) {
        const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
        assert.equal(canonical, "https://cutiutamagica.eu" + path);
      }
      // The account pages fetch provider capabilities on hydration. Wait for those
      // requests to complete before navigating; WebKit reports an aborted fetch as a page error.
      if (["/auth", "/cont", "/cos"].includes(path)) {
        await page.waitForLoadState("networkidle");
      }
      if (
        [
          "/jurnal",
          "/en/journal",
          "/cadouri-din-strainatate",
          "/arhiva-colectiilor",
          "/produs-cutiuta-muzicala-falling-in-love",
        ].includes(path)
      ) {
        await page.waitForLoadState("networkidle");
        const menu = page.getByRole("button", { name: /Meniu utilizator|User menu/, exact: true });
        await menu.click();
        const panel = page.locator(".atelier-menu-panel");
        await panel.waitFor();
        assert.ok(
          await panel.locator('a[href="/produse"],a[href="/en/music-boxes"]').count(),
          "catalog shortcut",
        );
        assert.ok(await panel.locator(".atelier-menu-account").count(), "account shortcut");
        await page.screenshot({
          path: `${output}/${engine.name()}-${path.replaceAll("/", "-")}-menu.png`,
        });
        await page.keyboard.press("Escape");
      }
      assert.deepEqual(errors, [], path);
      report.push({ engine: engine.name(), viewport, path, title, h1 });
    }
  } finally {
    await browser.close();
  }
}
await writeFile(output + "/routes.json", JSON.stringify(report, null, 2));
console.log(`PASS ${report.length} responsive route cases`);
