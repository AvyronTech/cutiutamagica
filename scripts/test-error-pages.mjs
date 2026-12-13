import { createServer } from "node:http";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { renderErrorPage } from "../src/lib/error-page.ts";

const output = process.env.ERROR_QA_OUTPUT || ".local-artifacts/domain-errors/visual";
await mkdir(output, { recursive: true });
// Only this localhost harness can inject statuses; no debug route is deployed.
const server = createServer((req, res) => {
  const url = new URL(req.url, "http://localhost"),
    value = url.pathname.split("/").at(-1);
  const status = value === "offline" ? "offline" : Number(value);
  res.writeHead(status === "offline" ? 503 : status, {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(renderErrorPage({ status, english: url.pathname.startsWith("/en/") }));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`,
  results = [];
try {
  for (const [name, engine, width] of [
    ["small", chromium, 320],
    ["desktop", chromium, 1440],
    ["webkit", webkit, 390],
  ]) {
    const browser = await engine.launch({
      executablePath:
        engine === webkit
          ? process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE
          : process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    });
    try {
      const page = await browser.newPage({
        viewport: { width, height: 900 },
        reducedMotion: "reduce",
      });
      const errors = [],
        resources = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (!r.isNavigationRequest()) resources.push(r.url());
      });
      for (const status of [400, 401, 403, 404, 429, 500, 501, 503, "offline"]) {
        for (const english of [false, true]) {
          const response = await page.goto(`${origin}/${english ? "en/" : ""}${status}`);
          assert.equal(response.status(), status === "offline" ? 503 : status);
          assert.equal(await page.locator("h1").count(), 1);
          assert.equal(await page.locator("html").getAttribute("lang"), english ? "en" : "ro");
          assert.ok(await page.locator(".cm-error__code").isVisible());
          assert.equal(
            await page.locator("meta[name=robots]").getAttribute("content"),
            "noindex, nofollow",
          );
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
          assert.ok((await page.locator(".cm-error__button").first().boundingBox()).height >= 44);
          if (status === 404)
            assert.equal(
              await page.locator(".cm-error__button").first().getAttribute("href"),
              english ? "/en/music-boxes" : "/produse",
            );
          if ([401, 404, 500, 501, "offline"].includes(status) && !english)
            await page.screenshot({ path: `${output}/${name}-${status}.png`, fullPage: true });
          results.push({ name, width, status, english });
        }
      }
      assert.deepEqual(errors, []);
      assert.deepEqual(resources, []);
      console.log("PASS", name, "18 localized error screens, no overflow, no scripts/resources");
    } finally {
      await browser.close();
    }
  }
} finally {
  await new Promise((resolve) => server.close(resolve));
}
await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
