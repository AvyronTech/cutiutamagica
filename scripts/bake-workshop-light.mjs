import { build } from "esbuild";
import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";

// Bake the neutral studio locally so each buyer's GPU only samples the finished lighting.
const source = `
import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
window.bake = async function () {
  const renderer = new T.WebGLRenderer();
  const scene = new RoomEnvironment();
  const generator = new T.PMREMGenerator(renderer);
  const target = generator.fromScene(scene, 0.04, 0.1, 100, {size:64});
  const data = new Uint16Array(target.width * target.height * 4);
  await renderer.readRenderTargetPixelsAsync(target,0,0,target.width,target.height,data);
  if (!data.some(v => v !== 0 && v !== 15360)) throw Error("Empty studio lighting");
  const header = new Uint16Array([target.width,target.height]);
  const bytes = new Uint8Array(4+data.byteLength);
  bytes.set(new Uint8Array(header.buffer));
  bytes.set(new Uint8Array(data.buffer),4);
  let raw="";
  for(let offset=0;offset<bytes.length;offset+=8192)raw+=String.fromCharCode(...bytes.subarray(offset,offset+8192));
  target.dispose();generator.dispose();scene.dispose();renderer.dispose();
  return btoa(raw);
};`;
const bundle = await build({
  stdin: { contents: source, resolveDir: process.cwd() },
  bundle: true,
  format: "iife",
  write: false,
});
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const data = Buffer.from(await page.evaluate(() => window.bake()), "base64");
  const output = gzipSync(data, { level: 9 });
  await writeFile("public/atelier/studio-light.bin.gz", output);
  console.log(data.readUInt16LE(), data.readUInt16LE(2), output.length);
} finally {
  await browser.close();
}
