import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
const base = process.env.QA_BASE || "http://127.0.0.1:8094";
assert.match(base, /^http:\/\/127\.0\.0\.1:809[34]$/);
const out = ".local-artifacts/pagespeed-bing";
mkdirSync(out, { recursive: true });
const rows = [];
const paths = [
  "/",
  "/en",
  "/produse",
  "/produs-cutiuta-muzicala-pisicuta-si-luna",
  "/personalizeaza",
  "/en/personalised-music-box",
  "/despre-cutiuta",
  "/livrare",
  "/ghid-cadouri-personalizate",
  "/cos",
  "/comanda",
  "/auth",
];
for (const [name, width, engine, exe] of [
  [
    "desktop",
    1440,
    chromium,
    "/Users/niss/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-x64/chrome-headless-shell",
  ],
  [
    "mobile",
    390,
    chromium,
    "/Users/niss/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-x64/chrome-headless-shell",
  ],
  ["webkit", 390, webkit, "/Users/niss/Library/Caches/ms-playwright/webkit-2388/pw_run.sh"],
]) {
  const browser = await engine.launch({ executablePath: exe });
  try {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      locale: "ro-RO",
      reducedMotion: "reduce",
    });
    await context.addInitScript(() => {
      localStorage.setItem("cutiuta:menu-language", "ro");
      sessionStorage.setItem("cutiuta:language-visited", "1");
    });
    const page = await context.newPage();
    let errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    for (const path of paths) {
      console.log(`Checking ${name} ${path}`);
      errors = [];
      const response = await page.goto(base + path);
      assert.equal(response.status(), 200, path);
      await page.locator("h1").first().waitFor();
      if (path === "/personalizeaza" || path === "/en/personalised-music-box") {
        await page.locator(".work-grid").waitFor({ timeout: 20000 });
        await page.waitForFunction(
          () => document.querySelector(".work-stage img")?.naturalWidth > 0,
        );
      }
      if (path === "/" || path === "/en") {
        await page.waitForFunction(
          () =>
            document.body.dataset.storeWidgetMode &&
            document.querySelector("#home-chapter-styles")?.media === "all",
        );
        await page.evaluate(() => document.fonts.ready);
        await page.locator("#povesti").scrollIntoViewIfNeeded();
        await page.waitForFunction(() =>
          [...document.querySelectorAll(".scene-backdrop")].some((i) => i.naturalWidth > 0),
        );
        assert.equal(
          await page.locator(".landing-world--enhanced").count(),
          0,
          "reduced-motion uses static chapter fallback",
        );
        await page.screenshot({ path: `${out}/${name}-${path === "/" ? "ro" : "en"}-chapter.png` });
      }
      const layout = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth > innerWidth + 2,
        heading: document.querySelector("h1")?.textContent,
        title: document.title,
        missingAlt: document.querySelectorAll("img:not([alt])").length,
      }));
      assert.equal(layout.overflow, false, `${name} ${path}: horizontal overflow`);
      assert.equal(layout.missingAlt, 0, path);
      // Finish this document's requests before a hard navigation. WebKit reports
      // cancelled old-document fetches against the next page otherwise.
      await page.waitForLoadState("networkidle");
      assert.deepEqual(errors, [], `${name} ${path}: JS errors`);
      if (!["/", "/en", "/comanda"].includes(path))
        await page.screenshot({ path: `${out}/${name}-${path.slice(1).replaceAll("/", "-")}.png` });
      rows.push({ name, path, ...layout, errors });
    }
    // Route transitions must apply the deferred sheet even without executing a new inline script.
    await page.goto(base + "/produs-cutiuta-muzicala-pisicuta-si-luna");
    await page.locator(".site-header__brand").click();
    await page.waitForURL(base + "/");
    await page.waitForFunction(
      () => document.querySelector("#home-chapter-styles")?.media === "all",
    );
    for (const w of [width - 20, width]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.evaluate(() => new Promise(requestAnimationFrame));
    }
    assert.deepEqual(errors, [], "route return and resize must be stable");
    rows.push({ name, path: "client-route-return", deferredStyles: true });
    // Admin and PWA use the existing local QA session only, never production credentials.
    const q = JSON.parse(readFileSync("/tmp/cutiuta-security-gift-vote/qa-private.json", "utf8"));
    const dbfile = q.db.replace(
      "/tmp/cutiuta-security-gift-vote/state",
      "/tmp/cm-perf-after-state",
    );
    assert.ok(
      dbfile.startsWith("/tmp/cm-perf-after-state/") ||
        dbfile.startsWith("/private/tmp/cm-perf-after-state/"),
    );
    const db = new DatabaseSync(dbfile);
    db.prepare(
      "UPDATE admin_sessions SET expires_at=datetime('now','+2 hours'),idle_expires_at=datetime('now','+2 hours') WHERE token_hash=?",
    ).run(createHash("sha256").update(q.cookie).digest("base64"));
    db.close();
    await context.addCookies([
      { name: "cm_admin_session", value: q.cookie, url: base, httpOnly: true, sameSite: "Lax" },
    ]);
    await page.goto(base + "/admin/products");
    await page.locator("link[rel=manifest]").waitFor({ state: "attached" });
    assert.deepEqual(errors, []);
    rows.push({ name, path: "/admin/products", authenticated: true });
    await page.screenshot({ path: `${out}/${name}-admin.png` });
    await context.close();
  } finally {
    await browser.close();
  }
}
const browser = await chromium.launch({
  executablePath:
    "/Users/niss/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-x64/chrome-headless-shell",
});
try {
  // A new EN device downloads the app once, after the early language choice.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-GB" });
  const page = await ctx.newPage();
  const bundles = [];
  page.on("requestfinished", (r) => {
    if (/\/assets\/(?:react-vendor-|index-).*\.js$/.test(r.url())) bundles.push(r.url());
  });
  await page.goto(base + "/");
  await page.waitForURL(base + "/en");
  await page.waitForFunction(() => document.querySelector("#home-chapter-styles")?.media === "all");
  const count = bundles.filter((u) => u.includes("react-vendor")).length;
  assert.equal(count, 1, "language selection must not download React twice");
  await page.locator("#povesti").scrollIntoViewIfNeeded();
  await page.waitForFunction(
    () =>
      document.querySelector(".landing-world--enhanced") &&
      document.querySelector(".landing-world-image--story img")?.naturalWidth > 0,
  );
  assert.equal(
    await page.locator(".collection-scene .scene-backdrop[src]").count(),
    0,
    "enhanced scene must not fetch a duplicate static background",
  );
  rows.push({
    name: "automatic-language",
    path: "/en",
    reactDownloads: count,
    enhancedWorld: true,
  });
  await ctx.close();
  // The complete story and local scenery survive disabled JavaScript.
  const nojs = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
    locale: "ro-RO",
  });
  const p = await nojs.newPage();
  await p.goto(base + "/");
  await p.locator("#povesti").scrollIntoViewIfNeeded();
  assert.ok((await p.locator("noscript .scene-backdrop[src]").count()) > 0);
  assert.equal(
    await p.locator(".page-story-loader").isVisible(),
    false,
    "no-JS users must not be trapped behind the cinematic overlay",
  );
  await p.screenshot({ path: `out/nojs.png`.replace("out/", out + "/") });
  rows.push({ name: "no-javascript", fallback: true });
  await nojs.close();
} finally {
  await browser.close();
}
writeFileSync(out + "/browser-results.json", JSON.stringify(rows, null, 2));
console.log(JSON.stringify({ scenarios: rows.length, problems: [], out }));
