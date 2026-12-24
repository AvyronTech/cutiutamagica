import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";

const origin = process.env.QA_ORIGIN || "http://127.0.0.1:8183";
const output = process.env.QA_OUTPUT || ".local-artifacts/storefront-back";
assert.match(origin, /^http:\/\/(127\.0\.0\.1|localhost):/, "Use an isolated local preview.");
await mkdir(output, { recursive: true });
const sitemap = await fetch(origin + "/sitemap.txt");
assert.equal(sitemap.status, 200);
const paths = [
  ...new Set([
    ...(await sitemap.text())
      .trim()
      .split(/\s+/)
      .map((url) => new URL(url).pathname),
    "/cont",
    "/en/account",
    "/auth",
    "/cos",
    "/en/cart",
    "/comanda",
  ]),
];
const variants = [
  { name: "desktop", engine: chromium, width: 1440, height: 900 },
  { name: "small", engine: chromium, width: 320, height: 844 },
  { name: "iphone", engine: webkit, width: 390, height: 844 },
];
const photos = new Set([
  "/produs-cutiuta-muzicala-harry-potter-hedwig",
  "/en/music-box/harry-potter-hedwig",
  "/melodii",
  "/cadouri-corporate",
  "/jurnal",
  "/personalizeaza",
  "/cont",
  "/auth",
  "/comanda",
  "/mesaje-si-urari",
]);

const results = [];
const failures = [];
for (const v of variants.filter(
  ({ name }) => !process.env.QA_DEVICE || process.env.QA_DEVICE === name,
)) {
  const browser = await v.engine.launch({
    executablePath:
      v.engine === webkit
        ? process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE
        : process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  });
  try {
    const context = await browser.newContext({
      viewport: { width: v.width, height: v.height },
      locale: "ro-RO",
      isMobile: v.width < 640,
      hasTouch: v.width < 640,
      reducedMotion: "reduce",
    });
    await context.addInitScript(() => {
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
    for (const path of process.env.QA_PATHS?.split(",") ?? paths) {
      const page = await context.newPage();
      page.setDefaultTimeout(30_000);
      const pageErrors = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));
      try {
        const response = await page.goto(origin + path, { waitUntil: "domcontentloaded" });
        assert.equal(response.status(), 200);
        await page.evaluate(() => document.fonts.ready);
        const home = path === "/" || path === "/en";
        const dedicated = path === "/auth" || (path === "/comanda" && v.width < 640);
        const back = page.locator("[data-page-back]:visible");
        if (!home) await back.first().waitFor();
        assert.equal(await back.count(), home ? 0 : 1, "One visible navigation control");
        assert.equal(
          await page.locator(".page-back-dock").count(),
          0,
          "No detached navigation strip",
        );
        if (!home) {
          const layout = await back.evaluate((node) => {
            const rect = node.getBoundingClientRect();
            const region = node.closest(
              ".site-header__inner, .checkout-mobile-header, .customer-login__navigation",
            );
            const parent = region?.getBoundingClientRect();
            const wordmark = region
              ?.querySelector(".site-header__wordmark-face")
              ?.getBoundingClientRect();
            const actions = region?.querySelector(".site-header__actions")?.getBoundingClientRect();
            const brand = region?.querySelector(".site-header__brand")?.getBoundingClientRect();
            return {
              width: rect.width,
              height: rect.height,
              left: rect.left,
              right: rect.right,
              top: rect.top,
              bottom: rect.bottom,
              region: region?.className,
              parent: parent && {
                left: parent.left,
                right: parent.right,
                top: parent.top,
                bottom: parent.bottom,
              },
              brand: brand && { left: brand.left, right: brand.right },
              wordmarkRight: wordmark?.right,
              actionsLeft: actions?.left,
              label: node.getAttribute("aria-label"),
            };
          });
          assert.ok(layout.parent, "Back control belongs to navigation");
          assert.ok(layout.width >= 44 && layout.height >= 44, JSON.stringify(layout));
          assert.ok(
            layout.left >= layout.parent.left && layout.right <= layout.parent.right + 1,
            JSON.stringify(layout),
          );
          assert.ok(
            layout.top >= layout.parent.top && layout.bottom <= layout.parent.bottom + 1,
            JSON.stringify(layout),
          );
          if (!dedicated) {
            const gap = await page
              .locator("#continut-principal")
              .evaluate(
                (main) =>
                  main.getBoundingClientRect().top -
                  document.querySelector(".site-header").getBoundingClientRect().bottom,
              );
            assert.ok(Math.abs(gap) <= 1, `No blank strip between header and content (${gap}px)`);
            assert.ok(layout.region.includes("site-header__inner"), JSON.stringify(layout));
            assert.ok(layout.right <= layout.brand.left + 1, JSON.stringify(layout));
            assert.ok(layout.wordmarkRight <= layout.actionsLeft + 1, JSON.stringify(layout));
          }
          assert.match(layout.label, path.startsWith("/en") ? /^Back/ : /^Înapoi/);
          const shop = page.locator(".magic-header-shop");
          if (await shop.count()) {
            assert.equal(
              await shop.getAttribute("href"),
              path.startsWith("/en") ? "/en/music-boxes" : "/produse",
            );
            if (v.width < 640) {
              assert.ok((await shop.boundingBox()).height >= 44);
              assert.equal(await shop.locator("span").isVisible(), v.width >= 390);
            }
          }
          assert.deepEqual(pageErrors, []);
          results.push({ device: v.name, path, layout });
        } else {
          results.push({ device: v.name, path, homepage: true });
        }
        if (photos.has(path)) {
          await page.screenshot({
            path: `${output}/${v.name}-${path.slice(1).replaceAll("/", "-")}.png`,
          });
        }
        console.log("PASS", v.name, path);
      } catch (error) {
        failures.push({ device: v.name, path, error: error.message });
        console.error("FAIL", v.name, path, error.message);
      } finally {
        await page.close();
      }
    }
    // A direct entry uses the localized fallback; in-app navigation uses history.
    for (const [product, catalog] of [
      ["/produs-cutiuta-muzicala-harry-potter-hedwig", "/produse"],
      ["/en/music-box/harry-potter-hedwig", "/en/music-boxes"],
    ]) {
      const nav = await context.newPage();
      await nav.goto(origin + product);
      const back = nav.locator("[data-page-back]:visible");
      assert.equal(await back.getAttribute("href"), catalog);
      await back.click();
      await nav.waitForURL(origin + catalog);
      await nav.locator(`a[href="${product}"]:visible`).first().click();
      await nav.waitForURL(origin + product);
      await nav.locator("button[data-page-back]:visible").waitFor();
      await nav.locator("button[data-page-back]:visible").click();
      await nav.waitForURL(origin + catalog);
      await nav.close();
      console.log("PASS navigation", v.name, product);
    }
    if (process.env.QA_CUSTOMER_TOKEN) {
      await context.addCookies([
        { name: "cm_reviewer", value: process.env.QA_CUSTOMER_TOKEN, url: origin, httpOnly: true },
      ]);
      for (const path of ["/cont", "/en/account"]) {
        const page = await context.newPage();
        await page.goto(origin + path);
        await page.locator(".customer-dashboard-topline .customer-signout").waitFor();
        assert.equal(await page.locator("[data-page-back]:visible").count(), 1);
        assert.equal(await page.locator(".site-header__back:visible").count(), 1);
        const signoutInset = await page
          .locator(".customer-dashboard-topline .customer-signout")
          .evaluate(
            (node) =>
              node.parentElement.getBoundingClientRect().right - node.getBoundingClientRect().right,
          );
        assert.ok(Math.abs(signoutInset) <= 1, "Sign out remains aligned to the right");
        await page.screenshot({
          path: `${output}/${v.name}-${path.slice(1).replaceAll("/", "-")}-signed-in.png`,
        });
        console.log("PASS signed-in", v.name, path);
        await page.close();
      }
    }
    await context.close();
  } finally {
    await browser.close();
  }
}
await writeFile(
  `${output}/results-${process.env.QA_DEVICE || "all"}.json`,
  JSON.stringify({ results, failures }, null, 2),
);
assert.deepEqual(failures, []);
console.log(`PASS ${results.length} route/device combinations`);
