import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";

const sourcePath = resolve("src/data/gift-guides.ts");
const outputPath = resolve("public/sitemap-guides.xml");
const source = ts.createSourceFile(
  sourcePath,
  readFileSync(sourcePath, "utf8"),
  ts.ScriptTarget.Latest,
  true,
);

function declaration(name, sourceFile = source) {
  for (const statement of sourceFile.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    const match = statement.declarationList.declarations.find(
      (item) => ts.isIdentifier(item.name) && item.name.text === name,
    );
    if (match) return match.initializer;
  }
  throw new Error(`Missing ${name} in gift guides`);
}

function stringProperty(object, name, sourceFile = source) {
  const property = object.properties.find(
    (item) => ts.isPropertyAssignment(item) && item.name.getText(sourceFile) === name,
  );
  if (
    !property ||
    !ts.isPropertyAssignment(property) ||
    !ts.isStringLiteral(property.initializer)
  ) {
    throw new Error(`Expected a string ${name} in gift guides`);
  }
  return property.initializer.text;
}

let guides = declaration("giftGuides");
while (guides && (ts.isSatisfiesExpression(guides) || ts.isAsExpression(guides))) {
  guides = guides.expression;
}
if (!guides || !ts.isArrayLiteralExpression(guides)) {
  throw new Error("Gift guide sitemap source has an unexpected shape");
}
function lastmod(name, sourceFile = source) {
  const value = declaration(name, sourceFile);
  if (!value || !ts.isStringLiteral(value) || !/^\d{4}-\d{2}-\d{2}$/.test(value.text)) {
    throw new Error(`${name} must be a YYYY-MM-DD date`);
  }
  return value.text;
}
const hubUpdated = lastmod("GIFT_HUB_UPDATED");
const guideUpdated = lastmod("DISCOVERY_UPDATED");

const slugs = guides.elements.map((guide) => {
  if (!ts.isObjectLiteralExpression(guide)) throw new Error("Expected a gift guide object");
  const slug = stringProperty(guide, "slug");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error(`Invalid guide slug: ${slug}`);
  return slug;
});
if (slugs.length === 0 || new Set(slugs).size !== slugs.length) {
  throw new Error("Gift guide slugs must be nonempty and unique");
}

const articleSourcePath = resolve("src/data/editorial-articles.ts");
const articleSource = ts.createSourceFile(
  articleSourcePath,
  readFileSync(articleSourcePath, "utf8"),
  ts.ScriptTarget.Latest,
  true,
);
let articles = declaration("editorialArticles", articleSource);
while (articles && (ts.isSatisfiesExpression(articles) || ts.isAsExpression(articles))) {
  articles = articles.expression;
}
if (!articles || !ts.isArrayLiteralExpression(articles)) {
  throw new Error("Editorial sitemap source has an unexpected shape");
}
const editorialUpdated = lastmod("EDITORIAL_PUBLISHED", articleSource);
const articleEntries = articles.elements.map((article) => {
  if (!ts.isObjectLiteralExpression(article)) throw new Error("Expected an editorial object");
  const slug = stringProperty(article, "slug", articleSource);
  const image = stringProperty(article, "image", articleSource);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !/^\/editorial\/[a-z0-9-]+$/.test(image)) {
    throw new Error(`Invalid editorial entry: ${slug}`);
  }
  return { path: `/articole/${slug}`, image: `${image}-1600.jpg` };
});
if (new Set(articleEntries.map(({ path }) => path)).size !== articleEntries.length) {
  throw new Error("Editorial slugs must be unique");
}
const paths = ["/cadouri", ...slugs.map((slug) => `/cadouri/${slug}`)];

const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
  ...paths.map(
    (path) =>
      `  <url><loc>https://cutiutamagica.eu${path}</loc><lastmod>${path === "/cadouri" ? hubUpdated : guideUpdated}</lastmod></url>`,
  ),
  ...articleEntries.map(
    ({ path, image }) =>
      `  <url><loc>https://cutiutamagica.eu${path}</loc><lastmod>${editorialUpdated}</lastmod><image:image><image:loc>https://cutiutamagica.eu${image}</image:loc></image:image></url>`,
  ),
  "</urlset>",
  "",
].join("\n");

if (process.argv.includes("--check")) {
  if (readFileSync(outputPath, "utf8") !== xml) {
    throw new Error("sitemap-guides.xml is out of date; run npm run seo:guides");
  }
} else {
  writeFileSync(outputPath, xml);
  console.log(`Generated sitemap-guides.xml with ${paths.length + articleEntries.length} URLs`);
}
