import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { createHmac, randomUUID } from "node:crypto";

// Disposable schema 118 only. Never accepts a public origin or production credentials.
const origin = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8088";
assert.match(origin, /^http:\/\/(127\.0\.0\.1|localhost):/, "Local isolated QA only");
const out = ".local-artifacts/cart-recovery";
const qa = JSON.parse(
  readFileSync(process.env.RECOVERY_QA_CONFIG || `${out}/qa-private.json`, "utf8"),
);
assert.match(qa.db, /^\/(?:private\/)?(?:var\/folders\/.*|tmp)\/cutiuta-recovery-qa-.*\/state\//);
const db = new DatabaseSync(qa.db);
const adminCookie = `cm_admin_session=${qa.cookie}`;
mkdirSync(out, { recursive: true });
async function admin(method = "GET", body) {
  const r = await fetch(origin + "/api/v1/admin/cart-recovery", {
    method,
    headers: { origin, cookie: adminCookie, "content-type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  assert.equal(r.status, 200);
  return (await r.json()).data;
}
const baseline = await admin();
assert.equal(baseline.settings.enabled, false);
assert.equal(baseline.totals.carts, 0);
for (let stage = 1; stage <= 3; stage++) {
  const preview = await admin("POST", { stage });
  assert.match(preview.html, /<img/);
  assert.ok(!preview.html.includes("Strada"));
  writeFileSync(`${out}/email-${stage}.html`, preview.html);
  writeFileSync(`${out}/email-${stage}.txt`, preview.subject + "\n\n" + preview.text);
}
const chromiumPath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
  "/Users/niss/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-x64/chrome-headless-shell";
const webkitPath =
  process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE ||
  "/Users/niss/Library/Caches/ms-playwright/webkit-2388/pw_run.sh";
const browser = await chromium.launch({ executablePath: chromiumPath });
const results = [];
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce",
    locale: "ro-RO",
  });
  await context.addCookies([{ name: "cm_admin_session", value: qa.cookie, url: origin }]);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(origin + "/admin/cart-recovery");
  const section = page.locator("#magic-cart-intelligence");
  await section.getByLabel("Interval", { exact: true }).selectOption("7");
  await section.getByText("Nu există încă observații în acest interval.").waitFor();
  await section.getByRole("button", { name: "Configurare", exact: true }).click();
  await section.getByText("Automatizare și protecții").waitFor();
  assert.equal(await section.locator('input[type="checkbox"]').first().isChecked(), false);
  await section.getByText("E-mail 1 · după o oră", { exact: false }).click();
  await section.getByRole("button", { name: "Previzualizare, fără trimitere" }).first().click();
  await section.locator("iframe").waitFor();
  await section.evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.screenshot({ path: `${out}/admin-desktop.png` });
  console.log("Admin desktop preview passed");
  await page.setViewportSize({ width: 390, height: 844 });
  await section.evaluate((el) => el.scrollIntoView({ block: "start" }));
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
    false,
  );
  await page.screenshot({ path: `${out}/admin-phone.png` });
  for (let stage = 1; stage <= 3; stage++) {
    await page.setContent(readFileSync(`${out}/email-${stage}.html`, "utf8"));
    await page.screenshot({ path: `${out}/email-${stage}-phone.png`, fullPage: true });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
      false,
    );
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.screenshot({ path: `${out}/email-${stage}-desktop.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
  }
  assert.deepEqual(errors, []);
  await context.close();

  // Local-only settings for UI coverage. APP_ENV remains local and no provider credentials exist.
  const localSettings = { ...baseline.settings, enabled: true, legalAcknowledged: true };
  db.prepare(
    "INSERT INTO operational_settings(key,value_json,updated_at) VALUES('commerce.cart-recovery',?,strftime('%Y-%m-%dT%H:%M:%fZ','now')) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json",
  ).run(JSON.stringify(localSettings));
  for (const [name, width, engine, en] of [
    ["small", 320, chromium, false],
    ["phone", 390, chromium, false],
    ["tablet", 768, chromium, false],
    ["desktop", 1440, chromium, false],
    ["en-phone", 390, chromium, true],
    ["webkit-phone", 390, webkit, false],
  ]) {
    const separate =
      engine === webkit ? await webkit.launch({ executablePath: webkitPath }) : browser;
    const ctx = await separate.newContext({
      viewport: { width, height: 844 },
      locale: en ? "en-GB" : "ro-RO",
      isMobile: width < 768,
      hasTouch: width < 768,
      reducedMotion: "reduce",
    });
    await ctx.addInitScript(
      ({ en }) => {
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
        if (!localStorage.getItem("recovery-qa-seeded")) {
          localStorage.setItem("cm_cart", JSON.stringify([{ id: "kitten", qty: 1 }]));
          localStorage.setItem("recovery-qa-seeded", "1");
        }
      },
      { en },
    );
    const p = await ctx.newPage();
    const pageErrors = [];
    p.on("pageerror", (e) => pageErrors.push(e.message));
    await p.route("**/api/v1/orders", () => {
      throw Error("No order submission allowed in recovery browser QA");
    });
    await p.goto(origin + "/comanda");
    const consent = p
      .locator("label")
      .filter({ hasText: "Vreau să-mi amintiți de cutiuțele alese" })
      .locator('input[type="checkbox"]');
    await consent.waitFor();
    assert.equal(await consent.isChecked(), false);
    assert.equal(await consent.isDisabled(), true);
    await p.getByLabel("Nume complet", { exact: true }).fill("Client Local QA");
    await p.getByLabel("E-mail", { exact: true }).fill("qa-recovery@example.test");
    await consent.check();
    await p.waitForTimeout(2100);
    const saved = await p.evaluate(async () => await (await fetch("/api/v1/cart/session")).json());
    assert.equal(saved.data.checkout.recoveryConsent, true);
    assert.equal(saved.data.checkout.language, en ? "en" : "ro");
    const storage = await p.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
    assert.ok(!storage.includes("qa-recovery@example.test"));
    await p.reload();
    await consent.waitFor();
    await p.waitForFunction(
      () => document.querySelector('[aria-label="E-mail"]')?.value === "qa-recovery@example.test",
    );
    assert.equal(
      await consent.isChecked(),
      true,
      "Only the explicit server-bound recovery consent is restored",
    );
    await p.getByLabel("E-mail", { exact: true }).fill("qa-changed@example.test");
    assert.equal(await consent.isChecked(), false);
    await p.waitForTimeout(2100);
    const revoked = await p.evaluate(
      async () => await (await fetch("/api/v1/cart/session")).json(),
    );
    assert.equal(revoked.data.checkout.recoveryConsent, false);
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
      false,
    );
    await consent.scrollIntoViewIfNeeded();
    await p.screenshot({ path: `${out}/checkout-${name}.png`, fullPage: true });
    assert.deepEqual(pageErrors, []);
    results.push({
      name,
      width,
      language: en ? "en" : "ro",
      explicitConsent: true,
      emailChangeRevokes: true,
      privateStorageClean: true,
      errors: pageErrors,
    });
    await ctx.close();
    if (engine === webkit) await separate.close();
  }

  // A signed, explicitly clicked resume restores merchandise and never the original private identity.
  const cart = db
    .prepare(
      "SELECT id,expires_at FROM carts WHERE recovery_consent_at IS NULL AND checkout_ciphertext IS NOT NULL ORDER BY rowid DESC LIMIT 1",
    )
    .get();
  const deliveryId = randomUUID();
  db.prepare("UPDATE carts SET recovery_unsubscribed_at=NULL WHERE id=?").run(cart.id);
  db.prepare(
    "INSERT INTO cart_recovery_deliveries(id,cart_id,stage,status,due_at,sent_at,provider_id) VALUES(?,?,1,'sent',?,?,?) ON CONFLICT(cart_id,stage) DO UPDATE SET id=excluded.id,status='sent',sent_at=excluded.sent_at,provider_id=excluded.provider_id",
  ).run(
    deliveryId,
    cart.id,
    new Date().toISOString(),
    new Date().toISOString(),
    "local-simulated-" + deliveryId,
  );
  const exp = Date.parse(cart.expires_at),
    payload = `${deliveryId}.${exp}.resume`;
  const token = `${deliveryId}.${exp}.${createHmac("sha256", qa.key).update(payload).digest("hex")}`;
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
    locale: "ro-RO",
  });
  await ctx.addInitScript(() => sessionStorage.setItem("cutiuta:language-visited", "1"));
  const p = await ctx.newPage();
  await p.goto(origin + "/cos#recuperare=" + token);
  const button = p.getByRole("button", { name: "Reia selecția mea", exact: true });
  await button.waitFor();
  assert.equal(await p.evaluate(() => location.hash), "");
  await button.click();
  await p.locator('[data-product="kitten"]').waitFor();
  const resumed = await p.evaluate(async () => await (await fetch("/api/v1/cart/session")).json());
  assert.ok(!JSON.stringify(resumed).includes("qa-changed@example.test"));
  assert.equal(resumed.data.cart[0].productId, "kitten");
  await p.screenshot({ path: `${out}/resume-phone.png`, fullPage: true });
  await ctx.close();
  results.push({ name: "signed-resume", privateIdentityDisclosed: false, fragmentRemoved: true });
} finally {
  // Leave preview in the actual default OFF state after coverage; no scheduled sends were enabled.
  db.prepare(
    "INSERT INTO operational_settings(key,value_json,updated_at) VALUES('commerce.cart-recovery',?,strftime('%Y-%m-%dT%H:%M:%fZ','now')) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json",
  ).run(JSON.stringify(baseline.settings));
  db.close();
  await browser.close();
  writeFileSync(`${out}/browser-results.json`, JSON.stringify(results, null, 2));
}
console.log(`Recovery browser QA: ${results.length} scenarios passed. No live emails or orders.`);
