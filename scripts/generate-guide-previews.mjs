import { chromium } from "playwright";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
// Standard HTML/CSS social cards; approved workshop photography is reused unchanged.
const dir = await mkdtemp(join(tmpdir(), "cutiuta-guide-preview-"));
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
try {
  const page = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  for (const [file, heading, eyebrow, detail] of [
    [
      "cos.jpg",
      "Darurile tale,<br>împreună.",
      "MAGIC CART · CUTIUȚA MAGICĂ",
      "O melodie pentru tine. Una pentru cineva drag.",
    ],
    [
      "en-cart.jpg",
      "Your gifts,<br>all together.",
      "MAGIC CART · CUTIUȚA MAGICĂ",
      "One melody for you. One for someone dear.",
    ],
    [
      "ghid-cadouri-personalizate.jpg",
      "Un dar ales<br>cu sens.",
      "GHIDURI · CUTIUȚA MAGICĂ",
      "Buget · Emoție · Detalii de atelier",
    ],
    [
      "en-gift-guides.jpg",
      "A gift chosen<br>with meaning.",
      "GUIDES · CUTIUȚA MAGICĂ",
      "Budget · Feeling · Workshop details",
    ],
  ]) {
    const html = `<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;color:#fff0d3;font-family:Georgia,serif;background:#211e18 url("${pathToFileURL(resolve("public/scenes/catalog-atelier.webp"))}") center/cover}main{width:100%;height:100%;padding:68px;background:linear-gradient(90deg,#181c16f0,#181c16c9 48%,#181c1650);display:flex;flex-direction:column;justify-content:center}small{font:16px Arial;letter-spacing:4px;color:#d9b979}h1{font-size:76px;font-weight:400;line-height:1.04;margin:30px 0 24px}p{font:22px Arial;color:#eadac0}footer{font:17px Arial;letter-spacing:3px;margin-top:35px;color:#d9b979}</style><main><small>${eyebrow}</small><h1>${heading}</h1><p>${detail}</p><footer>cutiutamagica.eu</footer></main>`;
    await writeFile(join(dir, "card.html"), html);
    await page.goto(pathToFileURL(join(dir, "card.html")).href);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: resolve("public/partajare", file), type: "jpeg", quality: 90 });
    console.log("Generated", file);
  }
} finally {
  await b.close();
  await rm(dir, { recursive: true, force: true });
}
