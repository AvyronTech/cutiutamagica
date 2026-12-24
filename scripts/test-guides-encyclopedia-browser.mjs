import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";
import { productPath } from "../src/lib/product-url.ts";
const base = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8088";
const output = process.env.GUIDES_QA_OUTPUT || ".local-artifacts/guides-encyclopedia";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname), "Local preview only");
await mkdir(output, { recursive: true });
const catalog = (await (await fetch(base + "/api/v1/catalog/products")).json()).data;
const cases = process.env.GUIDES_QA_CASES?.split(",");
const results = [];
for (const [name, engine, width, height, en, ids] of [
  ["phone-small", chromium, 320, 900, false, ["kitten"]],
  ["phone", chromium, 390, 844, false, ["hp-keeper"]],
  [
    "english",
    chromium,
    320,
    900,
    true,
    ["hp-keeper", "got-winter", "kitten", "halloween", "sunshine"],
  ],
  ["tablet", chromium, 768, 1024, false, ["got-winter"]],
  [
    "desktop",
    chromium,
    1440,
    900,
    false,
    ["hp-keeper", "got-winter", "kitten", "halloween", "sunshine"],
  ],
  ["webkit", webkit, 390, 844, false, ["halloween"]],
  ["webkit-en", webkit, 768, 1024, true, ["sunshine"]],
  ["landscape", chromium, 844, 390, false, ["sunshine"]],
].filter(([name]) => !cases || cases.includes(name))) {
  const b = await engine.launch({
    executablePath:
      engine === webkit
        ? process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE
        : process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  });
  try {
    const p = await b.newPage({
      viewport: { width, height },
      locale: en ? "en-GB" : "ro-RO",
      isMobile: width < 900,
      hasTouch: width < 900,
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(25000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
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
    const ready = async () => {
      await p.waitForFunction(() => !!document.body.dataset.storeWidgetMode);
      await p.locator(".page-story-loader").waitFor({ state: "hidden" });
      await p.evaluate(() => document.fonts.ready);
    };
    const guidePath = en ? "/en/gift-guides" : "/ghid-cadouri-personalizate";
    const response = await p.goto(base + guidePath);
    assert.equal(response.status(), 200);
    await ready();
    assert.equal(
      await p.locator('link[rel="canonical"]').getAttribute("href"),
      "https://cutiutamagica.eu" + guidePath,
    );
    assert.equal(
      await p.locator('link[rel="alternate"][hreflang="en"]').getAttribute("href"),
      "https://cutiutamagica.eu/en/gift-guides",
    );
    assert.match(
      await p.locator('meta[property="og:image"]').getAttribute("content"),
      en ? /en-gift-guides\.jpg$/ : /ghid-cadouri-personalizate\.jpg$/,
    );
    assert.match(
      await p.locator('meta[name="description"]').getAttribute("content"),
      en ? /photo/ : /fotografii/,
    );
    assert.match(await p.locator("#personalizate").innerText(), en ? /coming soon/ : /curând/);
    const countFor = (limit) =>
      catalog.filter(
        (product) =>
          product.availability === "available" && product.price > 0 && product.price < limit,
      ).length;
    assert.equal(await p.locator(".guide-budget-products > a").count(), countFor(150));
    await p
      .getByRole("button", { name: en ? /Gifts under RON 200/ : /Cadouri sub 200 lei/ })
      .click();
    assert.equal(await p.locator(".guide-budget-products > a").count(), countFor(200));
    assert.equal(
      await p
        .getByRole("button", { name: en ? /Gifts under RON 200/ : /Cadouri sub 200 lei/ })
        .getAttribute("aria-pressed"),
      "true",
    );
    assert.equal(await p.locator(".guide-emotions article").count(), 4);
    assert.equal(await p.locator(".guide-technical details").count(), 3);
    assert.match(
      await p.locator(".guide-technical").innerText(),
      en ? /lid closed/ : /capacul închis/,
    );
    if (en)
      assert.doesNotMatch(
        await p.locator(".guide-hub").innerText(),
        /Cadouri după|Întreținere|Comenzile personalizate/,
      );
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await p.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    await p
      .getByRole("button", { name: en ? "User menu" : "Meniu utilizator", exact: true })
      .click();
    assert.equal(
      await p
        .locator(".atelier-menu-links")
        .getByRole("link", { name: en ? "Guides" : "Ghiduri", exact: true })
        .getAttribute("href"),
      guidePath,
    );
    await p.keyboard.press("Escape");
    await p.screenshot({ path: `${output}/${name}-guide.png` });
    for (const id of ids) {
      const roPath = productPath(id),
        path = en ? roPath.replace("/produs-cutiuta-muzicala-", "/en/music-box/") : roPath;
      await p.goto(base + path);
      await ready();
      const trigger = p.locator(".product-encyclopedia-note button");
      await trigger.scrollIntoViewIfNeeded();
      const placement = await trigger.evaluate((node) => {
        const article = node.closest(".product-about-card");
        const quote = article.querySelector(".product-about-card__closing");
        const making = article.querySelector(".product-making-note a");
        const policies = article.querySelector(".product-about-card__policies");
        const journal = article.querySelector(".product-about-card__documents");
        const headings = [...article.querySelectorAll("h3")];
        const triggerRect = node.getBoundingClientRect();
        const makingRect = making.getBoundingClientRect();
        return {
          afterQuote: !quote || quote.getBoundingClientRect().bottom <= triggerRect.top + 1,
          beforeMaking: triggerRect.bottom <= makingRect.top + 1,
          policiesBelowMaking: makingRect.bottom <= policies.getBoundingClientRect().top + 1,
          journalBelowPolicies:
            !journal ||
            policies.getBoundingClientRect().bottom + 8 <= journal.getBoundingClientRect().top,
          centeredHeadings:
            headings.length > 0 &&
            headings.every((heading) => getComputedStyle(heading).textAlign === "center"),
        };
      });
      assert.ok(Object.values(placement).every(Boolean), JSON.stringify(placement));
      const policyLinks = p.locator(".product-about-card__policies a");
      assert.deepEqual(
        await policyLinks.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
        en ? ["/en/delivery", "/en/returns"] : ["/livrare", "/retur"],
      );
      const scroll = await p.evaluate(() => scrollY);
      await trigger.click();
      const modal = p.getByRole("dialog");
      await modal.waitFor();
      assert.equal(await modal.locator(".product-encyclopedia__chapters section").count(), 3);
      for (const chapter of await modal
        .locator(".product-encyclopedia__chapters p")
        .allTextContents())
        assert.ok(chapter.split(/\s+/).length >= 40);
      const rect = await modal.boundingBox();
      assert.ok(
        rect.x >= 0 &&
          rect.y >= 0 &&
          rect.x + rect.width <= width + 1 &&
          rect.y + rect.height <= height + 1,
      );
      assert.ok(rect.height <= Math.min(height * 0.79, 781));
      assert.equal(await modal.evaluate((node) => getComputedStyle(node).animationName), "none");
      for (const widget of await p
        .locator(".chat-widget,.floating-contacts,.store-cart-bubble")
        .all())
        assert.equal(
          await widget.isVisible(),
          false,
          "Floating widgets stay hidden while encyclopedia is open",
        );
      const close = modal.getByRole("button", {
        name: en ? "Close encyclopedia" : "Închide enciclopedia",
        exact: true,
      });
      const closeRect = await close.boundingBox();
      assert.ok(
        closeRect.x >= rect.x + rect.width - 85 && closeRect.y < rect.y + 75,
        JSON.stringify({ rect, closeRect }),
      );
      await p.keyboard.press("Tab");
      assert.equal(
        await close.evaluate((node) => node === document.activeElement),
        true,
        "Focus stays inside modal",
      );
      await p.screenshot({ path: `${output}/${name}-${id}.png` });
      await p.keyboard.press("Escape");
      await modal.waitFor({ state: "hidden" });
      assert.equal(await trigger.evaluate((node) => node === document.activeElement), true);
      assert.ok(
        Math.abs((await p.evaluate(() => scrollY)) - scroll) < 3,
        "Closing restores the reading position",
      );
      await trigger.click();
      await close.click();
      await modal.waitFor({ state: "hidden" });
      await trigger.click();
      await p.mouse.click(2, 2);
      await modal.waitFor({ state: "hidden" });
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      console.log("PASS encyclopedia", name, id);
    }
    assert.deepEqual(errors, []);
    results.push({ name, width, height, language: en ? "en" : "ro", products: ids, errors });
  } finally {
    await b.close();
  }
}
await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
