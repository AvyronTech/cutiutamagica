import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";
const origin = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8088";
const output = process.env.CHAT_QA_OUTPUT || ".local-artifacts/compact-chat-header";
const config = process.env.CHAT_QA_PUBLIC_CONFIG
  ? JSON.parse(await readFile(process.env.CHAT_QA_PUBLIC_CONFIG, "utf8"))
  : null;
await mkdir(output, { recursive: true });
const rows = [];
for (const [name, width, engine, en] of [
  ["small-ro", 320, chromium, false],
  ["phone-ro", 390, chromium, false],
  ["small-en", 320, chromium, true],
  ["desktop", 1440, chromium, false],
  ["webkit-ro", 390, webkit, false],
  ["webkit-en", 320, webkit, true],
]) {
  const b = await engine.launch({
    executablePath:
      engine === webkit
        ? process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE
        : process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  });
  try {
    const p = await b.newPage({
      viewport: { width, height: 844 },
      locale: en ? "en-GB" : "ro-RO",
      reducedMotion: "reduce",
    });
    const errors = [],
      writes = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (r.method() !== "GET" && r.method() !== "HEAD") writes.push(r.url());
    });
    if (config) await p.route("**/api/v1/chat/config", (r) => r.fulfill({ json: config }));
    await p.addInitScript(() => {
      sessionStorage.setItem("cutiuta:language-visited", "1");
      sessionStorage.removeItem("cutiuta:chat-session:v1");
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
    await p.goto(origin + (en ? "/en/delivery" : "/livrare"));
    await p.locator(".page-story-loader").waitFor({ state: "hidden" });
    await p.locator(".chat-bubble").click();
    await p.locator(".chat-panel").waitFor();
    await p.evaluate(() => document.fonts.ready);
    const subtitle = p.locator(".chat-panel__subtitle[data-ai]");
    await subtitle.waitFor();
    assert.match(await subtitle.innerText(), en ? /Virtual assistant/i : /Asistent virtual/);
    const layout = await subtitle.evaluate((e) => {
      const text = [...e.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
      const range = document.createRange();
      range.selectNode(text);
      const rects = [...range.getClientRects()];
      const h = e.closest("header").getBoundingClientRect();
      return {
        lines: rects.length,
        visible: rects.every((r) => r.x >= h.x && r.right <= h.right),
        noOverflow: e.scrollWidth <= e.clientWidth + 1,
        whiteSpace: getComputedStyle(e).whiteSpace,
      };
    });
    assert.equal(layout.lines, 1);
    assert.ok(layout.visible && layout.noOverflow);
    assert.equal(layout.whiteSpace, "nowrap");
    assert.equal(await p.locator(".chat-panel__avatar .lucide-message-circle-more").count(), 1);
    assert.equal(await p.locator(".chat-panel header .lucide-sparkles").count(), 0);
    const panel = await p.locator(".chat-panel").boundingBox();
    assert.ok(panel.x >= 0 && panel.x + panel.width <= width + 1);
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
      false,
    );
    await p.screenshot({ path: `${output}/${name}.png` });
    assert.deepEqual(errors, []);
    assert.deepEqual(writes, [], "Only read-only requests when opening the assistant");
    rows.push({ name, width, en, ...layout });
    console.log("PASS", name);
  } finally {
    await b.close();
  }
}
await writeFile(output + "/results.json", JSON.stringify(rows, null, 2));
