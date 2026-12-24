import { createServer } from "node:http";
import { Readable } from "node:stream";
import { rmSync, existsSync, mkdirSync, readdirSync, readFileSync, copyFileSync, statSync } from "node:fs";
import { resolve, join, relative, extname, isAbsolute } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

const origin = "http://127.0.0.1:9483";
const state = resolve(".qa-release", "miniflare");
mkdirSync(state, { recursive: true });
const fixture = resolve(".qa-release", "fixture.sqlite");
if (existsSync(fixture)) throw new Error("Run QA in a clean checkout.");
const db = new DatabaseSync(fixture);
const dir = resolve("cloudflare/d1/migrations");
const sql = readdirSync(dir).filter((file) => file.endsWith(".sql")).sort();
for (const f of sql.filter((name) => name < "0019")) db.exec(readFileSync(join(dir, f), "utf8"));
for (const f of ["0001_music_boxes.sql", "0002_vinted_catalog.sql", "0003_vinted_prices.sql"]) {
  db.exec(readFileSync(resolve("cloudflare/d1/seed", f), "utf8"));
}
for (const f of sql.filter((name) => name >= "0019")) db.exec(readFileSync(join(dir, f), "utf8"));
const samples = "('product_kitten','product_sunshine','product_halloween','product_falling_in_love','product_hp_keeper','product_got_winter')";
db.exec(`
  UPDATE product_variants SET inventory_policy='deny' WHERE product_id IN ${samples};
  UPDATE inventory_levels SET on_hand_quantity=8,reserved_quantity=0,safety_stock_quantity=0
  WHERE variant_id IN (SELECT id FROM product_variants WHERE product_id IN ${samples});`);
db.close();

const dirAssets = resolve("dist/client");
const contentTypes = {
  ".js":"application/javascript",".mjs":"application/javascript",".css":"text/css",
  ".xml":"application/xml",".txt":"text/plain",".json":"application/json",".html":"text/html",
  ".jpg":"image/jpeg",".jpeg":"image/jpeg",".png":"image/png",".gif":"image/gif",
  ".webp":"image/webp",".avif":"image/avif",".svg":"image/svg+xml",".woff2":"font/woff2",
};
const staticFile = (url) => {
  const file = resolve(dirAssets, "."+decodeURIComponent(new URL(url).pathname));
  const child = relative(dirAssets,file);
  return child && !child.startsWith("..") && !isAbsolute(child) && existsSync(file) && statSync(file).isFile() ? file : null;
};
function asset(request) {
  const file = staticFile(request.url);
  if (!file) return new Response("Not found",{status:404});
  return new Response(request.method==="HEAD"?null:readFileSync(file),{
    headers:{"content-type":contentTypes[extname(file)] || "application/octet-stream"},
  });
}
const moduleRoot = resolve("dist/server");
const config = convertV4MiniflareOptions({
  host:"127.0.0.1",port:9484,resourcePersistencePath:state,
  workers:[{
    name:"cutiuta-windows-qa",modulesRoot:moduleRoot,
    modules:[{type:"ESModule",path:join(moduleRoot,"index.js")},
      ...readdirSync(join(moduleRoot,"assets")).filter((file)=>file.endsWith(".js"))
        .map((file)=>({type:"ESModule",path:join(moduleRoot,"assets",file)}))],
    compatibilityDate:"2026-04-22",compatibilityFlags:["nodejs_compat"],
    bindings:{ APP_ENV:"local", PUBLIC_SITE_URL:origin, ADMIN_HOST_MODE:"compatible", ADMIN_ACCESS_MODE:"off" },
    d1Databases:{DB:"windows-qa"},kvNamespaces:{CACHE:"windows-qa"},r2Buckets:{MEDIA:"windows-qa"},
    serviceBindings:{ASSETS:asset},outboundService:()=>new Response("Outbound disabled",{status:503}),
  }],
});
let runtime=new Miniflare(config);
await (await runtime.getD1Database("DB")).prepare("SELECT 1").first();
await runtime.dispose();
const stateDir=join(state,"d1","miniflare-D1DatabaseObject");
const target=join(stateDir,readdirSync(stateDir).find((f)=>/^[a-f\d]{64}\.sqlite$/.test(f)));
for (const suffix of ["-wal","-shm"]) rmSync(target+suffix,{force:true});
copyFileSync(fixture,target);
runtime=new Miniflare(config);
await runtime.ready;
const catalog = await (await runtime.getD1Database("DB")).prepare("SELECT COUNT(*) AS count FROM products").first();
if (catalog.count < 6) throw new Error("Missing synthetic products in Miniflare");
console.log("Synthetic catalog items: " + catalog.count);
const server=createServer(async(req,res)=>{
  try{
    const url=origin+req.url;
    const r=staticFile(url)?asset(new Request(url,{method:req.method})):await runtime.dispatchFetch(url,{
      method:req.method,headers:req.headers,redirect:"manual",
      ...(["GET","HEAD"].includes(req.method)?{}:{body:Readable.toWeb(req),duplex:"half"}),
    });
    res.writeHead(r.status,Object.fromEntries(r.headers));
    if(r.body) Readable.fromWeb(r.body).pipe(res);
    else res.end();
  } catch(e) { console.error(e.message);res.writeHead(500).end("QA request failed"); }
});
server.listen(9483,"127.0.0.1",()=>console.log("Synthetic preview ready on Windows runner"));
