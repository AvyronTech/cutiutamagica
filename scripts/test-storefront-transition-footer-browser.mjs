import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";

const origin = process.env.QA_ORIGIN || "http://127.0.0.1:8183";
const output = process.env.QA_OUTPUT || ".local-artifacts/storefront-transition-footer";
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
      const path = language === "en" ? "/en" : "/";
      const page = await browser.newPage({
        viewport: { width, height: 900 },
        locale: "ro-RO",
        reducedMotion: "reduce",
        isMobile: width < 640,
        hasTouch: width < 640,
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
      let delayed = 0;
      await page.route("**/assets/styles-product-*.css", async (route) => {
        delayed++;
        await new Promise((resolve) => setTimeout(resolve, 1200));
        await route.continue();
      });
      await page.goto(origin + path);
      await page.waitForFunction(() => !!document.body.dataset.storeWidgetMode);
      await page.locator(".hero-product-link").first().waitFor();
      assert.equal(delayed, 0, "Do not download unused product CSS on landing entry");
      await page.evaluate(() => {
        window.__styleFrames = [];
        window.__watchStyleFrames = true;
        function sample() {
          const product = document.querySelector(".product-world");
          const home = document.querySelector(".magic-landing");
          if (product || home) {
            window.__styleFrames.push({
              route: product ? "product" : "home",
              bodyColor: getComputedStyle(document.body).backgroundColor,
              active: Array.from(document.querySelectorAll("link[data-storefront-route-style]"))
                .filter((link) => link.sheet && !link.sheet.disabled)
                .map((link) => ({ loaded: !!link.sheet, file: link.href.split("/").at(-1) })),
            });
          }
          if (window.__watchStyleFrames) requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      });
      await page.locator(".hero-product-link").first().click();
      await page.locator(".product-world").waitFor();
      await page.waitForFunction(() =>
        [...document.querySelectorAll("link[data-storefront-route-style]")].some(
          (link) => link.href.includes("styles-product-") && link.sheet && !link.sheet.disabled,
        ),
      );
      assert.equal(delayed, 1, "One destination stylesheet request");
      assert.equal(
        await page.locator('link[data-storefront-route-style][href*="styles-product-"]').count(),
        1,
        "One prepared destination stylesheet",
      );
      await page.locator("[data-page-back]:visible").click();
      await page.locator(".magic-landing").waitFor();
      await page.waitForFunction(() =>
        [...document.querySelectorAll("link[data-storefront-route-style]")].some(
          (link) =>
            /styles-home-(?!deferred)/.test(link.href) && link.sheet && !link.sheet.disabled,
        ),
      );
      const frames = await page.evaluate(() => {
        window.__watchStyleFrames = false;
        return window.__styleFrames;
      });
      assert.ok(frames.some((frame) => frame.route === "product"));
      for (const frame of frames) {
        assert.notEqual(frame.bodyColor, "rgba(0, 0, 0, 0)", JSON.stringify(frame));
        const routeStyle =
          frame.route === "product" ? /^styles-product-/ : /^styles-home-(?!deferred)/;
        assert.ok(
          frame.active.some((sheet) => sheet.loaded && routeStyle.test(sheet.file)),
          JSON.stringify(frame),
        );
      }

      const footer = page.locator("footer.magic-footer");
      await footer.scrollIntoViewIfNeeded();
      const orders = footer.locator(".magic-footer-nav > div").nth(1);
      const targets = await orders
        .locator(":scope > a")
        .evaluateAll((nodes) => nodes.map((node) => new URL(node.href).pathname));
      assert.deepEqual(
        targets,
        language === "en"
          ? ["/en/cart", "/en/delivery", "/en/returns", "/en/journal"]
          : ["/cos", "/livrare", "/retur", "/jurnal"],
      );
      const information = footer.locator(".magic-footer-nav > div").nth(2);
      const digitalExperiences = information.getByRole("link", {
        name: "Magic Digital Experiences",
      });
      assert.equal(await digitalExperiences.innerText(), "Magic Digital Experiences");
      assert.equal(
        await digitalExperiences.getAttribute("href"),
        language === "en" ? "/en/gift-finder" : "/asistent-cadouri",
      );
      assert.equal(
        await footer.getByRole("link", { name: "Magic Digital Experiences" }).count(),
        1,
      );
      const cookieSettings = information.locator(
        ":scope > a + button.magic-footer-cookie-settings:last-child",
      );
      assert.equal(await cookieSettings.count(), 1);
      assert.equal(
        await cookieSettings.innerText(),
        language === "en" ? "Cookie settings" : "Setări cookie-uri",
      );
      const prefs = orders.locator(".magic-footer-preferences");
      assert.equal(await footer.locator(".magic-footer-preferences").count(), 1);
      assert.equal(
        await footer.locator(".magic-footer-bottom .magic-footer-preferences").count(),
        0,
      );
      const toggle = prefs.locator("button.magic-footer-currency");
      const initialCurrency = await toggle.locator('[data-active="true"]').innerText();
      await toggle.click();
      await toggle
        .locator('[data-active="true"]')
        .filter({ hasText: initialCurrency === "RON" ? "EUR" : "RON" })
        .waitFor();
      await toggle.click();
      await toggle.locator('[data-active="true"]').filter({ hasText: initialCurrency }).waitFor();
      const languageLink = prefs.locator(".magic-footer-language");
      assert.equal(await languageLink.getAttribute("href"), language === "en" ? "/" : "/en");
      const badge = footer.locator(".magic-anpc-badge");
      assert.equal(await badge.getAttribute("href"), "https://reclamatiisal.anpc.ro");
      const geometry = await badge.locator("img").evaluate(async (img) => {
        await img.decode();
        await document.fonts.ready;
        const rect = img.getBoundingClientRect();
        const parent = img.parentElement.getBoundingClientRect();
        return {
          width: rect.width,
          height: rect.height,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
          contained:
            rect.top >= parent.top &&
            rect.bottom <= parent.bottom + 1 &&
            rect.left >= parent.left &&
            rect.right <= parent.right + 1,
        };
      });
      assert.equal(geometry.naturalWidth, 468);
      assert.equal(geometry.naturalHeight, 116);
      assert.ok(
        geometry.contained && Math.abs(geometry.width / geometry.height - 468 / 116) < 0.02,
        JSON.stringify(geometry),
      );
      const bounds = await prefs.evaluate((element) => {
        const outer = element.parentElement.getBoundingClientRect();
        return [...element.children].every((child) => {
          const r = child.getBoundingClientRect();
          return r.left >= outer.left - 1 && r.right <= outer.right + 1;
        });
      });
      assert.ok(bounds, "Preferences fit inside the navigation column");
      const height = (await footer.boundingBox()).height;
      await footer.screenshot({ path: `${output}/footer-${width}-${language}.png` });

      const catalog = language === "en" ? "/en/music-boxes" : "/produse";
      const product =
        language === "en"
          ? "/en/music-box/harry-potter-hedwig"
          : "/produs-cutiuta-muzicala-harry-potter-hedwig";
      await footer.locator(`.magic-footer-nav a[href="${catalog}"]`).first().click();
      await page.locator(".catalog-world").waitFor();
      await page.waitForFunction(() =>
        [...document.querySelectorAll("link[data-storefront-route-style]")].some(
          (link) =>
            /^styles-(?!home-|product-)/.test(link.href.split("/").at(-1)) &&
            link.sheet &&
            !link.sheet.disabled,
        ),
      );
      await page.locator(`.catalog-world a[href="${product}"]:visible`).first().click();
      await page.locator(".product-world").waitFor();
      await page.locator("[data-page-back]:visible").click();
      await page.locator(".catalog-world").waitFor();
      assert.equal(delayed, 1, "Reusing product CSS must not download it again");
      const otherCatalog = language === "en" ? "/produse" : "/en/music-boxes";
      await page.locator("footer .magic-footer-language").click();
      await page.waitForURL(origin + otherCatalog);
      assert.equal(
        await page.locator("html").getAttribute("lang"),
        language === "en" ? "ro" : "en",
      );
      results.push({
        width,
        engine: engine.name(),
        language,
        frames: frames.length,
        delayed,
        footerHeight: height,
        badge: geometry,
      });
      console.log("PASS", width, language, frames.length, "frames; footer height", height);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
