import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { chromium } from "playwright";

const base = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8088";
const output = process.env.MENU_PREFERENCES_OUTPUT || ".local-artifacts/user-menu-preferences";
const state = process.env.MENU_QA_STATE;
assert.equal(new URL(base).hostname, "127.0.0.1", "Only disposable local preview authorized");
assert.ok(
  state &&
    [resolve(tmpdir()), "/tmp", "/private/tmp"].some((root) =>
      resolve(state).startsWith(join(root, "cutiuta-security-menu-")),
    ),
  "Explicit disposable menu state required",
);
await mkdir(output, { recursive: true });
const results = [];
for (const kind of ["customer", "admin", "both", "invalid"]) {
  const adminToken = randomBytes(32).toString("hex"),
    customerToken = randomBytes(32).toString("hex");
  const id = "menu-qa-" + randomUUID();
  const adminHash = createHash("sha256").update(adminToken).digest("base64");
  const customerHash = createHash("sha256").update(customerToken).digest("hex");
  const sql = `INSERT INTO admin_users(id,external_subject,email,display_name,status,onboarding_status) VALUES('${id}','${id}','${id}@example.test','Administrator local','active','complete');
  INSERT INTO admin_password_credentials(admin_user_id,password_hash,password_salt,algorithm,iterations,must_change_password) SELECT '${id}',password_hash,password_salt,algorithm,iterations,0 FROM admin_password_credentials LIMIT 1;
  INSERT INTO admin_user_roles(admin_user_id,role_id) VALUES('${id}','role_owner');
  INSERT INTO admin_sessions(id,admin_user_id,token_hash,password_version,expires_at,idle_expires_at) SELECT '${randomUUID()}','${id}','${adminHash}',password_version,datetime('now','+30 minutes'),datetime('now','+15 minutes') FROM admin_password_credentials WHERE admin_user_id='${id}';
  INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt) VALUES('${id}','${id}@example.test','Client local','unusable-fixture','unusable-fixture');
  INSERT INTO review_sessions(token_hash,account_id,expires_at) VALUES('${customerHash}','${id}',unixepoch()+1800);`;
  const file = join(state, "menu-fixture.sql");
  await writeFile(file, sql, { mode: 0o600 });
  try {
    execFileSync(
      process.execPath,
      [
        "node_modules/wrangler/bin/wrangler.js",
        "d1",
        "execute",
        "DB",
        "--local",
        "--persist-to",
        state,
        "--file",
        file,
      ],
      { stdio: "pipe" },
    );
  } finally {
    await unlink(file);
  }
  const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
  try {
    const context = await b.newContext({
      viewport: { width: 390, height: 900 },
      locale: "ro-RO",
      reducedMotion: "reduce",
    });
    const cookies = [];
    if (["admin", "both", "invalid"].includes(kind))
      cookies.push({
        name: "cm_admin_session",
        value: kind === "invalid" ? "invalid" : adminToken,
        url: base,
        httpOnly: true,
        sameSite: "Strict",
      });
    if (["customer", "both"].includes(kind))
      cookies.push({
        name: "cm_reviewer",
        value: customerToken,
        url: base,
        httpOnly: true,
        sameSite: "Lax",
      });
    await context.addCookies(cookies);
    const p = await context.newPage();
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
    await p.goto(base + "/produse");
    await p.locator(".page-story-loader").waitFor({ state: "hidden" });
    const adminResponse = p.waitForResponse(
      (r) => r.url().includes("/_serverFn/") && r.request().method() === "GET",
    );
    await p.getByRole("button", { name: "Meniu utilizator", exact: true }).click();
    const response = await adminResponse;
    assert.match(
      response.headers()["cache-control"],
      /no-store/,
      "Menu identity must not be cached publicly",
    );
    const identity = await response.text();
    assert.doesNotMatch(identity, /@example\.test|sessionId|permissions|token_hash/);
    if (kind === "invalid") {
      assert.equal(await p.locator(".atelier-menu-logout").count(), 0);
    } else {
      const logout = p.getByRole("button", { name: "Deconectare", exact: true });
      await logout.waitFor();
      const inset = await logout.evaluate((button) => {
        const cover = button.closest(".atelier-menu-cover");
        return (
          cover.getBoundingClientRect().right -
          button.getBoundingClientRect().right -
          Number.parseFloat(getComputedStyle(cover).paddingRight)
        );
      });
      assert.ok(Math.abs(inset) < 2, "Sign out aligns with the right edge of the menu cover");
      const cover = await p.locator(".atelier-menu-cover").innerText();
      assert.match(
        cover,
        kind === "admin" ? /Bun venit, Administrator local/ : /Bun venit, Client local/,
      );
      assert.equal(await p.locator(".atelier-menu-preferences > button").count(), 3);
      if (kind === "customer" || kind === "both") {
        const menu = p.locator(".atelier-menu-panel");
        const workshop = menu.locator(".atelier-menu-personalize");
        assert.ok(
          await workshop.evaluate((link) =>
            link.nextElementSibling?.classList.contains("atelier-menu-journal"),
          ),
        );
        const preferences = menu.locator(".atelier-menu-preferences");
        const visibleInside = () =>
          preferences.evaluate((node) => {
            const viewport = node.closest("nav").getBoundingClientRect();
            const row = node.getBoundingClientRect();
            return row.top < viewport.bottom && row.bottom > viewport.top;
          });
        assert.equal(await visibleInside(), false);
        await menu.evaluate((panel) => {
          panel.scrollTop = panel.scrollHeight;
        });
        assert.equal(await visibleInside(), true);
        await menu.evaluate((panel) => {
          panel.scrollTop = 0;
        });
      }
      await p.screenshot({ path: `${output}/${kind}-menu.png` });
      if (kind === "customer") {
        await p.route("**/api/v1/reviewer/logout", (route) =>
          route.fulfill({
            status: 503,
            contentType: "application/json",
            body: '{"error":"local failure fixture"}',
          }),
        );
        await logout.click();
        await p.getByRole("alert").filter({ hasText: "Deconectarea nu a reușit" }).waitFor();
        await p.unroute("**/api/v1/reviewer/logout");
      }
      await Promise.all([p.waitForEvent("load"), logout.click()]);
      await p.getByRole("button", { name: "Meniu utilizator", exact: true }).click();
      await p.waitForTimeout(300);
      assert.equal(await p.locator(".atelier-menu-logout").count(), 0);
      assert.equal((await context.request.get(base + "/api/v1/reviewer")).status(), 200);
      const reviewer = await (await context.request.get(base + "/api/v1/reviewer")).json();
      assert.equal(reviewer.data, null);
      assert.equal((await context.request.get(base + "/api/v1/admin/security")).status(), 401);
    }
    assert.deepEqual(errors, []);
    results.push({ kind, success: true });
    console.log("PASS local menu logout", kind);
  } finally {
    await b.close();
  }
}
await writeFile(`${output}/logout-results.json`, JSON.stringify(results, null, 2));
