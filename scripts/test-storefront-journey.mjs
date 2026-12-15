import { chromium, webkit, devices } from "playwright";
import assert from "node:assert/strict";

async function checkJourney() {
  for (const [name, engine, settings] of [
    ["desktop", chromium, { viewport: { width: 1440, height: 940 } }],
    ["iPhone", webkit, devices["iPhone 13"]],
  ]) {
    const browser = await engine.launch(
      engine === chromium ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {},
    );
    try {
      const p = await browser.newPage({
        ...settings,
        locale: "ro-RO",
        reducedMotion: "reduce",
        serviceWorkers: "block",
      });
      p.setDefaultTimeout(15000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(p.url() + " " + e.message));
      const origin = new URL(process.env.WORKSHOP_PREVIEW || "http://127.0.0.1:8098").origin;
      await p.goto(origin + "/produs-cutiuta-muzicala-pisicuta-si-luna");
      await p.locator(".product-add-button").click();
      await p.locator('a.product-checkout-link[href="/comanda"]').click();
      const checkout = p.locator("#checkout-form");
      await checkout.waitFor();
      const buyerName = checkout.locator('input[name="name"]');
      assert.equal(await buyerName.inputValue(), "");
      assert.equal(await buyerName.getAttribute("autocomplete"), "section-buyer name");
      assert.equal(await checkout.evaluate((f) => f.checkValidity()), false);
      await p.waitForLoadState("networkidle");
      await p.reload();
      await p.locator("#checkout-form").waitFor();
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
        false,
      );
      await p.waitForLoadState("networkidle");
      await p.goto(origin + "/auth");
      await p.locator("input[type=email]").first().waitFor();
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
        false,
      );
      const gate = await p.request.get(origin + "/api/v1/admin/workshop");
      assert.ok([401, 403].includes(gate.status()));
      const draft = await p.request.get(origin + "/api/v1/workshop/draft");
      assert.equal(draft.status(), 401);
      assert.deepEqual(errors, []);
      console.log(
        name,
        "product, cart persistence, checkout validation, login and private endpoints passed",
      );
    } finally {
      await browser.close();
    }
  }
}
await checkJourney();
