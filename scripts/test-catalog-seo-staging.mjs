// Run after npm run build:production. Uses only synthetic D1 data and a local Worker.
import assert from "node:assert/strict";
import { copyFileSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

const temp = mkdtempSync(join(tmpdir(), "cm-catalog-seo-"));
const origin = "https://cutiutamagica.eu";
const pathname = "/produs-cutiuta-muzicala-falling-in-love";
const variant = "variant_falling_in_love_standard";
const sku = "CM-FALLING-IN-LOVE";
const fixtureFile = join(temp, "fixture.sqlite");
const state = join(temp, "state");
let runtime;

function createFixture() {
  const sql = new DatabaseSync(fixtureFile);
  try {
    sql.exec("PRAGMA foreign_keys=ON");
    const dir = "cloudflare/d1/migrations/";
    const migrations = readdirSync(dir)
      .filter((file) => file.endsWith(".sql"))
      .sort();
    for (const file of migrations.filter((file) => file < "0019"))
      sql.exec(readFileSync(dir + file, "utf8"));
    for (const file of [
      "0001_music_boxes.sql",
      "0002_vinted_catalog.sql",
      "0003_vinted_prices.sql",
    ])
      sql.exec(readFileSync("cloudflare/d1/seed/" + file, "utf8"));
    for (const file of migrations.filter((file) => file >= "0019"))
      sql.exec(readFileSync(dir + file, "utf8"));
    // Migration 0166 configures the same melody for both designs.
    assert.equal(
      sql
        .prepare(
          "SELECT melody_id FROM product_audio_config WHERE product_id='product_kitten' AND public_enabled=1",
        )
        .get()?.melody_id,
      "melody_cant_help_falling_in_love",
    );
    assert.equal(sql.prepare("PRAGMA foreign_key_check").all().length, 0);
  } finally {
    sql.close();
  }
}

const config = () =>
  convertV4MiniflareOptions({
    host: "127.0.0.1",
    resourcePersistencePath: state,
    workers: [
      {
        name: "catalog-seo-staging",
        modules: [
          { type: "ESModule", path: resolve("dist/server/index.js") },
          ...readdirSync("dist/server/assets")
            .filter((file) => file.endsWith(".js"))
            .map((file) => ({
              type: "ESModule",
              path: resolve("dist/server/assets", file),
            })),
        ],
        modulesRoot: resolve("dist/server"),
        compatibilityDate: "2026-04-22",
        compatibilityFlags: ["nodejs_compat"],
        // Emulate production cache policy in an isolated runtime; no production bindings or outbound traffic.
        bindings: {
          APP_ENV: "production",
          PUBLIC_SITE_URL: origin,
          ADMIN_HOST_MODE: "compatible",
          ADMIN_ACCESS_MODE: "off",
        },
        versionMetadata: "RELEASE_VERSION",
        d1Databases: { DB: "catalog-seo-local" },
        kvNamespaces: { CACHE: "catalog-seo-local" },
        r2Buckets: { MEDIA: "catalog-seo-local" },
        serviceBindings: {
          ASSETS: () => new Response("Asset not requested in SSR probe", { status: 404 }),
        },
        outboundService: () =>
          new Response("External network disabled for staging", { status: 503 }),
      },
    ],
  });

function productSchema(html) {
  return [...html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
    .map((match) => JSON.parse(match[1]))
    .find((node) => node["@type"] === "Product");
}

async function check(db, stock, price, inStock) {
  await db
    .prepare(
      "UPDATE inventory_levels SET on_hand_quantity=?,reserved_quantity=0,safety_stock_quantity=0 WHERE variant_id=?",
    )
    .bind(stock, variant)
    .run();
  await db
    .prepare("UPDATE price_list_items SET price_bani=? WHERE variant_id=?")
    .bind(price * 100, variant)
    .run();
  const request = () =>
    runtime.dispatchFetch(origin + pathname, { headers: { accept: "text/html" } });
  const first = await request();
  assert.equal(first.status, 200);
  const html = await first.text();
  const schema = productSchema(html);
  assert.equal(schema.sku, sku);
  assert.equal(schema.offers.price, String(price));
  assert.equal(schema.offers.priceCurrency, "RON");
  assert.equal(
    schema.offers.availability,
    `https://schema.org/${inStock ? "InStock" : "OutOfStock"}`,
  );
  assert(
    html.includes(inStock ? 'class="product-detail-price"' : "product-detail-price--unavailable"),
  );
  assert.equal(html.includes('class="product-add-button"'), inStock);
  assert.equal(first.headers.get("x-storefront-cache"), "MISS");
  let cached = false;
  for (let attempt = 0; attempt < 5; attempt++) {
    const response = await request();
    const cachedHtml = await response.text();
    if (response.headers.get("x-storefront-cache") === "HIT") {
      assert.deepEqual(productSchema(cachedHtml).offers, schema.offers);
      cached = true;
      break;
    }
    await new Promise((done) => setTimeout(done, 40));
  }
  assert(cached, "Expected a warmed edge document");
  const feed = await runtime.dispatchFetch(origin + "/google-products.xml");
  assert.equal(feed.status, 200);
  assert.equal(feed.headers.get("cache-control"), "no-store");
  const item = [...(await feed.text()).matchAll(/<item>([\s\S]*?)<\/item>/g)]
    .map((match) => match[1])
    .find((value) => value.includes(`<g:id>${sku}</g:id>`));
  assert(
    item?.includes(`<g:availability>${inStock ? "in_stock" : "out_of_stock"}</g:availability>`),
  );
  assert(item?.includes(`${price.toFixed(2)} RON`));
  assert(item?.includes(origin + pathname));
  console.log({
    stock,
    price,
    ssr: schema.offers.availability,
    cache: "MISS → HIT",
    feed: inStock ? "in_stock" : "out_of_stock",
  });
}

try {
  createFixture();
  runtime = new Miniflare(config());
  await (await runtime.getD1Database("DB")).prepare("SELECT 1").first();
  await runtime.dispose();
  runtime = undefined;
  const folder = join(state, "d1", "miniflare-D1DatabaseObject");
  const database = join(
    folder,
    readdirSync(folder).find((file) => /^[a-f\d]{64}\.sqlite$/.test(file)),
  );
  for (const suffix of ["-wal", "-shm"]) rmSync(database + suffix, { force: true });
  copyFileSync(fixtureFile, database);
  runtime = new Miniflare(config());
  const db = await runtime.getD1Database("DB");
  const retiredGuide = await runtime.dispatchFetch(origin + "/cadouri/craciun", {
    redirect: "manual",
  });
  assert.equal(retiredGuide.status, 301);
  assert.equal(retiredGuide.headers.get("location"), origin + "/cadouri");
  for (const path of [
    "/produse?sort=price",
    "/produse?page=2",
    "/asistent-cadouri?result=qa",
    "/en/gift-finder?result=qa",
  ]) {
    const page = await runtime.dispatchFetch(origin + path, { headers: { accept: "text/html" } });
    assert.equal(page.headers.get("x-robots-tag"), "noindex, follow");
    assert((await page.text()).includes('name="robots" content="noindex, follow"'));
  }
  for (const path of [
    "/produs-cutiuta-muzicala-pisicuta-si-luna",
    "/en/music-box/pisicuta-si-luna",
  ]) {
    const page = await runtime.dispatchFetch(origin + path, { headers: { accept: "text/html" } });
    const html = await page.text();
    const meta = html.match(/<meta name="description"[^>]+>/)?.[0];
    assert(meta?.includes("Help Falling in Love"));
    assert(meta.includes(path.startsWith("/en/") ? "cat lovers" : "iubitorii de pisici"));
    assert(!/cr[ăa]ciun|christmas/iu.test(html));
    const schema = productSchema(html);
    assert(!schema.inLanguage);
    assert(schema.mainEntityOfPage.inLanguage);
    assert(!/cr[ăa]ciun|christmas/iu.test([schema.keywords, schema.description, meta].join(" ")));
  }
  await check(db, 1, 119, true);
  await check(db, 0, 119, false);
  await check(db, 0, 117, false);
  await check(db, 1, 117, true);
  await db
    .prepare("UPDATE products SET storefront_state='out_of_stock' WHERE slug='falling-in-love'")
    .run();
  await db
    .prepare(
      "UPDATE channel_listings SET status='paused' WHERE variant_id=? AND channel_id='channel_website'",
    )
    .bind(variant)
    .run();
  await check(db, 1, 117, false);
  await db.prepare("UPDATE products SET status='archived' WHERE slug='falling-in-love'").run();
  assert.equal((await runtime.dispatchFetch(origin + pathname)).status, 404);
  const feed = await runtime.dispatchFetch(origin + "/google-products.xml");
  assert(!(await feed.text()).includes(sku));
  console.log("Retired: 404 and absent from Merchant XML.");
  for (const [path, alternate] of [
    ["/", "/en"],
    ["/en", "/"],
    ["/melodii", "/en/melodies"],
    ["/en/melodies", "/melodii"],
  ]) {
    const response = await runtime.dispatchFetch(origin + path + "?utm_source=qa");
    assert.equal(response.status, 200);
    assert(!response.headers.get("x-robots-tag")?.includes("noindex"));
    const html = await response.text();
    assert(
      html.includes(`rel="canonical" href="${origin + path}"`) ||
        html.includes(`href="${origin + path}" rel="canonical"`),
    );
    assert(html.includes(origin + alternate));
    if (path.includes("melod"))
      assert(
        html.includes("ItemList") &&
          html.includes("Help Falling in Love") &&
          html.includes("pisicuta-si-luna"),
      );
  }
  for (const path of ["/$", "/%24", "/cadouri/$ocazie", "/cadouri/%24ocazie"]) {
    const response = await runtime.dispatchFetch(origin + path, {
      redirect: "manual",
      headers: { accept: "text/html" },
    });
    assert.equal(response.status, 404);
    assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow");
    assert(!response.headers.has("location"));
  }
  const filtered = await runtime.dispatchFetch(origin + "/en/gift-finder?result=qa");
  assert.equal(filtered.headers.get("x-robots-tag"), "noindex, follow");
  const sitemap = (await (await runtime.dispatchFetch(origin + "/sitemap.txt")).text())
    .trim()
    .split("\n");
  for (const path of [
    "/melodii",
    "/en/melodies",
    "/jurnal",
    "/en/journal",
    "/asistent-cadouri",
    "/en/gift-finder",
  ])
    assert(sitemap.includes(origin + path));
  for (const path of [
    pathname,
    "/en/music-box/falling-in-love",
    "/cos",
    "/comanda",
    "/cont",
    "/auth",
  ])
    assert(!sitemap.includes(origin + path));
  const ro = await (await runtime.dispatchFetch(origin + "/cadouri-din-strainatate")).text();
  const en = await (await runtime.dispatchFetch(origin + "/en/send-a-gift-to-romania")).text();
  assert(ro.includes("termenul se confirmă la expediere"));
  assert(en.includes("timing is confirmed at dispatch"));
  console.log(
    "Canonical RO/EN, attribution, Gift Finder exclusion, melodies, sitemap and FAQ verified.",
  );
} finally {
  await runtime?.dispose();
  rmSync(temp, { recursive: true, force: true });
}
