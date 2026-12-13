import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";

const origin = process.env.LANDING_PREVIEW || "http://127.0.0.1:8106";
const output = process.env.LANDING_SCREENSHOTS || ".local-artifacts/landing-layout";
await mkdir(output, { recursive: true });
const results = [];
const variants = [
  { name: "phone-small", width: 360, height: 800 },
  { name: "phone", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop-small", width: 1024, height: 900 },
  { name: "desktop", width: 1440, height: 1000 },
  { name: "desktop-wide", width: 1920, height: 1080 },
  { name: "phone-reduced-motion", width: 390, height: 844, reduced: true },
  { name: "webkit-phone", width: 390, height: 844, webkit: true },
];
const selected = process.env.LANDING_CASES?.split(",");
for (const variant of variants.filter((item) => !selected || selected.includes(item.name))) {
  console.log(`Checking ${variant.name}`);
  const engine = variant.webkit ? webkit : chromium;
  const browser = await engine.launch(
    variant.webkit
      ? { executablePath: process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE }
      : { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE },
  );
  try {
    const page = await browser.newPage({
      viewport: { width: variant.width, height: variant.height },
      locale: "ro-RO",
      reducedMotion: variant.reduced ? "reduce" : "no-preference",
      isMobile: variant.width < 768,
      hasTouch: variant.width < 1024,
    });
    await page.addInitScript(() => {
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
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(origin, { waitUntil: "domcontentloaded", timeout: 90000 });
    await page.locator(".collection-spotlight").first().waitFor({ timeout: 60000 });
    const essential = page.getByRole("button", { name: /Doar necesare|Essential only/ });
    if (await essential.isVisible()) await essential.click();
    assert.deepEqual(await page.locator(".magic-rail-progress .rail-number").allTextContents(), [
      "01",
      "02",
      "03",
      "04",
    ]);
    const details = [];
    for (const id of ["inceput", "povesti", "emotii", "dedicate", "personalizeaza", "in-curand"]) {
      const section = page.locator(`#${id}`);
      if (!(await section.count())) continue; // Upcoming products depend on the real local catalog.
      await section.evaluate((node) =>
        node.scrollIntoView({ block: "center", behavior: "instant" }),
      );
      if (id === "inceput") await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(650);
      const geometry = await section.evaluate((node) => {
        const box = (el) => {
          const r = el.getBoundingClientRect();
          return { center: r.x + r.width / 2, width: r.width };
        };
        const card = node.querySelector(
          ".collection-spotlight, .hero-object, .personalization-compact-card, .upcoming-viewport",
        );
        const heading = node.querySelector(
          ".scene-heading, .hero-copy, .personalization-compact-copy",
        );
        return { id: node.id, card: box(card), heading: box(heading), viewport: innerWidth };
      });
      const mobileShift = variant.width < 768 && id !== "inceput";
      assert.ok(
        (mobileShift && id === "personalizeaza") ||
          Math.abs(geometry.heading.center - variant.width / 2) <= 2,
        `${variant.name}: ${id} heading off center`,
      );
      const side = variant.width >= 1024 && ["emotii", "dedicate"].includes(id);
      if (mobileShift)
        assert.ok(
          geometry.card.center < variant.width / 2 - 5 &&
            geometry.card.center > variant.width / 2 - 40,
          `${variant.name}: ${id} should reserve the right widget lane`,
        );
      else if (!side)
        assert.ok(
          Math.abs(geometry.card.center - variant.width / 2) <= 2,
          `${variant.name}: ${id} card off center`,
        );
      else
        assert.ok(
          id === "emotii"
            ? geometry.card.center > variant.width * 0.6
            : geometry.card.center < variant.width * 0.4,
          `${variant.name}: ${id} wrong side`,
        );
      details.push(geometry);
      if (["phone", "desktop", "webkit-phone"].includes(variant.name))
        await page.screenshot({ path: `${output}/${variant.name}-${id}.png` });
    }
    for (const selector of [
      ".landing-faq h2",
      ".review-carousel-heading",
      ".gift-calendar-copy",
      ".landing-about-entry",
    ]) {
      const item = page.locator(selector);
      if (!(await item.count())) continue;
      const bounds = await item.first().boundingBox();
      assert.ok(
        bounds && Math.abs(bounds.x + bounds.width / 2 - variant.width / 2) <= 2,
        `${variant.name}: ${selector} off center`,
      );
    }
    await page.locator("footer.magic-footer").scrollIntoViewIfNeeded();
    const logo = await page.locator(".magic-footer-avyron img").boundingBox();
    assert.ok(logo && Math.abs(logo.width - 92.4) < 1, `${variant.name}: logo size`);
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      `${variant.name}: horizontal overflow`,
    );
    assert.deepEqual(errors, [], `${variant.name}: browser errors`);
    if (await page.locator("#in-curand").count())
      assert.match(
        await page.locator("#in-curand > .scene-heading .scene-eyebrow").innerText(),
        /^04\s/,
      );
    results.push({ name: variant.name, details, logoWidth: logo.width, errors });
    console.log(`PASS ${variant.name}`);
  } finally {
    await browser.close();
  }
}
await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
