import { readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

// Bundle only the shared, catalog-independent sitemap generator. This preserves a single
// source of truth for both static discovery files and the catalog-backed Worker sitemap.
const { outputFiles } = await build({
  stdin: {
    contents:
      'export { renderCoreSitemap, renderGuideSitemap, renderSitemapIndex } from "./src/lib/seo-sitemap.ts";',
    resolveDir: process.cwd(),
    loader: "ts",
  },
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
  logLevel: "silent",
});
const { renderCoreSitemap, renderGuideSitemap, renderSitemapIndex } = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString("base64")}`
);
for (const [file, xml] of [
  ["public/sitemap-index.xml", renderSitemapIndex()],
  ["public/sitemap.xml", renderSitemapIndex()],
  ["public/sitemap-core.xml", renderCoreSitemap()],
  ["public/sitemap-guides.xml", renderGuideSitemap()],
]) {
  const content = xml + "\n";
  if (process.argv.includes("--check")) {
    if (readFileSync(file, "utf8") !== content) throw new Error(`${file} is out of date`);
  } else {
    writeFileSync(file, content);
    const index = xml.includes("<sitemapindex ");
    const count = xml.match(index ? /<sitemap>/g : /<url>/g)?.length ?? 0;
    console.log(`Generated ${file} with ${count} ${index ? "sitemaps" : "URLs"}`);
  }
}
