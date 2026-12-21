import { chromium } from "playwright";

// Compare two disposable local builds. External requests (including analytics) are blocked.
const origins = process.argv.slice(2).map((value) => new URL(value));
if (
  origins.length !== 2 ||
  origins.some((url) => url.protocol !== "http:" || url.hostname !== "127.0.0.1")
) {
  throw new Error("Pass two local HTTP preview origins on 127.0.0.1.");
}
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
});
try {
  for (let run = 1; run <= 3; run++) {
    for (const origin of origins) {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        locale: "en-GB",
      });
      try {
        await context.route("**/*", (route) =>
          new URL(route.request().url()).origin === origin.origin
            ? route.continue()
            : route.abort(),
        );
        const page = await context.newPage();
        const session = await context.newCDPSession(page);
        await session.send("Network.enable");
        await session.send("Network.setCacheDisabled", { cacheDisabled: true });
        await session.send("Network.emulateNetworkConditions", {
          offline: false,
          latency: 150,
          downloadThroughput: 200000,
          uploadThroughput: 93750,
          connectionType: "cellular4g",
        });
        await session.send("Emulation.setCPUThrottlingRate", { rate: 4 });
        await page.addInitScript(() => {
          window.productMetrics = { lcp: [], cls: 0, long: [] };
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries())
              window.productMetrics.lcp.push({
                ms: entry.startTime,
                url: entry.url,
                node: entry.element?.tagName,
              });
          }).observe({ type: "largest-contentful-paint", buffered: true });
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries())
              if (!entry.hadRecentInput) window.productMetrics.cls += entry.value;
          }).observe({ type: "layout-shift", buffered: true });
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) window.productMetrics.long.push(entry.duration);
          }).observe({ type: "longtask", buffered: true });
        });
        const response = await page.goto(new URL("/en/music-box/pisicuta-si-luna", origin).href, {
          waitUntil: "domcontentloaded",
          timeout: 60000,
        });
        if (response?.status() !== 200) throw new Error("Local product page unavailable.");
        await page.waitForFunction(() => performance.now() >= 8500, null, { timeout: 20000 });
        const metrics = await page.evaluate(() => ({
          lcp: window.productMetrics.lcp.at(-1),
          cls: window.productMetrics.cls,
          longTaskBlockingMs: window.productMetrics.long.reduce(
            (sum, duration) => sum + Math.max(0, duration - 50),
            0,
          ),
          ttfb: Math.round(performance.getEntriesByType("navigation")[0].responseStart),
          resources: performance
            .getEntriesByType("resource")
            .filter(
              (entry) => entry.name.includes("/produse/kitten/") || entry.name.includes("three"),
            )
            .map((entry) => ({
              url: new URL(entry.name).pathname,
              start: Math.round(entry.startTime),
              end: Math.round(entry.responseEnd),
              bytes: entry.transferSize,
            })),
        }));
        console.log(JSON.stringify({ origin: origin.origin, run, ...metrics }));
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
