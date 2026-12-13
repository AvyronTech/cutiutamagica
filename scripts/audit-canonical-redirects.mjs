import assert from "node:assert/strict";

// Read-only production check: edge redirects also cover assets that bypass the Worker.
const canonical = "https://cutiutamagica.eu";
let redirects = 0;
let managedRobots = 0;
for (const source of [
  "http://cutiutamagica.eu",
  "http://www.cutiutamagica.eu",
  "https://www.cutiutamagica.eu",
]) {
  for (const path of [
    "/",
    "/produse",
    "/en/music-boxes",
    "/sitemap.xml",
    "/robots.txt",
    "/scenes/landing-hero-atelier-mobile-v2.avif",
    "/produse?utm_source=redirect&x=1",
  ]) {
    const response = await fetch(source + path, {
      redirect: "manual",
      signal: AbortSignal.timeout(20000),
    });
    if (path === "/robots.txt") {
      // Cloudflare Managed robots must receive a real document, not a redirect body.
      assert.equal(response.status, 200);
      assert.ok((await response.text()).includes("Sitemap: " + canonical + "/sitemap.xml"));
      assert.equal(response.headers.get("location"), null);
      managedRobots++;
    } else {
      assert.equal(response.status, 308, source + path);
      assert.equal(response.headers.get("location"), canonical + path);
      redirects++;
    }
  }
}
for (const agent of [
  "Googlebot/2.1 (+http://www.google.com/bot.html)",
  "CutiutaMagica-SEO-Audit/1.0",
]) {
  for (const method of ["GET", "HEAD"]) {
    const response = await fetch(canonical + "/sitemap.xml", {
      method,
      headers: { "User-Agent": agent },
      signal: AbortSignal.timeout(20000),
    });
    assert.equal(response.status, 200);
    assert.ok(response.headers.get("content-type")?.includes("xml"));
  }
}
console.log(
  JSON.stringify({ redirects, managedRobots, sitemapMethodAgentChecks: 4, problems: [] }, null, 2),
);
