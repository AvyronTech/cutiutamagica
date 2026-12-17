#!/usr/bin/env node
// Outbound-only, explicitly scheduled collector. No SQL, banking, invoice or AWB permissions.
import { createHash, createHmac, randomUUID } from "node:crypto";
import { readFile, mkdir, writeFile, rename } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { orderAttachments } from "./lib/emag-attachments.mjs";

const credentials = JSON.parse(process.env.EMAG_API_CREDENTIALS || "{}");
const secret = process.env.EMAG_COLLECTOR_SECRET || "";
const base = process.env.EMAG_COLLECTOR_BASE_URL || "https://cutiutamagica.eu";
if (!["https://cutiutamagica.eu", "http://127.0.0.1:8080"].includes(base))
  throw new Error("Unapproved collector destination.");
if (!credentials.username || !credentials.password || secret.length < 32)
  throw new Error(
    "Provide the API credentials and dedicated signing secret securely through the environment.",
  );
const stateFile = resolve(
  process.env.EMAG_COLLECTOR_STATE_FILE || ".local-artifacts/emag-collector-cursor.json",
);
let cursor;
try {
  cursor = JSON.parse(await readFile(stateFile, "utf8"));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
let after = cursor?.after || new Date(Date.now() - 2 * 86400000).toISOString();
const before = cursor?.before || new Date(Date.now() - 15000).toISOString();
let page = cursor?.page || 1;
if (
  !Number.isFinite(Date.parse(after)) ||
  !Number.isFinite(Date.parse(before)) ||
  !Number.isInteger(page) ||
  page < 1
)
  throw new Error("Invalid local cursor.");
// Backfill in bounded windows instead of dropping older updates after extended downtime.
const windowEnd = new Date(
  Math.min(Date.parse(before), Date.parse(after) + 7 * 86400000),
).toISOString();
function bucharest(value) {
  const p = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Bucharest",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const v = (k) => p.find((x) => x.type === k).value;
  return `${v("year")}-${v("month")}-${v("day")} ${v("hour")}:${v("minute")}:${v("second")}`;
}
let lastProviderReadAt = 0;
async function read(endpoint, data) {
  // Keep even fast responses below the provider's shared 3 requests/second limit.
  const wait = 400 - (Date.now() - lastProviderReadAt);
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastProviderReadAt = Date.now();
  const response = await fetch(`https://marketplace-api.emag.ro/api-3/${endpoint}`, {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization:
        "Basic " +
        Buffer.from(credentials.username + ":" + credentials.password).toString("base64"),
      "content-type": "application/json",
    },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(15000),
  });
  const body = await response.json();
  if (!response.ok || body.isError !== false || !Array.isArray(body.results))
    throw new Error("EMAG_READ_REJECTED: verify the authorized IP and API access.");
  return body.results;
}
const path = "/api/v1/admin/marketplace-fiscal/emag-collector";
// At most eight batches per invocation. Resume from the saved cursor on the next scheduled run.
for (let batch = 0; batch < 8; batch++) {
  const orders = await read("order/read", {
    type: 3,
    modifiedAfter: bucharest(after),
    modifiedBefore: bucharest(windowEnd),
    currentPage: page,
    itemsPerPage: 8,
  });
  const entries = [];
  for (const order of orders)
    entries.push({
      order,
      attachments: orderAttachments(
        await read("order/attachments/read", { order_mkt_id: order.id, order_type: 3 }),
        order.id,
      ),
    });
  const body = JSON.stringify({
    account: credentials.username,
    readAt: new Date().toISOString(),
    orders: entries,
  });
  const timestamp = String(Date.now()),
    nonce = randomUUID();
  const hash = createHash("sha256").update(body).digest("hex");
  const signature = createHmac("sha256", secret)
    .update(["POST", path, timestamp, nonce, hash].join("\n"))
    .digest("hex");
  const response = await fetch(base + path, {
    method: "POST",
    redirect: "error",
    headers: {
      "content-type": "application/json",
      origin: base,
      "x-emag-timestamp": timestamp,
      "x-emag-nonce": nonce,
      "x-emag-signature": signature,
    },
    body,
    signal: AbortSignal.timeout(30000),
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error("Collector request rejected: " + (result.error?.code || response.status));
  console.log(
    JSON.stringify({
      orders: orders.length,
      failed: result.data?.recordsFailed || 0,
      page,
      readAt: new Date().toISOString(),
    }),
  );
  const permanentReview =
    /^EMAG_(FINANCIAL_REVIEW|HISTORICAL_REVIEW|BILLING_REVIEW|SKU_REVIEW|REVISION_CONFLICT|STATUS_REGRESSION|LINES_REQUIRED|DUPLICATE_LINES|ORDER_LIMIT)$/;
  if (
    result.data?.recordsFailed &&
    result.data.results?.some((item) => item.error && !permanentReview.test(item.error))
  )
    throw new Error("Orders need review; cursor retained for safe retry.");
  const complete = orders.length < 8;
  cursor = complete
    ? { after: new Date(Date.parse(windowEnd) - 1000).toISOString(), page: 1 }
    : { after, before: windowEnd, page: page + 1 };
  await mkdir(dirname(stateFile), { recursive: true, mode: 0o700 });
  await writeFile(stateFile + ".tmp", JSON.stringify(cursor), { mode: 0o600 });
  await rename(stateFile + ".tmp", stateFile);
  if (complete) break;
  page++;
}
