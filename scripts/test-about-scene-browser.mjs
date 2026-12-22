import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
const base = process.env.STOREFRONT_PREVIEW || "http://127.0.0.1:8088";
const output = process.env.STOREFRONT_CONTROLS_OUTPUT || ".local-artifacts/about-scene";
await mkdir(output, { recursive: true });
const rows = [];
// Optional read-only public playlist for a local D1 fixture without media.
// Real audio URLs are preserved; playback is not mocked.
const audioOrigin = process.env.STORY_SCENE_PUBLIC_ORIGIN;
let publicScene;
if (audioOrigin) {
  const response = await fetch(new URL("/api/v1/story/scene", audioOrigin));
  assert.ok(response.ok);
  publicScene = await response.json();
  for (const track of [publicScene.data.audio, ...(publicScene.data.playlist ?? [])])
    if (track) track.url = new URL(track.url, audioOrigin).href;
}
for (const [width, engine, reduced] of [
  [1440, chromium, false],
  [390, chromium, false],
  [320, chromium, true],
  [390, webkit, true],
]) {
  const b = await engine.launch({
    executablePath:
      engine === webkit
        ? process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE
        : process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    args: engine === chromium ? ["--enable-unsafe-swiftshader"] : [],
  });
  const p = await b.newPage({
    viewport: { width, height: 900 },
    locale: "ro-RO",
    reducedMotion: reduced ? "reduce" : "no-preference",
  });
  p.setDefaultTimeout(20000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  if (publicScene)
    await p.route("**/api/v1/story/scene", (route) => route.fulfill({ json: publicScene }));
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
  await p.goto(base + "/despre-cutiuta");
  await p.waitForFunction(() => !!document.body.dataset.storeWidgetMode);
  await p.evaluate(() => {
    const e = document.querySelector("#constructie");
    window.scrollTo({ top: scrollY + e.getBoundingClientRect().top + 100, behavior: "instant" });
  });
  await p.waitForTimeout(1000);
  assert.equal(await p.locator("#constructie").getAttribute("data-model"), "universal");
  assert.equal(await p.locator("#constructie select").count(), 0);
  assert.ok(!(await p.locator("#constructie").innerText()).includes("Pisicuța și luna"));
  if (reduced)
    await p.locator(".assembly-copy").evaluate((e) => {
      e.scrollTop = e.scrollHeight;
    });
  const last = p.getByRole("button", { name: "Etapa 5: Emoția", exact: true });
  const box = await last.boundingBox();
  assert.ok(box && box.y >= 0 && box.y + box.height < 900);
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  assert.ok(
    await last.evaluate(
      (e, point) => e.contains(document.elementFromPoint(point.x, point.y)),
      point,
    ),
    "Chapter control is covered",
  );
  await p.mouse.click(point.x, point.y);
  const play = p.locator(".assembly-play");
  await play.waitFor();
  await p.waitForFunction(() => document.querySelector("#constructie").dataset.stage === "4");
  if (reduced) {
    const photo = p.locator(".assembly-photo");
    await photo.waitFor();
    assert.ok((await photo.getAttribute("src")).endsWith("universal-stage-v2-5.webp"));
    await p.waitForFunction(() => document.querySelector(".assembly-photo")?.naturalWidth > 0);
  } else if (await p.locator(".assembly-canvas canvas").count()) {
    const lid = p.locator(".assembly-lid-button");
    await lid.waitFor();
    // Let the scroll-driven closing/reopening sequence settle before testing the manual override.
    await p.waitForTimeout(800);
    const initial = await lid.innerText();
    const toggled = initial === "Închide capacul" ? "Deschide capacul" : "Închide capacul";
    await lid.click();
    await p.getByRole("button", { name: toggled, exact: true }).waitFor();
    await lid.click();
    await p.getByRole("button", { name: initial, exact: true }).waitFor();
  }
  await play.scrollIntoViewIfNeeded();
  await p.locator(".assembly-play:not([disabled])").waitFor();
  await play.click();
  await p.waitForFunction(() =>
    document.querySelector(".assembly-audio-status")?.textContent.includes("Melodia se aude."),
  );
  assert.equal(await play.getAttribute("aria-pressed"), "true");
  await play.click();
  assert.equal(await play.getAttribute("aria-pressed"), "false");
  assert.equal(await p.locator("a[download]").count(), 0);
  assert.deepEqual(errors, []);
  await p.screenshot({
    path: output + "/about-" + width + "-" + engine.name() + "-" + reduced + ".png",
    fullPage: false,
  });
  rows.push({
    width,
    engine: engine.name(),
    reduced,
    canvas: await p.locator(".assembly-canvas canvas").count(),
    playPause: true,
    errors,
  });
  await b.close();
}
await writeFile(output + "/about.json", JSON.stringify(rows, null, 2));
console.log("PASS", rows.length, "about scene/audio cases");
