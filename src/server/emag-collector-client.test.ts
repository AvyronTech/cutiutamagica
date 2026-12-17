import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// A real subprocess executes the shipped collector with an entirely synthetic network.
function runCollector(mode: "ok" | "temporary" | "review") {
  const dir = mkdtempSync(join(tmpdir(), "cm-collector-test-"));
  const state = join(dir, "cursor.json");
  const mock = `let lastProviderCall=0;globalThis.fetch=async (url,init)=>{
    const u=new URL(url), body=JSON.parse(init.body);
    if(u.hostname==='marketplace-api.emag.ro') {
      if(lastProviderCall && Date.now()-lastProviderCall<375) throw new Error('Provider request burst exceeds the safe rate');
      lastProviderCall=Date.now();
      if(init.method!=='POST'||!['/api-3/order/read','/api-3/order/attachments/read'].includes(u.pathname)) throw new Error('Unexpected provider write');
      if(u.pathname.endsWith('attachments/read') && (body.order_mkt_id!==2221 || body.order_id!=null || body.order_type!==3)) throw new Error('Unscoped attachment request');
      return Response.json({isError:false,results:u.pathname.endsWith('order/read')?[{id:2221}]:[
        {order_mkt_id:2221,order_type:3,attachments:[{type:13,id:7}]},
        {order_mkt_id:999,order_type:3,attachments:[{type:1,id:8}]}
      ]});
    }
    if(u.hostname!=='cutiutamagica.eu'||u.pathname!=='/api/v1/admin/marketplace-fiscal/emag-collector'||init.headers.origin!=='https://cutiutamagica.eu'||init.headers['x-emag-signature'].length!==64||body.orders.length!==1) throw new Error('Invalid signed destination');
    if(JSON.stringify(body.orders[0].attachments)!==JSON.stringify([{type:13,id:7,order_id:2221}])) throw new Error('Foreign or incorrectly grouped document');
    return Response.json({data:{recordsFailed:${mode === "ok" ? 0 : 1},results:[${mode === "temporary" ? "{error:'EMAG_IMPORT_REVIEW'}" : mode === "review" ? "{error:'EMAG_FINANCIAL_REVIEW'}" : "{}"}]}});
  };`;
  const prefix = "data:text/javascript;base64," + Buffer.from(mock).toString("base64");
  let failed = false;
  try {
    execFileSync(process.execPath, ["--import", prefix, resolve("scripts/emag-collector.mjs")], {
      env: {
        ...process.env,
        EMAG_API_CREDENTIALS: JSON.stringify({
          username: "test@example.test",
          password: "synthetic-only",
        }),
        EMAG_COLLECTOR_SECRET: "synthetic-collector-signing-secret-for-tests",
        EMAG_COLLECTOR_STATE_FILE: state,
      },
      stdio: "pipe",
    });
  } catch {
    failed = true;
  }
  const saved = existsSync(state) ? JSON.parse(readFileSync(state, "utf8")) : null;
  rmSync(dir, { recursive: true, force: true });
  return { failed, saved };
}
describe("outbound eMAG collector client", () => {
  it("uses only read APIs and advances its non-personal cursor after a confirmed import", () => {
    const result = runCollector("ok");
    expect(result.failed).toBe(false);
    expect(result.saved.page).toBe(1);
    expect(Object.keys(result.saved).sort()).toEqual(["after", "page"]);
  });
  it("retains the cursor on a temporary backend failure for an idempotent retry", () => {
    expect(runCollector("temporary")).toEqual({ failed: true, saved: null });
  });
  it("leaves permanent review issues visible without blocking later orders or retrying them forever", () => {
    const result = runCollector("review");
    expect(result.failed).toBe(false);
    expect(result.saved.page).toBe(1);
  });
});
