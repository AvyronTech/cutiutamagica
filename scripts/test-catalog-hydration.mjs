import { chromium } from "playwright";
import assert from "node:assert/strict";

// Read-only regression: type into SSR markup while all application scripts wait.
// Start the existing local preview first, or set QA_ORIGIN to an authorized origin.
const origin = process.env.QA_ORIGIN || "http://127.0.0.1:8107";
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
});
try {
  for (const [path, locale, width] of [
    ["/produse", "ro-RO", 1440],
    ["/en/music-boxes", "en-GB", 320],
  ]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, locale });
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
    let release;
    const scriptsReady = new Promise((resolve) => {
      release = resolve;
    });
    await page.route("**/assets/*.js", async (route) => {
      await scriptsReady;
      await route.continue();
    });
    try {
      await page.goto(origin + path, { waitUntil: "commit" });
      const field = page.locator("input[name=q]");
      await field.waitFor();
      await field.pressSequentially("Harry Potter", { delay: 15 });
      assert.equal(await field.inputValue(), "Harry Potter", "native input before hydration");
      release();
      await page.locator(".store-cart-bubble").waitFor({ state: "attached" });
      await page.waitForFunction(() =>
        document
          .querySelector(".catalog-result-heading [role=status]")
          ?.textContent.includes("Harry Potter"),
      );
      assert.equal(await field.inputValue(), "Harry Potter", "early text survives hydration");
      assert.ok(await page.locator(".catalog-browser [data-magic-card]").count());
      await field.pressSequentially(" gift", { delay: 15 });
      assert.equal(await field.inputValue(), "Harry Potter gift", "later typing is also retained");
      assert.equal(new URL(page.url()).search, "", "typing does not navigate");
      assert.deepEqual(errors, []);
      console.log("PASS delayed scripts", path, width);
    } finally {
      release();
      await page.close();
    }
  }
} finally {
  await browser.close();
}
