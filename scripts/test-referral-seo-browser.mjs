import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { randomUUID, createHmac } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
const base = "http://127.0.0.1:8091",
  q = JSON.parse(readFileSync("/tmp/cutiuta-security-gift-vote/qa-private.json", "utf8"));
assert.match(q.db, /^\/(?:private\/)?tmp\/cutiuta-security-gift-vote\/state\//);
const db = new DatabaseSync(q.db),
  out = ".local-artifacts/referral-seo";
mkdirSync(out, { recursive: true });
const id = randomUUID(),
  pub = randomUUID(),
  placed = new Date().toISOString(),
  expiry = Date.parse(placed) + 180 * 86400000;
const payload = `${id}.${expiry}`,
  token = `${payload}.${createHmac("sha256", q.key).update(`order-tracking:${payload}:${pub}`).digest("hex")}`;
db.prepare(
  "INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,subtotal_bani,total_bani,customer_name,customer_email,customer_phone_e164,payment_status,payment_method_requested,placed_at) VALUES(?,?,?,?,'channel_website',0,0,'Cumpărător QA','tracking-private@example.test','+40712345678','paid','card',?)",
).run(id, "QA-TRACK-" + id, pub, randomUUID(), placed);
const rows = [];
try {
  for (const [name, width, engine] of [
    ["desktop", 1440, chromium],
    ["mobile", 390, chromium],
    ["webkit", 390, webkit],
  ]) {
    const browser = await engine.launch({
      executablePath:
        engine === webkit
          ? "/Users/niss/Library/Caches/ms-playwright/webkit-2388/pw_run.sh"
          : "/Users/niss/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-x64/chrome-headless-shell",
    });
    try {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        locale: "ro-RO",
        reducedMotion: "reduce",
      });
      await context.addInitScript(() => {
        sessionStorage.setItem("cutiuta:language-visited", "1");
        localStorage.setItem("cutiuta:menu-language", "ro");
        if (!sessionStorage.getItem("qa:filters-seeded")) {
          localStorage.setItem(
            "cutiuta:catalog-filters:v1",
            JSON.stringify({
              at: Date.now(),
              filters: { available: true, q: "private-filter@example.test" },
            }),
          );
          sessionStorage.setItem("qa:filters-seeded", "1");
        }
      });
      const page = await context.newPage(),
        errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(base + "/produse");
      await page.waitForURL(/available=true/);
      await page.locator(".page-story-loader").waitFor({ state: "hidden" });
      assert.equal(await page.locator("input[name=available]").isChecked(), true);
      assert.equal(await page.locator("link[rel=manifest]").count(), 0);
      assert.equal(await page.locator("meta[name=apple-mobile-web-app-capable]").count(), 0);
      assert.ok(!(await page.locator("body").innerText()).includes("private-filter"));
      await page.getByRole("button", { name: "Resetează filtrele" }).click();
      await page.waitForFunction(() => !location.search);
      await page.waitForFunction(
        () =>
          JSON.parse(localStorage.getItem("cutiuta:catalog-filters:v1") || "{}").filters
            ?.available !== true,
      );
      await page.reload();
      assert.equal(await page.locator("input[name=available]").isChecked(), false);
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
        false,
      );
      await page.screenshot({ path: `${out}/${name}-catalog.png`, fullPage: true });
      const legal = await context.request.get(base + "/politica-de-confidentialitate");
      assert.equal(legal.status(), 200);
      const legalText = await legal.text();
      assert.ok(legalText.includes("Când trimiți un cadou"));
      assert.ok(legalText.includes("Când votezi următoarele modele"));
      assert.ok(legalText.includes("90 de zile"));
      assert.equal((await context.request.get(base + "/manifest.webmanifest")).status(), 401);
      const api = await context.request.get(base + "/api/v1/order-tracking/" + token);
      assert.equal(api.status(), 200);
      const data = await api.text();
      assert.ok(!data.includes(pub));
      assert.ok(!data.includes("tracking-private"));
      assert.match(api.headers()["cache-control"], /no-store/);
      await page.evaluate(() =>
        localStorage.setItem(
          "cutiuta:cookie-consent:v1",
          JSON.stringify({
            necessary: true,
            experience: true,
            marketing: true,
            savedAt: new Date().toISOString(),
          }),
        ),
      );
      const privateBeacons = [];
      const capturePrivate = (req) => {
        if (/\/api\/v1\/growth\/events|googletagmanager|tracker\.metricool/.test(req.url()))
          privateBeacons.push(req.url());
      };
      page.on("request", capturePrivate);
      const response = await page.goto(base + "/urmareste-comanda/" + token);
      assert.match(response.headers()["cache-control"], /no-store/);
      assert.equal(response.headers()["referrer-policy"], "no-referrer");
      await page.getByRole("heading", { name: "QA-TRACK-" + id }).waitFor();
      assert.ok(!(await page.locator("body").innerText()).includes("tracking-private"));
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
        false,
      );
      await page.screenshot({ path: `${out}/${name}-tracking.png`, fullPage: true });
      await page.waitForLoadState("networkidle");
      assert.deepEqual(privateBeacons, []);
      page.off("request", capturePrivate);
      const html = await (
        await context.request.get(base + "/produs-cutiuta-muzicala-pisicuta-si-luna")
      ).text();
      assert.ok(html.includes("product:price:amount"));
      assert.ok(!html.includes('"@type":"VideoObject"'));
      await context.addCookies([
        { name: "cm_admin_session", value: q.cookie, url: base, httpOnly: true, sameSite: "Lax" },
      ]);
      await page.goto(base + "/admin/products");
      await page.locator("link[rel=manifest]").waitFor({ state: "attached" });
      const manifest = await context.request.get(base + "/api/v1/admin/pwa/manifest");
      assert.equal(manifest.status(), 200);
      assert.equal((await manifest.json()).start_url, "/admin");
      assert.match(manifest.headers()["cache-control"], /no-store/);
      await page.screenshot({ path: `${out}/${name}-admin.png`, fullPage: true });
      assert.deepEqual(errors, []);
      rows.push({
        name,
        width,
        filters: true,
        privateTracking: true,
        adminPwa: true,
        noFakeVideo: true,
        noExternalOrders: true,
      });
    } finally {
      await browser.close();
    }
  }
  writeFileSync(out + "/browser-results.json", JSON.stringify(rows, null, 2));
  console.log(
    `${rows.length} desktop/mobile/WebKit scenarios passed. Disposable local order only; no payments, emails or shipping calls.`,
  );
} finally {
  db.prepare("DELETE FROM orders WHERE id=?").run(id);
  db.close();
}
