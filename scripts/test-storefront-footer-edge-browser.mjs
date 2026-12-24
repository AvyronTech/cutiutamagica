import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";

const origin = process.env.QA_ORIGIN || "http://127.0.0.1:8183";
const output = process.env.QA_OUTPUT || ".local-artifacts/storefront-footer-edge";
assert.match(origin, /^http:\/\/(127\.0\.0\.1|localhost):/, "Use an isolated local preview.");
await mkdir(output, { recursive: true });
const results = [];
const pages = [
  "/",
  "/en",
  "/produs-cutiuta-muzicala-harry-potter-hedwig",
  "/en/music-box/harry-potter-hedwig",
  "/livrare",
  "/en/delivery",
  "/jurnal",
  "/cont",
  "/auth",
];

for (const [width, engine, scale] of [
  [320, chromium, 3],
  [390, webkit, 3],
  [1440, chromium, 1],
]) {
  const browser = await engine.launch({
    executablePath:
      engine === webkit
        ? process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE
        : process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  });
  try {
    for (const path of pages) {
      const page = await browser.newPage({
        viewport: { width, height: 844 },
        deviceScaleFactor: scale,
        locale: "ro-RO",
        isMobile: width < 640,
        hasTouch: width < 640,
        reducedMotion: "reduce",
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
      const response = await page.goto(origin + path);
      assert.equal(response.status(), 200);
      if (path === "/auth") {
        assert.equal(await page.locator(".magic-footer").count(), 0);
        assert.equal(await page.locator("#continut-principal").count(), 0);
        console.log("PASS", width, path, "dedicated layout");
        await page.close();
        continue;
      }
      const footer = page.locator("footer.magic-footer");
      await footer.scrollIntoViewIfNeeded();
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const measure = () =>
        page.evaluate(() => {
          const html = document.documentElement;
          const body = document.body;
          const main = document.querySelector("#continut-principal");
          const footer = document.querySelector(".magic-footer");
          const probe = document.createElement("span");
          probe.style.cssText =
            "position:absolute;visibility:hidden;background-color:var(--color-background)";
          main.append(probe);
          const paper = getComputedStyle(probe).backgroundColor;
          probe.remove();
          return {
            htmlColor: getComputedStyle(html).backgroundColor,
            bodyColor: getComputedStyle(body).backgroundColor,
            rootGradient: getComputedStyle(html).backgroundImage,
            bodyGradient: getComputedStyle(body).backgroundImage,
            mainColor: getComputedStyle(main).backgroundColor,
            mainGradient: getComputedStyle(main).backgroundImage,
            paper,
            edge: getComputedStyle(footer.querySelector(".footer-scene__edge")).backgroundImage,
            gap: innerHeight - footer.getBoundingClientRect().bottom,
            docBottom: html.getBoundingClientRect().bottom,
            overscroll: [
              getComputedStyle(html).overscrollBehaviorY,
              getComputedStyle(body).overscrollBehaviorY,
            ],
          };
        });
      const normal = await measure();
      assert.equal(normal.htmlColor, "rgb(25, 22, 19)");
      assert.equal(normal.bodyColor, normal.htmlColor);
      assert.match(normal.rootGradient, /rgb\(25, 22, 19\)/);
      assert.match(normal.bodyGradient, /rgb\(25, 22, 19\)/);
      assert.equal(normal.mainColor, normal.paper);
      assert.match(normal.mainGradient, /radial-gradient/);
      assert.match(normal.edge, /rgb\(25, 22, 19\)/);
      assert.ok(Math.abs(normal.gap) <= 1, JSON.stringify(normal));
      assert.ok(
        normal.overscroll.every((value) => !["none", "contain"].includes(value)),
        "Native elastic scrolling stays enabled",
      );
      if (path === "/" || path === "/en" || path === "/livrare") {
        const name = `${width}-${path === "/" ? "ro" : path.slice(1)}`;
        await page.screenshot({ path: `${output}/${name}-bottom.png` });
        // Expose the document canvas below the real footer, independently of native iOS toolbar behavior.
        await page.evaluate(() => {
          document.body.style.paddingBottom = "36px";
          window.scrollTo(0, document.documentElement.scrollHeight);
        });
        const exposed = await measure();
        assert.ok(exposed.gap >= 35 && exposed.gap <= 37, JSON.stringify(exposed));
        assert.equal(exposed.bodyColor, normal.bodyColor);
        await page.screenshot({ path: `${output}/${name}-canvas.png` });
        await page.evaluate(() => document.body.style.removeProperty("padding-bottom"));
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        assert.ok(Math.abs((await measure()).gap) <= 1, "No extra padding in the real page");
      }
      if (path === "/livrare") {
        await page.emulateMedia({ media: "print" });
        assert.notEqual(
          (await measure()).htmlColor,
          normal.htmlColor,
          "Do not paint the screen canvas onto print media",
        );
      }
      results.push({ width, path, engine: engine.name(), ...normal });
      console.log(
        "PASS",
        width,
        path,
        "dark canvas, preserved paper surface",
        normal.gap.toFixed(2),
      );
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
