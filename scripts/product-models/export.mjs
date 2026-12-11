/** Local-only GLB authoring. Run rectify.py first. No upload or publication. */
import { build } from "esbuild";
import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";
import http from "node:http";
import { createHash } from "node:crypto";
const root = path.resolve(".local-artifacts/product-models");
await build({
  entryPoints: ["scripts/product-models/build.ts"],
  outfile: path.join(root, "build.js"),
  bundle: true,
  format: "esm",
  platform: "browser",
});
const server = http.createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, "http://localhost").pathname;
    if (pathname === "/") {
      res.setHeader("content-type", "text/html");
      res.end("<!doctype html><meta charset=utf-8><title>Local GLB authoring</title>");
      return;
    }
    const file = path.resolve(root, "." + decodeURIComponent(pathname));
    if (!file.startsWith(root + path.sep)) {
      res.writeHead(403).end();
      return;
    }
    const data = await fs.readFile(file);
    res.setHeader(
      "content-type",
      file.endsWith(".js")
        ? "text/javascript"
        : file.endsWith(".jpg")
          ? "image/jpeg"
          : "application/octet-stream",
    );
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  browser = await chromium.launch(
    process.env.CM_CHROMIUM_PATH ? { executablePath: process.env.CM_CHROMIUM_PATH } : {},
  );
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const manifest = JSON.parse(await fs.readFile(path.join(root, "manifest.json"), "utf8"));
  await fs.mkdir(path.join(root, "export"), { recursive: true });
  for (const [slug, ref] of Object.entries(manifest)) {
    if (!/^[a-z-]+$/.test(slug)) throw Error("Invalid catalog slug");
    const base64 = await page.evaluate(async (reference) => {
      const { build } = await import("/build.js");
      return build(reference);
    }, ref);
    const bytes = Buffer.from(base64, "base64");
    const file = path.join(root, "export", slug + ".glb");
    await fs.writeFile(file, bytes);
    ref.asset = {
      file: path.relative(process.cwd(), file),
      size: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    };
    console.log(slug, bytes.length);
  }
  await fs.writeFile(path.join(root, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
