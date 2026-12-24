import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";

const origin = process.env.QA_ORIGIN || "http://127.0.0.1:8183";
const output = process.env.QA_OUTPUT || ".local-artifacts/landing-viewport-chapter";
assert.match(origin, /^http:\/\/(127\.0\.0\.1|localhost):/, "Use an isolated local preview.");
await mkdir(output, { recursive: true });
const results = [];

for (const [width, engine] of [
  [320, chromium],
  [390, webkit],
  [1440, chromium],
]) {
  const browser = await engine.launch({
    executablePath:
      engine === webkit
        ? process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE
        : process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  });
  try {
    for (const language of ["ro", "en"]) {
      const heights = width < 640 ? [700, 844, 700] : [900, 1000, 900];
      const page = await browser.newPage({
        viewport: { width, height: heights[0] },
        locale: "ro-RO",
        isMobile: width < 640,
        hasTouch: width < 640,
        reducedMotion: "no-preference",
      });
      await page.addInitScript(() => {
        sessionStorage.setItem("cutiuta:language-visited", "1");
        sessionStorage.setItem("cutiuta:cinematic-intro:v3", "1");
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
      const response = await page.goto(origin + (language === "ro" ? "/" : "/en"));
      assert.equal(response.status(), 200);
      await page.waitForFunction(() => !!document.body.dataset.storeWidgetMode);
      await page.locator("#dedicate").scrollIntoViewIfNeeded();
      const measurements = [];
      for (const height of heights) {
        await page.setViewportSize({ width, height });
        await page.locator("#dedicate").scrollIntoViewIfNeeded();
        await page.waitForFunction(() => {
          const box = document.querySelector(".hero-world-sticky").getBoundingClientRect();
          return box.height >= innerHeight - 1 && box.bottom >= innerHeight - 1;
        });
        const measurement = await page.evaluate(() => {
          const backdrop = document.querySelector(".hero-world-sticky");
          const box = backdrop.getBoundingClientRect();
          const cssHeight = [...document.styleSheets]
            .filter((sheet) => !sheet.disabled)
            .flatMap((sheet) => [...sheet.cssRules])
            .filter((rule) => rule.selectorText === ".hero-world-sticky")
            .map((rule) => rule.style.getPropertyValue("height"));
          return {
            viewport: innerHeight,
            visual: visualViewport?.height,
            backdrop: box.height,
            bottom: box.bottom,
            cssHeight,
          };
        });
        assert.ok(measurement.cssHeight.includes("100dvh"), JSON.stringify(measurement));
        assert.ok(
          Math.abs(measurement.backdrop - measurement.viewport) <= 1,
          JSON.stringify(measurement),
        );
        measurements.push(measurement);
      }
      await page.screenshot({ path: `${output}/${width}-${language}-backdrop.png` });

      const section = page.locator("#in-curand");
      await section.scrollIntoViewIfNeeded();
      await page.waitForFunction(() => {
        const heading = document.querySelector("#in-curand .scene-heading");
        const viewport = document.querySelector(".upcoming-viewport");
        return (
          getComputedStyle(heading).opacity === "1" && getComputedStyle(viewport).opacity === "1"
        );
      });
      await page.evaluate(() => document.fonts.ready);
      const cards = section.locator(".upcoming-card");
      assert.equal(await cards.count(), 3);
      const alignments = await section.evaluate((node) => {
        const heading = node.querySelector(".scene-heading");
        const styles = (element) => ({
          align: getComputedStyle(element).textAlign,
          justify: getComputedStyle(element).justifyContent,
        });
        return {
          heading: [...heading.querySelectorAll("h2,p")].map(styles),
          cards: [...node.querySelectorAll(".upcoming-card")].map((card) => {
            const copy = card.querySelector(".upcoming-copy");
            return {
              title: copy.querySelector("h3").textContent,
              texts: [...copy.querySelectorAll("h3,p")].map(styles),
              contained:
                copy.scrollWidth <= copy.clientWidth + 1 &&
                copy.scrollHeight <= copy.clientHeight + 1,
            };
          }),
        };
      });
      assert.deepEqual(
        alignments.cards.map(({ title }) => title),
        language === "ro"
          ? ["Stăpânul Inelelor", "Noapte înstelată", "Balerina"]
          : ["The Lord of the Rings", "Starry Night", "The Ballerina"],
      );
      assert.ok(alignments.heading.every(({ align }) => align === "center"));
      assert.equal(alignments.heading[0].justify, "center");
      for (const card of alignments.cards) {
        assert.ok(card.contained, card.title);
        assert.ok(
          card.texts.every(({ align }) => align === "center"),
          JSON.stringify(card),
        );
        assert.equal(card.texts[0].justify, "center");
      }
      if (width < 640) {
        const next = section.locator(".carousel-controls button").last();
        await next.waitFor();
        for (let index = 0; index < 3; index++) {
          if (index > 0) await next.click();
          // The selected card is fully inside its carousel viewport; all remain readable.
          await page.waitForFunction((index) => {
            const viewport = document.querySelector(".upcoming-viewport").getBoundingClientRect();
            const card = document.querySelectorAll(".upcoming-card")[index].getBoundingClientRect();
            return Math.abs(card.left - viewport.left) <= 2 && card.right <= viewport.right + 2;
          }, index);
          await cards
            .nth(index)
            .locator(".upcoming-image img")
            .evaluate((image) => image.decode());
          await cards
            .nth(index)
            .screenshot({ path: `${output}/${width}-${language}-card-${index + 1}.png` });
        }
      } else {
        await cards
          .locator(".upcoming-image img")
          .evaluateAll((images) => Promise.all(images.map((image) => image.decode())));
      }
      await section.screenshot({ path: `${output}/${width}-${language}-chapter.png` });
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        true,
      );
      assert.deepEqual(errors, []);
      results.push({ width, language, engine: engine.name(), measurements, alignments });
      console.log("PASS", width, language, "3 viewport sizes and 3 centered cards");
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
