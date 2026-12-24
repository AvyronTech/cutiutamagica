import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, firefox, webkit, devices } from "playwright";

const origin = process.env.QA_ORIGIN || "http://127.0.0.1:9483";
const output = process.env.QA_OUTPUT || ".local-artifacts/device-matrix";
const live = new URL(origin).hostname === "cutiutamagica.eu";
assert.ok(live || new URL(origin).hostname === "127.0.0.1");
await mkdir(output, { recursive: true });

const use = process.env.QA_PROFILES?.split(",");
const profiles = [
  ["android-compact", chromium, { ...devices["Galaxy S9+"], viewport: { width: 320, height: 640 } }],
  ["android", chromium, devices["Pixel 7"]],
  ["iphone", webkit, devices["iPhone 13"]],
  ["iphone-landscape", webkit, devices["iPhone 13 landscape"]],
  ["ipad", webkit, devices["iPad Mini"]],
  ["desktop-narrow", chromium, { viewport: { width: 1024, height: 768 } }],
  ["desktop", chromium, { viewport: { width: 1440, height: 900 } }],
  ["desktop-wide", chromium, { viewport: { width: 1920, height: 1080 } }],
  ["firefox", firefox, { viewport: { width: 1366, height: 768 } }],
].filter(([name]) => !use || use.includes(name));

const pairs = [
  ["/", "/en"],
  ["/produse", "/en/music-boxes"],
  ["/produs-cutiuta-muzicala-pisicuta-si-luna", "/en/music-box/pisicuta-si-luna"],
  ["/produs-cutiuta-muzicala-falling-in-love", "/en/music-box/falling-in-love"],
  ["/melodii", "/en/melodies"],
  ["/personalizeaza", "/en/personalised-music-box"],
  ["/jurnal", "/en/journal"],
  ["/cadouri-corporate", "/en/corporate-gifts"],
  ["/livrare", "/en/delivery"],
  ["/cos", "/en/cart"],
  ["/cont", "/en/account"],
  ["/auth", "/auth"],
];
const result = [];
const failures = [];
for (const [profile, engine, input] of profiles) {
  const { defaultBrowserType: _browserType, ...device } = input;
  const executablePath = process.env[`PLAYWRIGHT_${engine.name().toUpperCase()}_EXECUTABLE`];
  const browser = await engine.launch({ executablePath });
  try {
    for (const [index, locale] of ["ro-RO", "en-GB"].entries()) {
      const context = await browser.newContext({ ...device, locale, reducedMotion: "reduce" });
      await context.route("**/*", (route) => {
        const request = route.request();
        const external = !request.url().startsWith(origin + "/");
        const media = request.resourceType() === "media";
        return external || media || !["GET", "HEAD"].includes(request.method())
          ? route.abort()
          : route.continue();
      });
      await context.addInitScript(() => {
        sessionStorage.setItem("cutiuta:language-visited", "1");
        sessionStorage.setItem("cutiuta:cinematic-intro:v3", "1");
        localStorage.setItem("cutiuta:cookie-consent:v1",JSON.stringify({
          necessary:true,experience:false,marketing:false,savedAt:new Date().toISOString(),
        }));
      });
      try {
        for (const pair of pairs) {
          const path = pair[index];
          const page = await context.newPage();
          const errors = [];
          const failedScripts = [];
          page.on("pageerror", (e) => errors.push(e.message));
          page.on("response", (response) => {
            if (response.status() >= 400 && response.request().resourceType() === "script") {
              failedScripts.push(new URL(response.url()).pathname);
            }
          });
          try {
            const response = await page.goto(origin+path,{waitUntil:"domcontentloaded"});
            assert.equal(response.status(),200);
            await page.waitForLoadState("networkidle",{timeout:12000});
            await page.evaluate(() => document.fonts.ready);
            const layout = await page.evaluate(() => ({
              title:document.title,
              lang:document.documentElement.lang,
              overflow:document.documentElement.scrollWidth-innerWidth,
              x:innerWidth,
              y:innerHeight,
              canonicals:document.querySelectorAll('link[rel="canonical"]').length,
              noindex:document.querySelector('meta[name="robots"]')?.content?.includes("noindex") || false,
              brokenHero:[...document.querySelectorAll("main img")].some(i=>i.complete&&i.naturalWidth===0&&i.getBoundingClientRect().top>=0&&i.getBoundingClientRect().top<innerHeight),
            }));
            assert.ok(layout.title, "document title");
            assert.ok(layout.overflow <= 1,`horizontal overflow: ${layout.overflow}px`);
            assert.equal(layout.lang,path==="/auth"?"ro":index===1?"en":"ro");
            if(["/auth","/cont","/en/account","/cos","/en/cart"].includes(path)) assert.ok(layout.noindex,"private route must be noindex");
            else assert.equal(layout.canonicals,1);
            // Preview fixtures can omit R2 media. Live media is checked by the full SEO audit.
            if(live) assert.equal(layout.brokenHero,false,"image failed in initial viewport");
            assert.deepEqual(errors,[]);
            assert.deepEqual(failedScripts,[]);
            if([pair===pairs[0],pair===pairs[2]].some(Boolean)){
              await page.screenshot({path:`${output}/${profile}-${index===0?"ro":"en"}-${pair===pairs[0]?"home":"product"}.png`});
            }
            result.push({profile,path,locale,engine:engine.name(),version:browser.version(),layout});
          } catch(error) {
            failures.push({profile,path,locale,message:error.message,errors,failedScripts});
          } finally {
            await page.close();
          }
        }
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
  console.log(profile,result.filter(r=>r.profile===profile).length+" passes",failures.filter(r=>r.profile===profile).length+" findings");
}
await writeFile(output+"/matrix.json",JSON.stringify({platform:process.platform,result,failures},null,2));
console.log(JSON.stringify({platform:process.platform,checks:result.length,failures}));
if(failures.length) process.exitCode=1;
