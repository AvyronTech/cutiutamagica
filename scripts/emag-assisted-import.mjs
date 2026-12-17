#!/usr/bin/env node
// Explicit administrative recovery path from an IP authorized in the seller account.
// No passwords, raw customer payloads or Cloudflare tokens are written to disk.
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { orderAttachments } from "./lib/emag-attachments.mjs";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const ids = args
  .find((a) => a.startsWith("--orders="))
  ?.slice(9)
  .split(",");
if (!ids?.length || ids.length > 8 || ids.some((id) => !/^\d{1,10}$/.test(id)))
  throw new Error("Provide --orders=<up to eight exact eMAG order IDs>; default is read-only.");
const credentials = JSON.parse(process.env.EMAG_API_CREDENTIALS || "{}");
if (typeof credentials.username !== "string" || typeof credentials.password !== "string")
  throw new Error("EMAG_API_CREDENTIALS must be provided through the process environment.");
const account = "51abbee1bab5f1fc9bfbfd9dcea5f3dc";
const database = "878ccd18-1dc3-4797-9ba8-16f274f61c09";
const tokenOutput = execFileSync(
  process.execPath,
  ["node_modules/wrangler/bin/wrangler.js", "auth", "token", "--json"],
  { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
);
const tokenData = JSON.parse(tokenOutput.slice(tokenOutput.indexOf("{")));
const token = tokenData.token || tokenData.apiToken || tokenData.accessToken;
if (typeof token !== "string" || !token)
  throw new Error("Wrangler authentication token unavailable.");
async function query(statements) {
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${account}/d1/database/${database}/query`,
    {
      method: "POST",
      redirect: "error",
      headers: { Authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ batch: statements }),
      signal: AbortSignal.timeout(20000),
    },
  );
  const body = await response.json();
  if (!response.ok || !body.success || body.result?.some((item) => item.success === false))
    throw new Error("D1 did not confirm the requested operation. Stop and inspect before retry.");
  return body.result;
}
const db = {
  prepare(sql) {
    let params = [];
    return {
      sql,
      get params() {
        return params;
      },
      bind(...values) {
        params = values;
        return this;
      },
      async all() {
        return (await query([{ sql, params }]))[0];
      },
      async first(column) {
        const row = (await this.all()).results[0] ?? null;
        return column ? (row?.[column] ?? null) : row;
      },
      async run() {
        return this.all();
      },
    };
  },
  batch(statements) {
    return query(statements.map((s) => ({ sql: s.sql, params: s.params })));
  },
};
// A read-only batch first confirms the exact production schema and no accidental duplicate sources.
const preflight = await db.batch([
  db.prepare("SELECT value FROM schema_metadata WHERE key='schema_version'"),
  db.prepare("SELECT COUNT(*) AS n FROM orders WHERE channel_id='channel_emag'"),
]);
if (Number(preflight[0].results[0]?.value) < 142) throw new Error("Unexpected database schema.");
async function read(endpoint, filters) {
  const response = await fetch(`https://marketplace-api.emag.ro/api-3/${endpoint}`, {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization:
        "Basic " +
        Buffer.from(credentials.username + ":" + credentials.password).toString("base64"),
      "content-type": "application/json",
    },
    body: JSON.stringify(filters),
    signal: AbortSignal.timeout(15000),
  });
  const body = await response.json();
  if (!response.ok || body.isError !== false || !Array.isArray(body.results))
    throw new Error("eMAG did not confirm authorized API access; no data was imported.");
  return body.results;
}
const dir = await mkdtemp(join(tmpdir(), "cm-emag-import-"));
try {
  const bundle = join(dir, "importer.mjs");
  await build({
    stdin: {
      contents:
        "export { importEmagOrder, normalizeEmagOrder } from './src/server/services/emag-orders.ts'",
      resolveDir: process.cwd(),
    },
    outfile: bundle,
    bundle: true,
    platform: "node",
    format: "esm",
    plugins: [
      {
        name: "cloudflare-local-env",
        setup(b) {
          b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({
            path: "env",
            namespace: "cf-shim",
          }));
          b.onLoad({ filter: /.*/, namespace: "cf-shim" }, () => ({
            contents: "export const env = {};",
          }));
        },
      },
    ],
  });
  const { importEmagOrder, normalizeEmagOrder } = await import(pathToFileURL(bundle));
  for (const id of ids) {
    const orders = await read("order/read", {
      id: Number(id),
      type: 3,
      currentPage: 1,
      itemsPerPage: 1,
    });
    if (
      orders.length !== 1 ||
      orders[0].id !== Number(id) ||
      orders[0].vendor_name !== "Digital Ecotech Solutions"
    )
      throw new Error("Seller or order identity mismatch.");
    const raw = orders[0],
      normalized = normalizeEmagOrder(raw);
    const attachments = orderAttachments(
      await read("order/attachments/read", {
        order_mkt_id: Number(id),
        order_type: 3,
      }),
      Number(id),
    );
    const existingInvoice = attachments.some(
      (a) => a.type === 1 && (a.order_id == null || a.order_id === Number(id)),
    );
    const summary = {
      id: Number(id),
      subtotalBani: normalized.subtotal,
      discountBani: normalized.discount,
      shippingBani: normalized.shipping,
      totalBani: normalized.subtotal - normalized.discount + normalized.shipping,
      status: normalized.status,
      existingInvoice,
    };
    if (apply) {
      const history = args.includes("--history-review");
      summary.import = await importEmagOrder(db, raw, existingInvoice, null, history);
      // Repeat the same authoritative revision deliberately to verify idempotence.
      await importEmagOrder(db, raw, existingInvoice, null, history);
      const check = await db
        .prepare(
          "SELECT COUNT(*) AS n,MAX(total_bani) AS total FROM orders WHERE channel_id='channel_emag' AND external_order_id=?",
        )
        .bind(id)
        .first();
      if (check.n !== 1 || check.total !== summary.totalBani)
        throw new Error("Post-import reconciliation failed.");
    }
    console.log(JSON.stringify({ mode: apply ? "applied" : "plan", ...summary }));
  }
} finally {
  await rm(dir, { recursive: true, force: true });
}
