import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium, webkit } from "playwright";

const origin = process.env.QA_ORIGIN || "http://127.0.0.1:9483";
const output = process.env.QA_OUTPUT || ".local-artifacts/carousel-audio-qa";
assert.match(origin, /^http:\/\/(127\.0\.0\.1|localhost):/, "Use an isolated local preview.");
await mkdir(output, { recursive: true });

for (const [engine, width, english, executablePath] of [
  [chromium, 1440, false, process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE],
  [webkit, 390, true, process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE],
]) {
  if (process.env.QA_ENGINE && process.env.QA_ENGINE !== engine.name()) continue;
  const browser = await engine.launch({ executablePath });
  try {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      locale: english ? "en-GB" : "ro-RO",
      isMobile: width < 600,
      hasTouch: width < 600,
      reducedMotion: "no-preference",
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      return url.origin === origin ? route.continue() : route.abort();
    });
    await page.route("**/qa-placeholder-audio", (route) => route.abort());
    await page.route("**/api/v1/catalog/products/*/experience", (route) => {
      const slug = new URL(route.request().url()).pathname.split("/").at(-2);
      return route.fulfill({
        json: {
          data: {
            product: { id: slug, slug, name: slug },
            gallery: [],
            audio: {
              media_id: slug,
              display_name: "QA playback",
              url: "/qa-placeholder-audio",
              duration_seconds: 15,
              mime_type: "audio/mp4",
            },
            spin360: null,
            animation: null,
          },
        },
      });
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
      const playing = new WeakSet();
      Object.defineProperty(HTMLMediaElement.prototype, "paused", {
        get() {
          return !playing.has(this);
        },
      });
      HTMLMediaElement.prototype.play = function () {
        playing.add(this);
        this.dispatchEvent(new Event("playing"));
        return Promise.resolve();
      };
      HTMLMediaElement.prototype.pause = function () {
        if (playing.delete(this)) this.dispatchEvent(new Event("pause"));
      };
      for (const event of ["ended", "error"]) {
        document.addEventListener(`qa-media-${event}`, ({ target }) => {
          playing.delete(target);
          target.dispatchEvent(new Event(event));
        });
      }
    });
    const home = await page.goto(origin + (english ? "/en" : "/"));
    assert.equal(home.status(), 200);
    await page.waitForFunction(() => !!document.body.dataset.storeWidgetMode);
    for (const [id, stop] of [
      ["povesti", "pause"],
      ["emotii", "ended"],
      ["dedicate", "error"],
    ]) {
      const scene = page.locator(`#${id}`);
      const viewport = scene.locator(".spotlight-viewport");
      assert.equal(
        await scene.locator(".collection-spotlight").getAttribute("aria-roledescription"),
        english ? "carousel" : "carusel",
      );
      const centerVertically = (node) => {
        const { top, height } = node.getBoundingClientRect();
        // Keep the Embla viewport's horizontal scroll position under Embla's control.
        window.scrollBy({ top: top + height / 2 - innerHeight / 2, behavior: "instant" });
      };
      await viewport.evaluate(centerVertically);
      const selected = scene.locator(".spotlight-slide[data-selected] [data-product-slug]");
      const currentProduct = () => selected.getAttribute("data-product-slug");
      const waitForAdvance = (product) =>
        page.waitForFunction(
          ({ id, product }) => {
            const selected = document.querySelector(
              `#${id} .spotlight-slide[data-selected] [data-product-slug]`,
            );
            return selected && selected.getAttribute("data-product-slug") !== product;
          },
          { id, product },
          { timeout: 8500 },
        );
      assert.ok((await scene.locator(".spotlight-slide").count()) > 1, id);

      const slide = scene.locator(".spotlight-slide[data-selected]");
      const play = slide.locator("button.spotlight-card__play");
      await play.evaluate(centerVertically);
      await play.evaluate((button) => button.click());
      await scene.locator('.spotlight-slide[data-selected] button[aria-pressed="true"]').waitFor();
      const duringPlayback = await currentProduct();
      await page.waitForTimeout(5200);
      assert.equal(await currentProduct(), duringPlayback, `${id} moved during playback`);
      assert.equal(await play.getAttribute("aria-pressed"), "true", `${id} playback stopped`);
      if (id === "emotii") {
        await page.screenshot({ path: `${output}/landing-${engine.name()}-playing.png` });
      }

      if (stop === "pause") await play.evaluate((button) => button.click());
      else {
        await slide.locator("audio").evaluate((audio, event) => {
          audio.dispatchEvent(new Event(`qa-media-${event}`, { bubbles: true }));
        }, stop);
      }
      await scene
        .locator(
          '.spotlight-slide[data-selected] button[aria-pressed="false"].spotlight-card__play',
        )
        .waitFor({ timeout: 3500 });
      await viewport.evaluate(centerVertically);
      await waitForAdvance(duringPlayback).catch(async (error) => {
        const state = await viewport.evaluate((el) => ({
          top: el.getBoundingClientRect().top,
          height: el.getBoundingClientRect().height,
          viewport: innerHeight,
          focusInside: el.contains(document.activeElement),
          hover: el.matches(":hover"),
          visible: !document.hidden,
        }));
        throw new Error(
          `${engine.name()} ${id} did not resume after ${stop}: ${JSON.stringify(state)}`,
          { cause: error },
        );
      });

      const beforeManualMove = await currentProduct();
      await scene
        .locator(".carousel-controls button")
        .last()
        .evaluate((button) => button.click());
      await waitForAdvance(beforeManualMove);
      console.log(engine.name(), id, "pauses for playback, resumes after", stop);
    }

    for (const slug of ["pisicuta-si-luna", "falling-in-love"]) {
      const path = english ? `/en/music-box/${slug}` : `/produs-cutiuta-muzicala-${slug}`;
      const expectedCopy = english
        ? "Choose the option that suits you"
        : "Alege varianta potrivită pentru tine";
      const serverResponse = await fetch(origin + path);
      assert.equal(serverResponse.status, 200);
      const html = await serverResponse.text();
      assert.ok(html.includes(expectedCopy), path);
      assert.doesNotMatch(html, /Aceeași melodie, alt model|Same melody, different design/);
      assert.doesNotMatch(
        html,
        /Înainte să plasezi comanda, vezi cât costă|Before you place your order, you can see the delivery cost/,
      );

      await page.goto(origin + path);
      const delivery = page.locator(".product-delivery-promise");
      await delivery.getByText(expectedCopy, { exact: true }).waitFor();
      assert.equal(
        await page
          .getByRole("link", { name: /Aceeași melodie, alt model|Same melody, different design/ })
          .count(),
        0,
      );
      if (slug === "pisicuta-si-luna") {
        await delivery.screenshot({ path: `${output}/delivery-${engine.name()}.png` });
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
