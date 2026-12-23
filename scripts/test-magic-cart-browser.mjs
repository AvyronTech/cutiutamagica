import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
const origin = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8088",
  out = ".local-artifacts/magic-cart";
assert.match(origin, /^http:\/\/(127\.0\.0\.1|localhost):/, "Test only the local isolated build.");
await mkdir(out, { recursive: true });
const catalogResponse = await fetch(origin + "/api/v1/catalog/products");
assert.equal(catalogResponse.status, 200);
const { data: catalog } = await catalogResponse.json();
const available = catalog.filter((product) => product.availability === "available");
assert.ok(available.some(({ slug }) => slug === "kitten"));
const results = [];
for (const [name, width, engine, en] of [
  ["small", 320, chromium, false],
  ["phone", 390, chromium, false],
  ["tablet", 768, chromium, false],
  ["desktop", 1440, chromium, false],
  ["en-phone", 390, chromium, true],
  ["en-desktop", 1440, chromium, true],
  ["webkit-phone", 390, webkit, false],
]) {
  const browser = await engine.launch({
    executablePath:
      engine === webkit
        ? process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE
        : process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  });
  try {
    const context = await browser.newContext({
        viewport: { width, height: 844 },
        locale: en ? "en-GB" : "ro-RO",
        isMobile: width < 768,
        hasTouch: width < 768,
        reducedMotion: "reduce",
      }),
      page = await context.newPage();
    const errors = [],
      writes = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (r.url().endsWith("/api/v1/cart/session") && r.method() === "PUT")
        writes.push(r.postDataJSON());
    });
    await page.route("**/api/v1/orders", () => {
      throw Error("Real order submission is forbidden in browser QA");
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
      if (!localStorage.getItem("magic-cart-qa-seeded")) {
        localStorage.setItem("cm_cart", JSON.stringify([{ id: "kitten", qty: 1 }]));
        localStorage.setItem("magic-cart-qa-seeded", "1");
      }
    });
    const route = en ? "/en/cart" : "/cos";
    const response = await page.goto(origin + route);
    assert.equal(response.status(), 200);
    assert.match(response.headers()["cache-control"], /no-store/);
    assert.match(response.headers()["x-robots-tag"], /noindex/);
    await page.locator(".page-story-loader").waitFor({ state: "hidden" });
    const row = page.locator('[data-product="kitten"]');
    await row.waitFor();
    assert.equal(await page.locator(".magic-cart-fragrance input:checked").count(), 0);
    const current = async () => await row.locator(".magic-cart-line-price strong").innerText();
    assert.match(await current(), /119(?:[,.]00)?/);
    const plus = row.getByRole("button", { name: en ? "Increase quantity" : "Crește cantitatea" });
    await plus.click();
    assert.equal(await row.locator("output").innerText(), "2");
    assert.match(await current(), /214[,.]2(?:0)?/);
    await row.locator(".magic-cart-fragrance input").nth(1).check();
    assert.match(await page.locator(".magic-cart-total dd").innerText(), /229[,.]2(?:0)?/);
    await plus.click();
    assert.match(await current(), /303[,.]45/);
    assert.match(await page.locator(".magic-cart-total dd").innerText(), /318[,.]45/);
    assert.equal(await page.locator(".magic-cart-fragrance input:checked").count(), 1);
    assert.equal(
      await page
        .locator(".chat-widget,.floating-contacts,.floating-cart")
        .filter({ visible: true })
        .count(),
      0,
    );
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
      false,
    );
    const resources = await page.evaluate(() =>
      performance.getEntriesByType("resource").map((r) => r.name),
    );
    assert.ok(
      !resources.some((url) => /three\.module|ChatWidget|api\/v1\/chat/.test(url)),
      "Cart must not load 3D or AI chat resources",
    );
    await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
    // Reduce quantity, permanently remove the choice for the removed physical unit.
    await row.getByRole("button", { name: en ? "Decrease quantity" : "Scade cantitatea" }).click();
    await row.getByRole("button", { name: en ? "Decrease quantity" : "Scade cantitatea" }).click();
    assert.equal(await page.locator(".magic-cart-fragrance input:checked").count(), 0);
    await page.locator('.magic-cart-summary a[href="/comanda"]').click();
    await page.getByLabel("Nume complet", { exact: true }).waitFor();
    await page.getByLabel("Nume complet", { exact: true }).fill("Client Local QA");
    await page.getByLabel("E-mail", { exact: true }).fill("cart-local@example.test");
    await page.getByLabel("Telefon", { exact: true }).fill("0712345678");
    await page.getByLabel("Adresă", { exact: true }).fill("Strada Test QA 10");
    await page.waitForTimeout(2100);
    const session = await page.evaluate(
      async () => await (await fetch("/api/v1/cart/session")).json(),
    );
    assert.equal(session.data.checkout.customer.email, "cart-local@example.test");
    assert.equal(session.data.checkout.customer.address, "Strada Test QA 10");
    assert.equal(session.data.cart[0].productId, "kitten");
    const privateStorage = await page.evaluate(() =>
      JSON.stringify({ ...localStorage, ...sessionStorage }),
    );
    assert.ok(!privateStorage.includes("cart-local@example.test"));
    assert.ok(!privateStorage.includes("Strada Test QA"));
    await page.reload();
    await page.getByLabel("E-mail", { exact: true }).waitFor();
    await page.waitForFunction(
      () => document.querySelector('[aria-label="E-mail"]').value === "cart-local@example.test",
    );
    assert.equal(
      await page.getByLabel("Adresă", { exact: true }).inputValue(),
      "Strada Test QA 10",
    );
    assert.equal(
      await page.locator('input[type="checkbox"]:checked').count(),
      0,
      "Consent must never be restored automatically.",
    );
    await page.screenshot({ path: `${out}/${name}-checkout.png`, fullPage: true });
    if (name === "desktop") {
      const restoredContext = await browser.newContext({
        storageState: await context.storageState(),
        viewport: { width: 1440, height: 900 },
        locale: "ro-RO",
        reducedMotion: "reduce",
      });
      const restoredPage = await restoredContext.newPage();
      await restoredPage.goto(origin + "/comanda");
      await restoredPage.waitForFunction(
        () => document.querySelector('[aria-label="E-mail"]')?.value === "cart-local@example.test",
      );
      assert.equal(
        await restoredPage.getByLabel("Adresă", { exact: true }).inputValue(),
        "Strada Test QA 10",
      );
      await restoredContext.close();
    }
    await page.getByRole("link", { name: "Înapoi la coș", exact: true }).click();
    await page.locator(".magic-cart-line").waitFor();
    // Shared local non-private cart stays synchronized in another tab.
    const second = await context.newPage();
    await second.goto(origin + route);
    await second.locator(".magic-cart-line").waitFor();
    await page.locator(".magic-cart-quantity button").last().click();
    await second.waitForFunction(
      () => document.querySelector(".magic-cart-quantity output")?.textContent === "2",
    );
    await second.close();
    // Recommendations follow the actual orderable catalog and exclude the cart item.
    const recommended = await page
      .locator(".magic-cart-discover-grid article a")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    assert.equal(new Set(recommended).size, available.length - 1);
    assert.equal(recommended.length, available.length - 1);
    await row.getByRole("button", { name: /^(Elimină|Remove)/ }).click();
    await page.locator(".magic-cart-empty").waitFor();
    assert.equal(await page.locator(".magic-cart-discover-grid article").count(), available.length);
    const cookie = (await context.cookies()).find((c) => c.name === "cm_cart");
    assert.ok(cookie?.httpOnly);
    assert.ok(writes.length < 16, `Excessive session writes: ${writes.length}`);
    assert.deepEqual(errors, []);
    results.push({ name, width, english: en, sessionWrites: writes.length, errors });
    await context.close();
  } finally {
    await browser.close();
  }
}
await writeFile(`${out}/browser-results.json`, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
