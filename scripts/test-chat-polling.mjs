import assert from "node:assert/strict";
import { chromium } from "playwright";
const origin = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8107";
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
});
try {
  const page = await browser.newPage({ locale: "en-GB" });
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "cutiuta:chat-session:v1",
      JSON.stringify({ conversationId: "test-polling", accessToken: "local-test-only" }),
    );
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
  let calls = 0,
    inFlight = 0,
    maximum = 0;
  await page.route("**/api/v1/chat/conversations/test-polling/messages", async (route) => {
    calls++;
    inFlight++;
    maximum = Math.max(maximum, inFlight);
    await new Promise((resolve) => setTimeout(resolve, 3500));
    try {
      await route.fulfill({ json: { data: [] } });
    } catch {
      /* Closing cancels an outstanding request. */
    } finally {
      inFlight--;
    }
  });
  await page.goto(origin + "/en/delivery", { waitUntil: "domcontentloaded" });
  await page.locator(".chat-bubble").click();
  await page.waitForTimeout(1000);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(5000);
  assert.equal(calls, 1, "hidden tabs must not poll");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(500);
  assert.equal(calls, 2, "returning to the tab refreshes once");
  assert.equal(maximum, 1, "requests must not overlap");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(4000);
  assert.equal(calls, 2, "closed chat must not poll");
  console.log(JSON.stringify({ calls, maximum, hiddenPaused: true, closedPaused: true }));
} finally {
  await browser.close();
}
