import { afterEach, describe, expect, it, vi } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { handleCorporate } from "./api/corporate";
import { corporateRequestSchema } from "@/features/corporate/model";
vi.mock("@/lib/admin-auth", () => ({
  authenticateAdminRequest: vi.fn(async (request: Request, env: Env) => {
    if (request.headers.get("x-test-admin") !== "yes")
      throw Object.assign(Error("Acces nepermis"), { statusCode: 403 });
    return {
      id: (await env.DB.prepare("SELECT id FROM admin_users LIMIT 1").first<{ id: string }>())!.id,
    };
  }),
}));
const dbs: DatabaseSync[] = [];
function database() {
  const sql = new DatabaseSync(":memory:");
  dbs.push(sql);
  sql.exec("PRAGMA foreign_keys=ON");
  for (const name of readdirSync(resolve("cloudflare/d1/migrations")).sort())
    sql.exec(readFileSync(resolve("cloudflare/d1/migrations", name), "utf8"));
  for (const name of [
    "0001_music_boxes",
    "0002_vinted_catalog",
    "0003_vinted_prices",
    "0004_extra_magic",
    "0004_storefront_content",
    "0005_current_melody_display",
  ])
    sql.exec(readFileSync(resolve(`cloudflare/d1/seed/${name}.sql`), "utf8"));
  const prepare = (query: string) => {
    let args: (string | number | null)[] = [];
    const statement = {
      bind(...values: (string | number | null)[]) {
        args = values;
        return statement;
      },
      async first<T>(column?: string) {
        const row = sql.prepare(query).get(...args);
        return ((column ? row?.[column] : row) as T) ?? null;
      },
      async all() {
        return { results: sql.prepare(query).all(...args) };
      },
      async run() {
        return {
          success: true,
          meta: { changes: Number(sql.prepare(query).run(...args).changes) },
        };
      },
      async batchResult() {
        const prepared = sql.prepare(query);
        return prepared.columns().length ? statement.all() : statement.run();
      },
    };
    return statement;
  };
  const db = {
    prepare,
    async batch(statements: ReturnType<typeof prepare>[]) {
      sql.exec("BEGIN");
      try {
        const results = [];
        for (const stmt of statements) results.push(await stmt.batchResult());
        sql.exec("COMMIT");
        return results;
      } catch (error) {
        sql.exec("ROLLBACK");
        throw error;
      }
    },
  };
  const stored = new Map<string, Blob>();
  const media = {
    async put(key: string, blob: Blob) {
      stored.set(key, blob);
    },
    async get(key: string) {
      const blob = stored.get(key);
      return blob ? { body: blob.stream() } : null;
    },
    async delete(key: string) {
      stored.delete(key);
    },
  };
  return { sql, stored, env: { DB: db, MEDIA: media } as unknown as Env };
}
function quote(quantity = 20) {
  return corporateRequestSchema.parse({
    id: crypto.randomUUID(),
    model: "corporate",
    finish: "beige",
    melody: "kitten",
    quantity,
    frame: { x: 0, y: 0, scale: 1 },
    names: { "1": { name: "Ana", lines: ["Mulțumim"] } },
    authorizedArtwork: true,
    company: "Compania Demo",
    taxId: "RO123456",
    contact: "Ana Popescu",
    email: "ana@example.test",
    phone: "0740123456",
    town: "Iași",
    county: "Iași",
    address: "Strada Exemplu 10",
    date: "",
    notes: "",
    lang: "ro",
  });
}
const origin = "https://cutiutamagica.eu";
const publicRequest = (data: unknown, allowed = true) => {
  const body = new FormData();
  body.set("request", JSON.stringify(data));
  return new Request(origin + "/api/v1/corporate", {
    method: "POST",
    body,
    headers: { origin: allowed ? origin : "https://other.test" },
  });
};
const adminRequest = (body?: unknown, admin = true) =>
  new Request(
    origin + "/api/v1/admin/corporate",
    body
      ? {
          method: "POST",
          headers: {
            origin,
            "content-type": "application/json",
            ...(admin ? { "x-test-admin": "yes" } : {}),
          },
          body: JSON.stringify(body),
        }
      : { headers: admin ? { "x-test-admin": "yes" } : {} },
  );
const action = (id: string) => ({
  action: "order",
  id,
  shippingBani: 0,
  paymentMethod: "bank_transfer",
  address: "Strada Exemplu 10",
  billingAddress: "Strada Exemplu 10",
  billingTown: "Iași",
  billingCounty: "Iași",
  taxId: "RO123456",
});
afterEach(() => {
  while (dbs.length) dbs.pop()?.close();
});
describe("corporate quote pipeline", () => {
  it("accepts one request, guards admin and only converts an accepted offer with real stock", async () => {
    const { sql, env } = database();
    const data = quote();
    expect((await handleCorporate(publicRequest(data, false), env)).status).toBe(403);
    expect((await handleCorporate(publicRequest(data), env)).status).toBe(201);
    expect((await handleCorporate(publicRequest(data), env)).status).toBe(200);
    expect(sql.prepare("SELECT count(*) n FROM corporate_requests").get()?.n).toBe(1);
    expect((await handleCorporate(adminRequest(undefined, false), env)).status).toBe(403);
    expect((await handleCorporate(adminRequest(action(data.id)), env)).status).toBe(409);
    expect(
      (
        await handleCorporate(
          adminRequest({ action: "status", id: data.id, status: "approved" }),
          env,
        )
      ).status,
    ).toBe(200);
    sql.exec(
      "UPDATE product_variants SET inventory_policy='deny' WHERE product_id=(SELECT id FROM products WHERE slug='kitten'); UPDATE inventory_levels SET on_hand_quantity=50 WHERE variant_id IN (SELECT v.id FROM product_variants v JOIN products p ON p.id=v.product_id WHERE p.slug='kitten')",
    );
    const converted = await handleCorporate(adminRequest(action(data.id)), env);
    expect(await converted.clone().json()).toEqual({ data: { orderId: data.id } });
    expect(converted.status).toBe(200);
    expect((await handleCorporate(adminRequest(action(data.id)), env)).status).toBe(200);
    expect(
      sql
        .prepare(
          "SELECT subtotal_bani,discount_bani,shipping_bani,total_bani,payment_method_requested FROM orders WHERE id=?",
        )
        .get(data.id),
    ).toMatchObject({
      subtotal_bani: 298000,
      discount_bani: 29800,
      shipping_bani: 0,
      total_bani: 268200,
      payment_method_requested: "bank_transfer",
    });
    expect(sql.prepare("SELECT count(*) n FROM order_items WHERE order_id=?").get(data.id)?.n).toBe(
      1,
    );
    expect(
      sql.prepare("SELECT melody_name FROM order_items WHERE order_id=?").get(data.id),
    ).toEqual({
      melody_name: "You Are My Sunshine - Refren",
    });
    expect(
      sql
        .prepare("SELECT SUM(quantity) n FROM inventory_reservations WHERE order_id=?")
        .get(data.id)?.n,
    ).toBe(20);
    expect(
      sql.prepare("SELECT count(*) n FROM order_addresses WHERE order_id=?").get(data.id)?.n,
    ).toBe(2);
  });
  it("keeps uploaded artwork private and reserves the actual compatible mechanism when it differs from the body", async () => {
    const { sql, env, stored } = database();
    const data = { ...quote(3), melody: "sunshine" };
    const logo = new FormData();
    logo.set("request", JSON.stringify(data));
    const bytes = readFileSync(resolve("public/atelier/designs/music.png"));
    logo.set("logo", new Blob([new Uint8Array(bytes)], { type: "image/png" }), "logo.png");
    const upload = await handleCorporate(
      new Request(origin + "/api/v1/corporate", {
        method: "POST",
        body: logo,
        headers: { origin },
      }),
      env,
    );
    expect(await upload.clone().json()).toEqual({ data: { id: data.id } });
    expect(upload.status).toBe(201);
    expect(stored.size).toBe(1);
    const logoPath = origin + `/api/v1/admin/corporate/${data.id}/logo`;
    expect((await handleCorporate(new Request(logoPath), env)).status).toBe(403);
    const image = await handleCorporate(
      new Request(logoPath, { headers: { "x-test-admin": "yes" } }),
      env,
    );
    expect(image.headers.get("cache-control")).toBe("private, no-store");
    expect(image.headers.get("content-type")).toBe("image/png");
    await handleCorporate(adminRequest({ action: "status", id: data.id, status: "approved" }), env);
    sql.exec(
      "UPDATE product_variants SET inventory_policy='deny' WHERE product_id IN (SELECT id FROM products WHERE slug IN('kitten','sunshine')); UPDATE inventory_levels SET on_hand_quantity=50 WHERE variant_id IN (SELECT v.id FROM product_variants v JOIN products p ON p.id=v.product_id WHERE p.slug IN('kitten','sunshine'));",
    );
    sql.exec(
      "INSERT OR IGNORE INTO studio_compatibility(body_product_id,mechanism_variant_id,verified) SELECT p.id,v.id,1 FROM products p CROSS JOIN product_variants v JOIN products m ON m.id=v.product_id WHERE p.slug='kitten' AND m.slug='sunshine';",
    );
    expect(
      (await handleCorporate(adminRequest({ ...action(data.id), shippingBani: 1199 }), env)).status,
    ).toBe(200);
    expect(
      sql
        .prepare("SELECT SUM(quantity) n FROM inventory_reservations WHERE order_id=?")
        .get(data.id)?.n,
    ).toBe(6);
    expect(sql.prepare("SELECT total_bani FROM orders WHERE id=?").get(data.id)?.total_bani).toBe(
      45899,
    );
    expect(
      sql.prepare("SELECT melody_name FROM order_items WHERE order_id=?").get(data.id),
    ).toEqual({
      melody_name: "You Are My Sunshine",
    });
  });
  it("rejects malformed, paused and incorrect shipping requests", async () => {
    const { sql, env } = database();
    const data = quote();
    expect((await handleCorporate(publicRequest({ ...data, quantity: 0 }), env)).status).toBe(422);
    expect((await handleCorporate(publicRequest(data), env)).status).toBe(201);
    await handleCorporate(adminRequest({ action: "status", id: data.id, status: "approved" }), env);
    expect(
      (await handleCorporate(adminRequest({ ...action(data.id), shippingBani: 1199 }), env)).status,
    ).toBe(422);
    expect(sql.prepare("SELECT count(*) n FROM orders").get()?.n).toBe(0);
    await handleCorporate(adminRequest({ action: "settings", accepting: false }), env);
    expect((await handleCorporate(publicRequest(quote()), env)).status).toBe(503);
  });
});
