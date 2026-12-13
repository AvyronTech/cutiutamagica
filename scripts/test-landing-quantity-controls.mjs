import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";

const origin = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8107";
const output =
  process.env.STOREFRONT_CONTROLS_OUTPUT || ".local-artifacts/landing-compact-controls";
await mkdir(output, { recursive: true });
const results = [];
const cases = process.env.CONTROL_CASES?.split(",");
for (const [name, width, engine, language] of [
  ["desktop", 1440, chromium, "ro"],
  ["small-phone", 320, chromium, "ro"],
  ["english", 320, chromium, "en"],
  ["english-narrow", 361, chromium, "en"],
  ["webkit", 390, webkit, "ro"],
].filter(([name]) => !cases || cases.includes(name))) {
  const browser = await engine.launch({
    executablePath:
      engine === webkit
        ? process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE
        : process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  });
  try {
    const p = await browser.newPage({
      viewport: { width, height: 900 },
      locale: language === "en" ? "en-GB" : "ro-RO",
      isMobile: width < 768,
      hasTouch: width < 768,
      reducedMotion: "no-preference",
    });
    p.setDefaultTimeout(20000);
    const errors = [];
    p.on("pageerror", (error) => errors.push(error.message));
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
    await p.goto(origin + (language === "en" ? "/en" : "/"));
    await p.locator(".page-story-loader").waitFor({ state: "hidden" });
    await p.evaluate(() => document.fonts.ready);
    for (const id of ["povesti", "emotii", "dedicate"]) {
      const region = p.locator(`#${id} .collection-spotlight`);
      await region.scrollIntoViewIfNeeded();
      const selectedSlide = region.locator(".spotlight-slide[data-selected]");
      const selectedLink = () =>
        selectedSlide.locator(".spotlight-card__media").getAttribute("href");
      // Establish that the untouched multi-product carousel really can autoplay.
      if (name === "desktop" && id === "povesti") {
        const initial = await selectedLink();
        await p.mouse.move(0, 0);
        await p.waitForFunction(
          ({ id, initial }) =>
            document
              .querySelector(`#${id} .spotlight-slide[data-selected] .spotlight-card__media`)
              ?.getAttribute("href") !== initial,
          { id, initial },
          { timeout: 9000 },
        );
      }
      const card = selectedSlide.locator(".spotlight-card");
      await card.locator(".spotlight-quantity").waitFor();
      const plus = card.getByRole("button", {
        name: language === "en" ? "Increase quantity" : "Crește cantitatea",
        exact: true,
      });
      const minus = card.getByRole("button", {
        name: language === "en" ? "Decrease quantity" : "Scade cantitatea",
        exact: true,
      });
      const price = card.locator(".product-price__current");
      const initialPrice = await price.textContent();
      for (let i = 0; i < 4; i++) await plus.click();
      assert.equal(
        (await card.locator(".spotlight-quantity__count").textContent()).trim(),
        language === "en" ? "5 pcs" : "5 buc.",
      );
      assert.notEqual(await price.textContent(), initialPrice);
      assert.equal(await card.locator(".product-price__quantity").count(), 0);
      const layout = await card.evaluate((node) => {
        const rect = (selector) => node.querySelector(selector).getBoundingClientRect();
        const price = rect(".product-price__current"),
          reference = rect(".product-price del"),
          count = rect(".spotlight-quantity__count");
        const buttons = node.querySelectorAll(".spotlight-quantity > button");
        const melody = rect(".spotlight-card__meta > span:first-child"),
          meta = rect(".spotlight-card__meta");
        const row = node.querySelector(".spotlight-quantity");
        return {
          sameRow: Math.abs(price.y + price.height / 2 - count.y - count.height / 2) < 6,
          ordered:
            buttons[0].getBoundingClientRect().right <= reference.x &&
            reference.right <= buttons[1].getBoundingClientRect().x &&
            buttons[0].getBoundingClientRect().right <= price.x &&
            price.right <= count.x &&
            count.right <= buttons[1].getBoundingClientRect().x,
          referenceVisible:
            reference.width > 0 && reference.y <= price.bottom && reference.bottom >= price.y - 20,
          melodyCentered: Math.abs(melody.x + melody.width / 2 - meta.x - meta.width / 2) < 2,
          fits: row.scrollWidth <= row.clientWidth + 1,
          compactLink:
            rect(".spotlight-card__link").width < rect(".spotlight-card__add").width * 0.85,
        };
      });
      assert.ok(Object.values(layout).every(Boolean), JSON.stringify({ name, id, layout }));
      // Neither focus nor pointer hover may be responsible for the persistent pause.
      const editedLink = await selectedLink();
      await p.evaluate(() => document.activeElement?.blur());
      await p.mouse.move(0, 0);
      await p.waitForTimeout(5400);
      assert.equal(
        await selectedLink(),
        editedLink,
        "quantity editing must persistently stop autoplay",
      );
      await minus.click();
      await minus.click();
      await card.locator(".spotlight-card__add").click();
      await p.waitForFunction(() =>
        JSON.parse(localStorage.getItem("cm_cart") || "[]").some((line) => line.qty === 3),
      );
      if (id === "povesti") {
        await p.screenshot({ path: `${output}/${name}-card.png` });
        // Manual navigation must still work after quantity editing has stopped autoplay.
        const next = region.getByRole("button", {
          name: language === "en" ? "Next box" : "Cutiuța următoare",
          exact: true,
        });
        await next.click();
        await p.waitForFunction(
          ({ id, editedLink }) =>
            document
              .querySelector(`#${id} .spotlight-slide[data-selected] .spotlight-card__media`)
              ?.getAttribute("href") !== editedLink,
          { id, editedLink },
        );
      }
      results.push({ name, id, layout, quantityAdded: 3, autoplayStopped: true });
    }
    assert.deepEqual(errors, []);
    console.log("PASS", name);
  } finally {
    await browser.close();
  }
}
await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
