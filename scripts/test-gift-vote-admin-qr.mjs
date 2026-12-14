import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, randomUUID, createHash, createCipheriv } from "node:crypto";
const base = "http://127.0.0.1:8091",
  q = JSON.parse(readFileSync("/tmp/cutiuta-security-gift-vote/qa-private.json", "utf8")),
  db = new DatabaseSync(q.db),
  out = ".local-artifacts/gift-vote";
assert.match(q.db, /^\/(?:private\/)?tmp\/cutiuta-security-gift-vote\/state\//);
db.exec("DELETE FROM magic_vote_ballots");
const b = await chromium.launch({
  executablePath:
    "/Users/niss/Library/Caches/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-mac-x64/chrome-headless-shell",
});
let id;
try {
  const c = await b.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce",
  });
  await c.addCookies([
    { name: "cm_admin_session", value: q.cookie, url: base, httpOnly: true, sameSite: "Lax" },
  ]);
  const p = await c.newPage();
  await p.goto(base + "/admin/products");
  const panel = p
    .locator("details")
    .filter({ has: p.locator("summary").getByText("Magic Vote · Decide Magia", { exact: true }) });
  await panel.locator("summary").click();
  await panel.locator("article").first().waitFor();
  assert.equal(await panel.locator("article").count(), 3);
  const first = panel.locator("article").first();
  await first
    .getByLabel("Descriere RO", { exact: true })
    .fill("O propunere locală de verificare, fără publicare.");
  const save = p.waitForResponse(
    (r) => r.url().endsWith("/api/v1/admin/magic-vote") && r.request().method() === "PATCH",
  );
  await first.getByRole("button", { name: "Salvează propunerea" }).click();
  assert.equal((await save).status(), 200);
  await panel.screenshot({ path: out + "/admin-vote.png" });
  await p.setViewportSize({ width: 390, height: 900 });
  await panel.screenshot({ path: out + "/admin-vote-mobile.png" });
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
    false,
  );
  const anon = await b.newContext({
    viewport: { width: 390, height: 900 },
    reducedMotion: "reduce",
  });
  assert.equal((await anon.request.get(base + "/api/v1/admin/magic-vote")).status(), 401);
  id = randomUUID();
  const token = randomBytes(32).toString("hex"),
    iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", Buffer.from(q.key, "base64"), iv);
  cipher.setAAD(Buffer.from("order-gift:" + id));
  const dedication =
    "Pentru tine, o melodie care să-ți aducă un zâmbet. <script>window.giftInjected=true</script>";
  const body = Buffer.concat([
    cipher.update(JSON.stringify({ token, dedication })),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  db.prepare(
    "INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,subtotal_bani,total_bani,customer_name,customer_email,customer_phone_e164,payment_status,payment_method_requested) VALUES(?,?,?,?,'channel_website',0,0,'Cumpărător QA','buyer-private@example.test','+40712345678','paid','card')",
  ).run(id, "QA-GIFT-" + id, randomUUID(), randomUUID());
  db.prepare(
    "INSERT INTO order_gifts(order_id,public_token_hash,ciphertext,iv,expires_at) VALUES(?,?,?,?,?)",
  ).run(
    id,
    createHash("sha256").update(token).digest("hex"),
    body.toString("base64"),
    iv.toString("base64"),
    new Date(Date.now() + 86400000).toISOString(),
  );
  const g = await anon.newPage();
  await g.addInitScript(() => {
    localStorage.setItem(
      "cutiuta:cookie-consent:v1",
      JSON.stringify({
        necessary: true,
        experience: true,
        marketing: true,
        savedAt: new Date().toISOString(),
      }),
    );
  });
  const analytics = [];
  await g.route(
    /google-analytics|googletagmanager|tracker\.metricool|\/api\/v1\/growth\/events/,
    (r) => {
      analytics.push(r.request().url());
      return r.abort();
    },
  );
  const response = await g.goto(base + "/dar/" + token);
  assert.equal(response.status(), 200);
  assert.match(response.headers()["cache-control"], /no-store/);
  assert.match(response.headers()["x-robots-tag"], /noindex/);
  assert.equal(response.headers()["referrer-policy"], "no-referrer");
  await g.locator(".gift-digital blockquote").waitFor();
  assert.equal(await g.locator("blockquote").innerText(), dedication);
  assert.equal(await g.evaluate(() => window.giftInjected), undefined);
  assert.equal(await g.locator('.gift-digital svg[role="img"]').count(), 1);
  assert.equal(await g.locator(".gift-digital svg").count(), 2);
  assert.ok(!(await g.locator("body").innerText()).includes("buyer-private"));
  assert.equal(
    await g.locator("meta[name=robots]").getAttribute("content"),
    "noindex, nofollow, noarchive",
  );
  await g.waitForLoadState("networkidle");
  assert.deepEqual(analytics, []);
  await g.screenshot({ path: out + "/dedication-mobile.png", fullPage: true });
  const publicList = await (await g.request.get(base + "/sitemap.txt")).text();
  assert.ok(!publicList.includes("/dar/"));
  db.prepare("UPDATE order_gifts SET expires_at='2000-01-01' WHERE order_id=?").run(id);
  await g.reload();
  await g.waitForFunction(() =>
    document
      .querySelector(".gift-digital [role=status]")
      ?.textContent?.includes("nu este disponibilă"),
  );
  writeFileSync(
    out + "/admin-qr-results.json",
    JSON.stringify(
      {
        adminEdit: true,
        adminMobile: true,
        anonymousAdminDenied: true,
        privateDedicationRendered: true,
        scriptEscaped: true,
        qrRendered: true,
        noAnalyticsDespiteConsent: true,
        noindexNoStoreNoReferrer: true,
        expiredDenied: true,
        noRealOrdersOrEmails: true,
      },
      null,
      2,
    ),
  );
  console.log("Admin desktop/mobile and private QR checks passed; no production writes or emails.");
} finally {
  if (id) {
    db.prepare("DELETE FROM order_gifts WHERE order_id=?").run(id);
    db.prepare("DELETE FROM orders WHERE id=?").run(id);
  }
  db.exec(
    "DELETE FROM magic_vote_ballots;UPDATE magic_vote_candidates SET description_ro='',description_en='' WHERE status='draft'",
  );
  db.close();
  await b.close();
}
