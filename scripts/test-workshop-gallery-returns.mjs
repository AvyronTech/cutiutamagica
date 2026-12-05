import { chromium, webkit, devices } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
(async () => {
  const base = process.env.WORKSHOP_PREVIEW || "http://127.0.0.1:8098",
    dir = process.env.WORKSHOP_SCREENSHOTS;
  if (dir) fs.mkdirSync(dir, { recursive: true });
  for (const [name, engine, settings] of [
    ["desktop", chromium, { viewport: { width: 1440, height: 940 } }],
    ["mobil", webkit, devices["iPhone 13"]],
  ]) {
    const browser = await engine.launch(
      engine === chromium && process.env.CHROMIUM_PATH
        ? { executablePath: process.env.CHROMIUM_PATH }
        : {},
    );
    try {
      const p = await browser.newPage(settings);
      await p.addInitScript(() =>
        localStorage.setItem(
          "cutiuta:cookie-consent:v1",
          JSON.stringify({
            necessary: true,
            experience: false,
            marketing: false,
            savedAt: new Date().toISOString(),
          }),
        ),
      );
      for (const [old, id] of [
        ["/retur", "retur"],
        ["/retragere", "formular-retur"],
      ]) {
        const resp = await p.request.get(base + old, { maxRedirects: 0 });
        assert.equal(resp.status(), 301);
        assert.ok(resp.headers().location.endsWith("/livrare#" + id), resp.headers().location);
        await p.goto(base + old);
        await p.locator("#" + id).waitFor();
      }
      const f = p.locator("#formular-retur form");
      assert.equal(await f.count(), 1);
      assert.equal(await f.getAttribute("method"), "post");
      await p.locator("#formular-retur form:not([inert])").waitFor();
      assert.equal(await f.locator("[name=requestType]").inputValue(), "withdrawal");
      await f.locator("[name=orderNumber]").fill("CM-LOCAL");
      await f.locator("[name=customerName]").fill("Verificare locală");
      await f.locator("[name=email]").fill("proba@example.com");
      await f.getByRole("button", { name: "Verifică datele" }).click();
      await f.getByText("Verifică solicitarea", { exact: true }).waitFor();
      await p.goto(base + "/livrare");
      await p.locator("#livrare").waitFor();
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      if (dir)
        await p.screenshot({
          path: dir + "/livrare-" + name + ".jpg",
          quality: 80,
          fullPage: true,
        });
      const reqs = [];
      p.on("request", (req) => reqs.push(req.url()));
      await p.goto(base + "/personalizeaza");
      const gallery = p.getByRole("group", { name: "Imaginile Atelierului" }).first();
      await gallery.scrollIntoViewIfNeeded();
      const thumbs = gallery.locator("button");
      assert.equal(await thumbs.count(), 8);
      await Promise.all([
        p.waitForResponse((resp) => resp.url().endsWith("-preview.webp") && resp.status() === 200),
        thumbs.nth(1).click(),
      ]);
      await p.waitForFunction(() =>
        [...document.querySelectorAll('fieldset img[src*="cinema-v1"]')].every(
          (i) => i.complete && i.naturalWidth === 200,
        ),
      );
      assert.equal(await thumbs.nth(1).getAttribute("aria-pressed"), "true");

      assert.ok(reqs.some((url) => url.endsWith("-preview.webp")));
      assert.ok(!reqs.some((url) => /cinema-v1\/[^/]+\.jpg$/.test(url)));
      if (dir) await gallery.screenshot({ path: dir + "/imagini-" + name + ".jpg", quality: 90 });
      console.log(name, "OK");
    } finally {
      await browser.close();
    }
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
