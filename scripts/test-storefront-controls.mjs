import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";
const origin = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8106";
const output = ".local-artifacts/storefront-controls";
await mkdir(output, { recursive: true });
const results = [];
for (const variant of [
  { name: "desktop", width: 1440, height: 1000 },
  { name: "phone", width: 390, height: 844 },
  { name: "small-phone", width: 360, height: 800 },
  { name: "low-power", width: 390, height: 844, low: true },
  { name: "webkit", width: 390, height: 844, webkit: true },
]) {
  const b = await (variant.webkit ? webkit : chromium).launch({
    executablePath: variant.webkit
      ? process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE
      : process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  });
  try {
    const context = await b.newContext({
      locale: "ro-RO",
      viewport: { width: variant.width, height: variant.height },
      isMobile: variant.width < 768,
      hasTouch: variant.width < 768,
    });
    const p = await context.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript((low) => {
      localStorage.setItem(
        "cutiuta:cookie-consent:v1",
        JSON.stringify({
          necessary: true,
          experience: false,
          marketing: false,
          savedAt: new Date().toISOString(),
        }),
      );
      sessionStorage.setItem("cutiuta:language-visited", "1");
      if (low) {
        Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 2 });
        Object.defineProperty(navigator, "deviceMemory", { get: () => 2 });
      }
    }, variant.low);
    await p.goto(origin + "/", { waitUntil: "domcontentloaded" });
    await p.locator(".store-cart-bubble").waitFor();
    await p.locator(".chat-bubble").waitFor();
    const stack = async () => {
      await p.waitForTimeout(500);
      const r = await p
        .locator(".store-cart-bubble,.chat-bubble,.floating-contact-surface--whatsapp")
        .evaluateAll((nodes) =>
          nodes.map((n) => {
            const r = n.getBoundingClientRect();
            return {
              class: n.className,
              x: r.x,
              y: r.y,
              width: r.width,
              height: r.height,
              opacity: getComputedStyle(n).opacity,
            };
          }),
        );
      assert.equal(r.length, 3);
      r.sort((a, b) => a.y - b.y);
      assert.match(r[0].class, /store-cart-bubble/);
      assert.match(r[1].class, /chat-bubble/);
      assert.match(r[2].class, /whatsapp/);
      for (const item of r) {
        assert.ok(Math.abs(item.x - r[0].x) < 1);
        assert.ok(Math.abs(item.width - r[0].width) < 1);
        assert.ok(Math.abs(item.height - item.width) < 1);
        assert.equal(item.opacity, "1");
        assert.ok(item.y >= 0 && item.y + item.height <= variant.height);
      }
      for (let i = 1; i < r.length; i++) assert.ok(r[i].y - r[i - 1].y - r[i - 1].height >= 10);
      return r;
    };
    const positions = await stack();
    assert.equal(await p.locator(".floating-contacts a[href^='tel:']").count(), 0);
    const button = p.locator(".hero-photo-actions button");
    await button.click();
    await p.locator(".store-cart-count").getByText("1", { exact: true }).waitFor();
    assert.equal(
      await p.locator(".magic-cart-toast,.cart-recovery,.floating-cart-button").count(),
      0,
    );
    await p.locator(".store-cart-bubble").click();
    await p.getByRole("dialog").waitFor();
    await p.keyboard.press("Escape");
    await p.getByRole("dialog").waitFor({ state: "hidden" });
    await p.locator(".chat-bubble").click();
    await p.locator(".chat-panel").waitFor();
    await p.keyboard.press("Escape");
    await p.locator(".chat-panel").waitFor({ state: "hidden" });
    await p.goto(origin + "/en", { waitUntil: "domcontentloaded" });
    await p.getByRole("heading", { name: /Wooden music boxes/ }).waitFor();
    assert.match(await p.title(), /wooden music boxes/i);
    assert.equal((await p.locator("a[href='/en/music-boxes']").count()) > 0, true);
    await p.locator(".chat-bubble").waitFor();
    await stack();
    await p.screenshot({ path: `${output}/${variant.name}-en.png` });
    await p.goto(origin + "/en/music-box/pisicuta-si-luna", { waitUntil: "domcontentloaded" });
    await p.locator(".chat-bubble").waitFor();
    await p.locator("footer").scrollIntoViewIfNeeded();
    await p.waitForTimeout(500);
    await stack();
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.deepEqual(errors, []);
    results.push({ name: variant.name, positions, errors });
    console.log("PASS", variant.name);
  } finally {
    await b.close();
  }
}
await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
