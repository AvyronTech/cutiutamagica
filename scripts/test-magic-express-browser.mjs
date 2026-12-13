import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";
import { bucharestDay, magicExpressDeliveryDay } from "../src/lib/magic-express.ts";
import { productPublicSlug } from "../src/lib/product-url.ts";
const origin = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8088";
const output = process.env.EXPRESS_QA_OUTPUT || ".local-artifacts/magic-express/browser";
const selected = process.env.EXPRESS_QA_CASES?.split(",");
const catalog = (await (await fetch(origin + "/api/v1/catalog/products")).json()).data;
await mkdir(output, { recursive: true });
const rows = [];
for (const [name, width, engine, en, id, zone] of [
  ["small-ro", 320, chromium, false, "kitten", "America/Los_Angeles"],
  ["phone-ro", 390, chromium, false, "sunshine", "Europe/Bucharest"],
  ["small-en", 320, chromium, true, "hp-keeper", "Asia/Tokyo"],
  ["tablet", 768, chromium, false, "halloween", "Europe/Bucharest"],
  ["desktop-ro", 1440, chromium, false, "got-winter", "Europe/Bucharest"],
  ["desktop-en", 1440, chromium, true, "kitten", "Europe/Bucharest"],
  ["webkit-ro", 390, webkit, false, "sunshine", "Europe/Bucharest"],
  ["webkit-en", 390, webkit, true, "hp-keeper", "America/Los_Angeles"],
].filter(([name]) => !selected || selected.includes(name))) {
  const b = await engine.launch({
    executablePath:
      engine === webkit
        ? process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE
        : process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  });
  try {
    const p = await b.newPage({
      viewport: { width, height: 900 },
      locale: en ? "en-GB" : "ro-RO",
      timezoneId: zone,
      reducedMotion: "reduce",
      isMobile: width < 768,
      hasTouch: width < 1024,
    });
    p.setDefaultTimeout(20000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error" && /hydration|Minified React/i.test(m.text())) errors.push(m.text());
    });
    await p.clock.install({ time: new Date() });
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
    const before = magicExpressDeliveryDay(bucharestDay());
    const response = await p.goto(
      origin + (en ? "/en/music-box/" : "/produs-cutiuta-muzicala-") + productPublicSlug(id),
    );
    assert.equal(response.status(), 200);
    const html = await response.text();
    const ssrDate = html.match(/<time\b[^>]*datetime="([^"]+)"/i)?.[1];
    assert.ok(
      [before, magicExpressDeliveryDay(bucharestDay())].includes(ssrDate),
      "Date is present in SSR",
    );
    await p.locator(".page-story-loader").waitFor({ state: "hidden" });
    await p.evaluate(() => document.fonts.ready);
    await p.clock.setSystemTime(new Date("2026-12-13T22:30:00Z"));
    await p.evaluate(() => window.dispatchEvent(new Event("focus")));
    await p.clock.runFor(50);
    const card = p.locator(".product-delivery-promise");
    await card.scrollIntoViewIfNeeded();
    await p.waitForFunction(
      () =>
        document.querySelector(".magic-express-estimate time")?.getAttribute("datetime") ===
        "2026-12-16",
    );
    assert.equal(await card.locator("strong").first().innerText(), "Magic Express");
    assert.match(
      await card.locator("time").innerText(),
      en ? /Wednesday, 16 December/ : /miercuri, 16 decembrie/,
    );
    const text = await card.innerText();
    assert.ok(text.includes(en ? "from 09:00" : "începând cu ora 09:00"));
    assert.ok(text.includes(en ? "cost at checkout." : "cost în checkout."));
    assert.ok(!/Livrare în România|Delivery in Romania|cost și termen|cost and term/.test(text));
    assert.equal(await card.locator("a").getAttribute("href"), "/cont");
    const size = await card.boundingBox();
    assert.ok(size.height < 220);
    assert.equal(await card.evaluate((e) => e.scrollWidth > e.clientWidth + 1), false);
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
      false,
    );
    await card.screenshot({ path: `${output}/${name}.png` });
    let midnight = false,
      holidays = false,
      yearBoundary = false,
      unavailable = false;
    if (name === "small-ro") {
      await p.clock.setSystemTime(new Date("2026-12-14T21:59:59.500Z"));
      await p.evaluate(() => window.dispatchEvent(new Event("focus")));
      await p.clock.runFor(700);
      assert.equal(await card.locator("time").getAttribute("datetime"), "2026-12-17");
      midnight = true;
      await p.clock.setSystemTime(new Date("2026-12-24T10:00:00Z"));
      await p.evaluate(() => window.dispatchEvent(new Event("pageshow")));
      await p.clock.runFor(50);
      assert.equal(await card.locator("time").getAttribute("datetime"), "2026-12-29");
      holidays = true;
      await p.clock.setSystemTime(new Date("2026-12-31T10:00:00Z"));
      await p.evaluate(() => window.dispatchEvent(new Event("focus")));
      await p.clock.runFor(50);
      assert.equal(await card.locator("time").getAttribute("datetime"), "2027-01-05");
      yearBoundary = true;
      const held = catalog.find((c) => c.availability !== "available");
      if (held) {
        await p.goto(origin + "/produs-cutiuta-muzicala-" + productPublicSlug(held.slug));
        await p.locator(".page-story-loader").waitFor({ state: "hidden" });
        assert.equal(await p.locator(".product-delivery-promise").count(), 0);
        unavailable = true;
      }
    }
    assert.deepEqual(errors, []);
    rows.push({
      name,
      width,
      en,
      id,
      zone,
      ssrDate,
      hydratedDate: "2026-12-16",
      height: size.height,
      midnight,
      holidays,
      yearBoundary,
      unavailable,
      errors,
    });
    console.log("PASS", name);
  } finally {
    await b.close();
  }
}
await writeFile(output + "/results.json", JSON.stringify(rows, null, 2));
