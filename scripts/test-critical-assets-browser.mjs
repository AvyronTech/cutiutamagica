import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
const base = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8088",
  out = process.env.STOREFRONT_CONTROLS_OUTPUT || ".local-artifacts/critical-assets";
const rows = [];
await mkdir(out, { recursive: true });
for (const [width, engine] of [
  [320, chromium],
  [640, chromium],
  [641, chromium],
  [1440, chromium],
  [390, webkit],
]) {
  const b = await engine.launch({
    executablePath:
      engine === webkit
        ? process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE
        : process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  });
  for (const path of ["/", "/en"]) {
    const p = await b.newPage({
      viewport: { width, height: 900 },
      locale: path === "/en" ? "en-GB" : "ro-RO",
      reducedMotion: "reduce",
    });
    const requests = [];
    p.on("request", (r) => requests.push(r.url()));
    await p.addInitScript(() => {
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
    await p.goto(base + path);
    await p.waitForFunction(() => !!document.body.dataset.storeWidgetMode);
    await p.locator(".landing-world-image--hero img").evaluate((img) => img.decode());
    await p.evaluate(() => document.fonts.ready);
    const info = await p.evaluate(() => ({
      image: document.querySelector(".landing-world-image--hero img").currentSrc,
      preloads: [...document.querySelectorAll("head link[rel=preload][as=image]")]
        .filter((l) => matchMedia(l.media).matches)
        .map((l) => l.href),
      roFonts: [...document.querySelectorAll("head link[rel=preload][as=font]")]
        .filter((l) => l.href.includes("cormorant-garamond-ro-400-normal"))
        .map((l) => l.href),
    }));
    assert.equal(info.preloads.length, 1);
    assert.equal(info.image, info.preloads[0]);
    assert.equal(requests.filter((u) => u === info.image).length, 1);
    assert.equal(info.roFonts.length, path === "/en" ? 0 : 1);
    assert.ok(info.roFonts.every((u) => !u.startsWith("data:")));
    assert.equal(requests.filter((u) => u.includes("footer-story-v3")).length, 0);
    rows.push({
      width,
      engine: engine.name(),
      path,
      ...info,
      heroRequests: 1,
      initialFooterRequests: 0,
    });
    await p.close();
  }
  await b.close();
}
await writeFile(out + "/critical-assets.json", JSON.stringify(rows, null, 2));
console.log("PASS", rows.length, "critical asset scenarios");
