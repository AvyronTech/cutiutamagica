import assert from "node:assert/strict";
const origin = process.env.QA_ORIGIN || "https://cutiutamagica.eu";
let checks = 0;
for (const path of ["/offline.html", "/offline", "/offline-en.html", "/offline-en"]) {
  const r = await fetch(origin + path);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("x-robots-tag"), "noindex, nofollow", path);
  assert.ok(r.headers.get("content-security-policy")?.includes("default-src 'none'"), path);
  assert.equal(r.headers.get("referrer-policy"), "no-referrer");
  assert.ok((await r.text()).includes('content="noindex, nofollow"'));
  checks++;
}
for (const path of ["/pagina-de-verificare-inexistenta", "/en/missing-recovery-check"]) {
  for (const method of ["GET", "HEAD"]) {
    const r = await fetch(origin + path, { method, headers: { accept: "text/html" } });
    assert.equal(r.status, 404);
    assert.equal(r.headers.get("x-robots-tag"), "noindex, nofollow");
    assert.equal(r.headers.get("cache-control"), "private, no-store");
    assert.ok(r.headers.get("content-security-policy")?.includes("default-src 'none'"));
    const html = await r.text();
    if (method === "HEAD") assert.equal(html, "");
    else {
      assert.ok(html.includes(path.startsWith("/en/") ? '<html lang="en">' : '<html lang="ro">'));
      assert.ok(!html.includes("<script"));
    }
    checks++;
  }
}
const robots = await fetch(origin + "/robots.txt");
const text = await robots.text();
assert.equal(robots.status, 200);
assert.ok(text.includes("Content-Signal: search=yes,ai-input=yes,ai-train=no,use=reference"));
assert.ok(text.includes("Sitemap: https://cutiutamagica.eu/sitemap-index.xml"));
assert.ok(!text.includes("BEGIN Cloudflare Managed"), "a single repository-owned robots document");
checks++;
const api = await fetch(origin + "/api/v1/nonexistent-recovery-check", {
  headers: { accept: "text/html" },
});
assert.equal(api.status, 404);
assert.ok(api.headers.get("content-type")?.includes("application/json"));
assert.ok(api.headers.get("cache-control")?.includes("no-store"));
checks++;
console.log(JSON.stringify({ origin, checks, problems: [] }, null, 2));
