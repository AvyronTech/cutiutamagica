import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const base = process.env.QA_ORIGIN || "http://127.0.0.1:8107";
const source = process.env.QA_SITEMAP_ORIGIN || base;
const output = process.env.QA_OUTPUT || ".local-artifacts/gsc-quality-20261213/pages";
await fs.mkdir(output, { recursive: true });
const sitemap = await fetch(source + "/sitemap.txt");
assert.equal(sitemap.status, 200);
const paths = [
  ...new Set(
    (await sitemap.text())
      .trim()
      .split(/\s+/)
      .map((u) => new URL(u).pathname),
  ),
];
assert.ok(paths.length >= 13);
const selected = process.env.QA_DEVICES?.split(",");
const results = [];
const variants = [
  { name: "desktop", engine: chromium, width: 1440, height: 1000 },
  { name: "mobile-320", engine: chromium, width: 320, height: 844 },
  { name: "webkit-mobile", engine: webkit, width: 390, height: 844 },
];
for (const v of variants.filter((v) => !selected || selected.includes(v.name))) {
  const browser = await v.engine.launch({
    executablePath:
      process.env[
        v.engine === webkit
          ? "PLAYWRIGHT_WEBKIT_EXECUTABLE_PATH"
          : "PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH"
      ] || undefined,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: v.width, height: v.height },
      locale: "ro-RO",
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(45000);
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
      window.__qaVitals = { lcp: 0, cls: 0 };
      try {
        new PerformanceObserver((l) => {
          for (const e of l.getEntries()) window.__qaVitals.lcp = e.startTime;
        }).observe({ type: "largest-contentful-paint", buffered: true });
        new PerformanceObserver((l) => {
          for (const e of l.getEntries()) if (!e.hadRecentInput) window.__qaVitals.cls += e.value;
        }).observe({ type: "layout-shift", buffered: true });
      } catch {}
    });
    let errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    for (const path of paths) {
      errors = [];
      const failures = [];
      const response = await page.goto(base + path, {
        waitUntil: "domcontentloaded",
        timeout: 60000,
      });
      assert.equal(response.status(), 200, path);
      await page.locator("h1").first().waitFor();
      await page.locator(".site-header__language").count();
      await page.waitForTimeout(600);
      const initial = await page.evaluate(() => ({
        fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime,
        ...window.__qaVitals,
      }));
      for (const ratio of [0, 0.5, 1]) {
        await page.evaluate(
          (r) =>
            window.scrollTo({
              top: (document.documentElement.scrollHeight - innerHeight) * r,
              behavior: "instant",
            }),
          ratio,
        );
        await page.waitForTimeout(120);
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2))
          failures.push("horizontal overflow at " + ratio);
      }
      const d = await page.evaluate(() => ({
        title: document.title,
        h1: document.querySelectorAll("h1").length,
        desc: document.querySelector("meta[name=description]")?.content,
        canonical: document.querySelector("link[rel=canonical]")?.href,
        lang: document.documentElement.lang,
        footer: !!document.querySelector("footer"),
        broken: [...document.images]
          .filter((i) => i.complete && i.currentSrc && !i.naturalWidth)
          .map((i) => i.currentSrc),
      }));
      if (!d.title || !d.desc || d.h1 !== 1 || !d.footer) failures.push("page structure");
      if (new URL(d.canonical).pathname !== path) failures.push("canonical");
      if (d.lang !== (path.startsWith("/en") ? "en" : "ro")) failures.push("language");
      if (d.broken.length) failures.push("broken images");
      if (errors.length) failures.push("JS exceptions");
      const item = { device: v.name, path, ...d, metrics: initial, errors: [...errors], failures };
      results.push(item);
      await fs.writeFile(output + "/results.json", JSON.stringify(results, null, 2));
      if (
        [
          "/",
          "/en",
          "/produse",
          "/personalizeaza",
          "/despre-cutiuta",
          "/livrare",
          "/retur",
        ].includes(path) ||
        failures.length
      ) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: output + "/" + v.name + path.replaceAll("/", "-") + ".png" });
      }
      console.log(failures.length ? "FAIL" : "PASS", v.name, path, JSON.stringify(failures));
    }
  } finally {
    await browser.close();
  }
}
const failed = results.filter((r) => r.failures.length);
console.log(
  JSON.stringify({
    checks: results.length,
    failures: failed.length,
    results: output + "/results.json",
  }),
);
assert.deepEqual(failed, [], "public page regressions");
