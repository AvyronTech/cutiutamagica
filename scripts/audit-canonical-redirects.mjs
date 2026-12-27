import assert from "node:assert/strict";

// Read-only production check: edge redirects also cover assets that bypass the Worker.
const canonical = "https://cutiutamagica.eu";
const expectedSchema = process.env.CM_RELEASE_SCHEMA;
const healthResponse = await fetch(canonical + "/api/v1/health", {
  redirect: "error",
  signal: AbortSignal.timeout(20000),
});
assert.equal(healthResponse.status, 200);
const health = await healthResponse.json();
assert.equal(health.status, "ok");
assert.equal(health.environment, "production");
if (expectedSchema) assert.equal(health.schemaVersion, expectedSchema);

let redirects = 0;
for (const source of [
  "http://cutiutamagica.eu",
  "http://www.cutiutamagica.eu",
  "https://www.cutiutamagica.eu",
]) {
  for (const path of [
    "/",
    "/produse",
    "/en/music-boxes",
    "/sitemap-index.xml",
    "/sitemap.xml",
    "/robots.txt",
    "/scenes/landing-hero-atelier-mobile-v2.avif",
    "/produse?utm_source=redirect&x=1",
  ]) {
    const response = await fetch(source + path, {
      redirect: "manual",
      signal: AbortSignal.timeout(20000),
    });
    assert.equal(response.status, 301, source + path);
    assert.equal(response.headers.get("location"), canonical + path);
    redirects++;
  }
}
let sitemapChecks = 0;
const userAgents = [
  "Googlebot/2.1 (+http://www.google.com/bot.html)",
  "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
  "CutiutaMagica-SEO-Audit/1.0",
  "Mozilla/5.0 (compatible; OAI-SearchBot/1.4; +https://openai.com/searchbot)",
];
for (const agent of userAgents) {
  for (const path of ["/sitemap-index.xml", "/sitemap.xml", "/sitemap-products.xml"]) {
    for (const method of ["GET", "HEAD"]) {
      const response = await fetch(canonical + path, {
        method,
        redirect: "error",
        headers: { "User-Agent": agent },
        signal: AbortSignal.timeout(20000),
      });
      assert.equal(response.status, 200, `${method} ${path} (${agent})`);
      assert.ok(response.headers.get("content-type")?.includes("xml"));
      assert.equal(response.headers.get("cf-mitigated"), null);
      if (method === "GET") {
        const xml = await response.text();
        assert.ok(xml.includes(path !== "/sitemap-products.xml" ? "</sitemapindex>" : "</urlset>"));
      }
      sitemapChecks++;
    }
  }
}
const workshop = await fetch(canonical + "/api/v1/admin/workshop", {
  redirect: "error",
  signal: AbortSignal.timeout(20000),
});
assert.ok([401, 403].includes(workshop.status));
assert.match(workshop.headers.get("cache-control") ?? "", /\bno-store\b/);
console.log(
  JSON.stringify(
    { schema: health.schemaVersion, redirects, sitemapChecks, adminAccess: workshop.status },
    null,
    2,
  ),
);
