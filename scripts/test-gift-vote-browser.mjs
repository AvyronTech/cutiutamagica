import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
const base = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8091";
assert.match(base, /^http:\/\/(127\.0\.0\.1|localhost):/, "Disposable local QA only");
const fixture = JSON.parse(readFileSync("/tmp/cutiuta-security-gift-vote/qa-private.json", "utf8"));
assert.match(fixture.db, /^\/(?:private\/)?tmp\/cutiuta-security-gift-vote\/state\//);
const db = new DatabaseSync(fixture.db),
  out = ".local-artifacts/gift-vote";
mkdirSync(out, { recursive: true });
const rows = [];
for (const [name, width, engine, en] of [
  ["mobile-ro", 390, chromium, false],
  ["small-en", 320, chromium, true],
  ["desktop-ro", 1440, chromium, false],
  ["webkit-en", 390, webkit, true],
].filter(
  ([name]) =>
    !process.env.GIFT_VOTE_QA_CASES || process.env.GIFT_VOTE_QA_CASES.split(",").includes(name),
)) {
  const browser = await engine.launch({
    executablePath:
      engine === webkit
        ? process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE ||
          "/Users/niss/Library/Caches/ms-playwright/webkit-2388/pw_run.sh"
        : process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
          "/Users/niss/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-x64/chrome-headless-shell",
  });
  try {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      locale: en ? "en-GB" : "ro-RO",
      reducedMotion: "reduce",
    });
    await context.addInitScript((en) => {
      sessionStorage.setItem("cutiuta:language-visited", "1");
      localStorage.setItem("cutiuta:menu-language", en ? "en" : "ro");
      localStorage.setItem(
        "cutiuta:cookie-consent:v1",
        JSON.stringify({
          necessary: true,
          experience: false,
          marketing: false,
          savedAt: new Date().toISOString(),
        }),
      );
    }, en);
    const page = await context.newPage(),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/api/v1/orders", () => {
      throw Error("No browser order submission allowed.");
    });
    console.log(name, "landing");
    await page.goto(base + (en ? "/en" : "/"));
    const vote = page.locator("#decide-magia");
    await vote.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelectorAll(".magic-vote__card").length === 3);
    await page.locator(".page-story-loader").waitFor({ state: "hidden" });
    assert.equal(
      await page.evaluate(() => document.querySelector("#in-curand")?.nextElementSibling?.id),
      "decide-magia",
    );
    assert.equal(await vote.locator(".magic-vote__card button:disabled").count(), 3);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
      false,
    );
    await vote.screenshot({ path: `${out}/${name}-vote.png` });
    // This is a real test proposal in an isolated D1 fixture, never a production vote.
    db.exec(
      "UPDATE magic_vote_candidates SET status='active',image_url='/scenes/catalog-atelier.webp',title_ro='Model QA',title_en='QA model' WHERE id='magic-vote-1'; DELETE FROM magic_vote_ballots;",
    );
    await page.reload();
    await vote.scrollIntoViewIfNeeded();
    const first = vote.locator(".magic-vote__card").first();
    await first.locator("button").waitFor();
    await page.waitForFunction(() => !document.querySelector(".magic-vote__card button")?.disabled);
    await first.locator("button").click();
    await page.waitForFunction(() =>
      document.querySelector(".magic-vote__status")?.textContent?.includes("!"),
    );
    assert.equal(
      db
        .prepare("SELECT count(*) n FROM magic_vote_ballots WHERE candidate_id='magic-vote-1'")
        .get().n,
      1,
    );
    db.exec(
      "UPDATE magic_vote_candidates SET status='draft',image_url='/brand/music-box-universal-320.webp',title_ro='Povestea I',title_en='Story I' WHERE id='magic-vote-1'",
    );
    console.log(name, "vote passed");
    // Use the existing cart store; private gift data must never enter browser persistent storage.
    await page.goto(
      base + (en ? "/en/music-box/pisicuta-si-luna" : "/produs-cutiuta-muzicala-pisicuta-si-luna"),
    );
    await page.locator(".page-story-loader").waitFor({ state: "hidden" });
    await page.waitForFunction(() => !!document.body.dataset.storeWidgetMode);
    await page.locator(".product-add-button").click();
    await page.waitForFunction(() =>
      JSON.parse(localStorage.getItem("cm_cart") || "[]").some(
        (i) => i.id === "kitten" && i.qty === 1,
      ),
    );
    await page.goto(base + (en ? "/en/cart" : "/cos"));
    const mode = page.locator(".gift-mode");
    await mode.locator("input[type=checkbox]").first().check();
    await mode.locator("input[type=checkbox]").nth(1).check();
    await mode
      .getByLabel(en ? "Recipient name" : "Nume destinatar", { exact: true })
      .fill("Destinatar QA");
    await mode
      .getByLabel(en ? "Recipient phone" : "Telefon destinatar", { exact: true })
      .fill("0722334455");
    await mode
      .getByLabel(en ? "Recipient address" : "Adresa destinatarului", { exact: true })
      .fill("Strada Darului 22");
    await mode
      .getByLabel(en ? "Recipient city" : "Localitate destinatar", { exact: true })
      .fill("Cluj-Napoca");
    await mode
      .getByLabel(en ? "Recipient county" : "Județ destinatar", { exact: true })
      .fill("Cluj");
    await mode.locator("textarea").fill("Un gând pentru tine, QA.");
    await page.waitForResponse(
      (r) => r.url().endsWith("/api/v1/cart/session") && r.request().method() === "PUT" && r.ok(),
    );
    console.log(name, "gift saved");
    const storage = await page.evaluate(() =>
      JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }),
    );
    assert.ok(
      !storage.includes("Destinatar QA") &&
        !storage.includes("Strada Darului") &&
        !storage.includes("Un gând pentru tine"),
    );
    await mode.screenshot({ path: `${out}/${name}-gift.png` });
    await page.reload();
    await page.waitForFunction(() =>
      document.querySelector(".gift-mode textarea")?.value?.includes("Un gând"),
    );
    assert.equal(
      await page.locator(".gift-mode textarea").inputValue(),
      "Un gând pentru tine, QA.",
    );
    await page.goto(base + "/comanda");
    await page.waitForFunction(() =>
      document.querySelector(".gift-mode textarea")?.value?.includes("Un gând"),
    );
    assert.equal(
      await page.locator(".gift-mode").getByLabel("Nume destinatar", { exact: true }).inputValue(),
      "Destinatar QA",
    );
    assert.equal(await page.getByLabel("Nume complet", { exact: true }).inputValue(), "");
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
      false,
    );
    await page.waitForLoadState("networkidle");
    assert.deepEqual(errors, []);
    console.log(name, "passed");
    rows.push({
      name,
      width,
      language: en ? "en" : "ro",
      giftPersistence: true,
      voteDeduplicated: true,
      privateStorage: true,
      noOrders: true,
    });
  } finally {
    await browser.close();
  }
}
writeFileSync(out + "/browser-results.json", JSON.stringify(rows, null, 2));
db.close();
console.log(
  `${rows.length} gift/vote browser scenarios passed, no orders, real emails or production votes.`,
);
