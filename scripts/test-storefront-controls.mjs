import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";
const origin = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8106";
const output = process.env.STOREFRONT_CONTROLS_OUTPUT || ".local-artifacts/storefront-controls";
await mkdir(output, { recursive: true });
const results = [];
const variants = [
  { name: "desktop", width: 1440, height: 1000 },
  { name: "phone", width: 390, height: 844 },
  { name: "small-phone", width: 320, height: 780 },
  { name: "low-power", width: 390, height: 844, low: true },
  { name: "webkit", width: 390, height: 844, webkit: true },
];
const selected = process.env.CONTROL_CASES?.split(",");
for (const variant of variants.filter((v) => !selected || selected.includes(v.name))) {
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
      reducedMotion: variant.low ? "reduce" : "no-preference",
    });
    const p = await context.newPage();
    p.setDefaultTimeout(20000);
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
    const ready = async (state) => {
      await p.evaluate(() => document.fonts.ready);
      await p.locator(".page-story-loader").waitFor({ state: "hidden" });
      await p.waitForFunction((s) => document.body.dataset.storeWidgets === s, state);
    };
    const toFooter = async () => {
      await p.evaluate(() => document.fonts.ready);
      for (let attempt = 0; attempt < 5; attempt++) {
        await p
          .locator("footer.magic-footer")
          .evaluate((n) => n.scrollIntoView({ block: "start", behavior: "instant" }));
        await p.waitForTimeout(300);
        if (await p.evaluate(() => document.body.dataset.storeFooterVisible === "true")) return;
      }
      throw new Error("Footer observer did not report the displayed footer");
    };
    const settle = () => p.waitForTimeout(240);
    const hidden = async () => {
      await ready("hidden");
      await p.waitForFunction(() => {
        const nodes = [...document.querySelectorAll(".store-widget-trigger")];
        return (
          nodes.length >= (document.body.dataset.storeWidgetMode === "cart" ? 1 : 2) &&
          nodes.every(
            (n) =>
              getComputedStyle(n).opacity === "0" &&
              getComputedStyle(n).visibility === "hidden" &&
              getComputedStyle(n).pointerEvents === "none",
          )
        );
      });
      const styles = await p.locator(".store-widget-trigger").evaluateAll((nodes) =>
        nodes.map((n) => ({
          opacity: getComputedStyle(n).opacity,
          pointer: getComputedStyle(n).pointerEvents,
          visibility: getComputedStyle(n).visibility,
        })),
      );
      assert.ok(styles.length >= 1);
      for (const s of styles) {
        assert.equal(s.opacity, "0");
        assert.equal(s.pointer, "none");
        assert.equal(s.visibility, "hidden");
      }
    };
    const stack = async (expected) => {
      await ready("visible");
      await p.locator(expected === 1 ? ".store-cart-bubble" : ".chat-bubble").waitFor();
      await p.waitForFunction((expected) => {
        const nodes = [
          ...document.querySelectorAll(
            ".store-cart-bubble,.chat-bubble,.floating-contact-surface--whatsapp",
          ),
        ];
        return (
          document.body.dataset.storeWidgets === "visible" &&
          nodes.length === expected &&
          nodes.every(
            (n) =>
              getComputedStyle(n).opacity === "1" && getComputedStyle(n).visibility === "visible",
          )
        );
      }, expected);
      const boxes = await p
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
      assert.equal(boxes.length, expected);
      boxes.sort((a, b) => a.y - b.y);
      assert.match(boxes[0].class, /store-cart-bubble/);
      if (expected > 1) assert.match(boxes[1].class, /chat-bubble/);
      if (expected === 3) assert.match(boxes[2].class, /whatsapp/);
      for (const r of boxes) {
        assert.ok(Math.abs(r.x - boxes[0].x) < 1);
        assert.ok(Math.abs(r.width - boxes[0].width) < 1);
        assert.equal(r.opacity, "1");
        assert.ok(r.y >= 0 && r.y + r.height <= variant.height);
      }
      for (let i = 1; i < boxes.length; i++)
        assert.ok(boxes[i].y - boxes[i - 1].y - boxes[i - 1].height >= 10);
      return boxes;
    };
    const toChapter = async (offset) => {
      await p.locator("#povesti .scene-eyebrow").evaluate((node, extra) => {
        window.scrollTo({
          top: window.scrollY + node.getBoundingClientRect().top - innerHeight / 2 + extra,
          behavior: "instant",
        });
      }, offset);
    };
    await p.goto(origin + "/", { waitUntil: "domcontentloaded" });
    await p.locator(".store-cart-bubble").waitFor({ state: "attached" });
    await hidden(); // Empty hero, without changing its layout.
    await toChapter(-40);
    await hidden();
    await toChapter(40);
    const positions = await stack(3);
    for (const id of ["povesti", "emotii", "dedicate"]) {
      await p
        .locator(`#${id} .collection-spotlight`)
        .evaluate((n) => n.scrollIntoView({ block: "center", behavior: "instant" }));
      await settle();
      const card = await p.locator(`#${id} .collection-spotlight`).boundingBox();
      if (variant.width < 768) {
        assert.ok(card.x + card.width <= positions[0].x + 1, `${id} must clear floating rail`);
      }
    }
    await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await hidden();
    await p.locator(".hero-photo-actions button").click();
    await p.locator(".store-cart-count").getByText("1", { exact: true }).waitFor();
    await stack(3);
    assert.equal(
      await p.locator(".magic-cart-toast,.cart-recovery,.floating-cart-button").count(),
      0,
    );
    await p.locator(".store-cart-bubble").click();
    await p.getByRole("dialog").waitFor();
    await p.keyboard.press("Escape");
    await p.getByRole("dialog").waitFor({ state: "hidden" });
    await toFooter();
    await hidden();
    await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await stack(3); // Cart exception survives scrolling, footer still wins.
    await p.reload({ waitUntil: "domcontentloaded" });
    await hidden(); // Restored cart alone cannot reveal the hero stack.
    await p.goto(origin + "/en", { waitUntil: "domcontentloaded" });
    await hidden();
    await toChapter(40);
    await stack(3);
    for (const path of [
      "/produse",
      "/en/music-boxes?q=&available=true",
      "/en/music-box/pisicuta-si-luna",
      "/personalizeaza",
      "/en/delivery",
      "/retur",
      "/despre-noi",
    ]) {
      await p.goto(origin + path, { waitUntil: "domcontentloaded" });
      const catalog = path.startsWith("/produse") || path.startsWith("/en/music-boxes");
      const productMobile = variant.width < 768 && path.includes("/music-box/");
      if (productMobile) {
        await hidden();
        await p
          .locator(".product-detail-audio")
          .evaluate((n) => n.scrollIntoView({ block: "center", behavior: "instant" }));
      }
      await stack(catalog ? 1 : 2);
      assert.equal(await p.locator(".floating-contact--whatsapp").count(), 0);
      const cards = p.locator(".catalog-grid,.product-detail-gallery");
      if (variant.width < 768 && (await cards.count())) {
        const rect = await cards.first().boundingBox();
        if (productMobile)
          assert.ok(
            Math.abs(rect.x + rect.width / 2 - variant.width / 2) <= 2,
            "product gallery must stay centered",
          );
        else {
          assert.ok(Math.abs(rect.x + rect.width / 2 - variant.width / 2) <= 2);
          const cards = await p.locator(".catalog-product").all();
          for (const card of cards) {
            const box = await card.boundingBox();
            assert.ok(box.width >= 285 && box.width <= 337, path + " proportional mobile cards");
          }
        }
      }
      await toFooter();
      await hidden();
      await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      if (productMobile) await hidden();
      else await stack(catalog ? 1 : 2);
    }
    await p.goto(origin + "/en/delivery", { waitUntil: "domcontentloaded" });
    await stack(2);
    await p.locator(".chat-bubble").click();
    await p.locator(".chat-panel").waitFor();
    await p.waitForFunction(
      () => getComputedStyle(document.querySelector(".chat-panel")).opacity === "1",
    );
    await p.waitForFunction(
      () => getComputedStyle(document.querySelector(".magic-scroll-rail")).visibility === "hidden",
    );
    assert.equal(await p.locator(".chat-panel h2").innerText(), "Welcome to the workshop");
    const panel = await p.locator(".chat-panel").boundingBox();
    assert.ok(panel.width <= 333.5 && panel.height <= 522.5);
    assert.ok(
      panel.x >= 0 &&
        panel.y >= 0 &&
        panel.x + panel.width <= variant.width + 1 &&
        panel.y + panel.height <= variant.height + 1,
    );
    if (variant.low)
      assert.equal(
        await p.locator(".chat-panel").evaluate((n) => getComputedStyle(n).backdropFilter),
        "none",
      );
    await p.screenshot({ path: `${output}/${variant.name}-chat.png` });
    await p.setViewportSize({ width: variant.width, height: 500 });
    await settle();
    const compact = await p.locator(".chat-panel").boundingBox();
    assert.ok(
      compact.y >= 0 && compact.y + compact.height <= 500.5,
      "chat must fit reduced visual viewport",
    );
    await p.setViewportSize({ width: variant.width, height: variant.height });
    await toFooter();
    await hidden();
    assert.equal(
      await p.locator(".chat-panel").isVisible(),
      true,
      "scrolling to footer must preserve an open conversation",
    );
    await p.keyboard.press("Escape");
    await p.locator(".chat-panel").waitFor({ state: "hidden" });
    await p.waitForFunction(
      () => document.getElementById("continut-principal") === document.activeElement,
    );
    await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await stack(2);
    await p.locator(".site-header__brand").click();
    await p.waitForURL(origin + "/en");
    await hidden(); // SPA navigation resets the route gate.
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.deepEqual(errors, []);
    results.push({
      name: variant.name,
      positions,
      panel,
      footerHidden: true,
      heroException: true,
      compactRoutes: 6,
      errors,
    });
    console.log("PASS", variant.name);
  } finally {
    await b.close();
  }
}
await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
