import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { getSectionActivity, markSectionSeen } from "./services/admin-section-activity";
import { processStockThresholdAlerts } from "./services/stock-threshold-alerts";
import { sendEmail } from "./integrations/resend";
import type { CommerceEnv } from "./integrations/provider-runtime";

vi.mock("./integrations/resend", () => ({
  hasEmailTransport: vi.fn(async () => true),
  sendEmail: vi.fn(async () => undefined),
  EmailDeliveryUncertainError: class extends Error {},
  EmailQuotaDeferred: class extends Error {},
}));

let sqlite: DatabaseSync;
let db: D1Database;
class Statement {
  private params: Record<string, SQLInputValue> = {};
  constructor(private sql: string) {}
  bind(...args: SQLInputValue[]) {
    this.params = Object.fromEntries(args.map((value, i) => [`?${i + 1}`, value]));
    return this;
  }
  async all() {
    return { results: sqlite.prepare(this.sql).all(this.params) };
  }
  async first() {
    return sqlite.prepare(this.sql).get(this.params) ?? null;
  }
  async run() {
    return { meta: { changes: Number(sqlite.prepare(this.sql).run(this.params).changes) } };
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  sqlite = new DatabaseSync(":memory:");
  const dir = "cloudflare/d1/migrations";
  for (const migration of readdirSync(dir)
    .filter((file) => file.endsWith(".sql"))
    .sort())
    sqlite.exec(readFileSync(`${dir}/${migration}`, "utf8"));
  db = {
    prepare: (sql: string) => new Statement(sql),
    async batch(statements: Statement[]) {
      sqlite.exec("BEGIN");
      try {
        const results = [];
        for (const statement of statements) results.push(await statement.all());
        sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  } as unknown as D1Database;
  sqlite.exec(`INSERT INTO admin_users(id,external_subject,email) VALUES
    ('check-one','check-one','check-one@example.test'), ('check-two','check-two','check-two@example.test');
    UPDATE schema_metadata SET value='2020-01-01T00:00:00.000Z' WHERE key='admin_section_activity_since';`);
});
afterEach(() => sqlite.close());

describe("admin section activity", () => {
  it("counts real invoices and accounts with section permissions and a separate cursor for each admin", async () => {
    sqlite.exec(`INSERT INTO invoices(id,invoice_number,status,issued_at) VALUES
      ('old-invoice','QA-OLD','issued','2019-12-30 12:00:00'),
      ('new-invoice','QA-NEW','issued','2020-01-01 01:00:00');
      INSERT INTO customers(id) VALUES('qa-member');
      INSERT INTO review_accounts(id,customer_id,email,display_name,password_hash,password_salt)
      VALUES ('qa-account','qa-member','qa-member@example.test','Membru QA','fixture','fixture');`);
    const permissions = ["orders.read", "operations.read", "customers.read"];
    const first = await getSectionActivity(db, "check-one", permissions);
    expect(first).toMatchObject({ "/admin/billing": 1, "/admin/customers": 1 });
    expect(first).not.toHaveProperty("/admin/inventory");
    expect(await markSectionSeen(db, "check-one", [], "/admin/billing")).toBe(false);
    expect(await markSectionSeen(db, "check-one", permissions, "/admin/billing")).toBe(true);
    expect(await getSectionActivity(db, "check-one", permissions)).toMatchObject({
      "/admin/billing": 0,
      "/admin/customers": 1,
    });
    expect(await getSectionActivity(db, "check-two", permissions)).toMatchObject({
      "/admin/billing": 1,
    });
  });

  it("emails at 7 and 3 sellable units, avoids repeats, and rearms after replenishment", async () => {
    sqlite.exec(`
      INSERT INTO products(id,slug,name,category,status,storefront_state,published_at)
      VALUES ('qa-stock','qa-stock','Cutiuță QA','music_box','active','available',CURRENT_TIMESTAMP);
      INSERT INTO product_variants(id,product_id,sku,name,status,inventory_policy)
      VALUES ('qa-variant','qa-stock','CM-QA-001','Standard','active','deny');
      INSERT INTO inventory_levels(id,variant_id,location_id,on_hand_quantity,reserved_quantity)
      VALUES ('qa-inventory','qa-variant','location_main',10,1);
    `);
    const env = { DB: db, PUBLIC_SITE_URL: "https://shop.test" } as unknown as CommerceEnv;
    await processStockThresholdAlerts(env);
    expect(sendEmail).not.toHaveBeenCalled();
    sqlite.exec("UPDATE inventory_levels SET on_hand_quantity=8 WHERE id='qa-inventory'");
    await processStockThresholdAlerts(env);
    await processStockThresholdAlerts(env);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(vi.mocked(sendEmail).mock.calls[0][1].text).toContain("7 buc. disponibile");
    sqlite.exec("UPDATE inventory_levels SET on_hand_quantity=4 WHERE id='qa-inventory'");
    await processStockThresholdAlerts(env);
    expect(vi.mocked(sendEmail).mock.calls[1][1].text).toContain("3 buc. disponibile");
    expect(await getSectionActivity(db, "check-one", ["inventory.read"])).toEqual({
      "/admin/inventory": 2,
    });
    sqlite.exec("UPDATE inventory_levels SET on_hand_quantity=10 WHERE id='qa-inventory'");
    await processStockThresholdAlerts(env);
    sqlite.exec("UPDATE inventory_levels SET on_hand_quantity=8 WHERE id='qa-inventory'");
    await processStockThresholdAlerts(env);
    expect(sendEmail).toHaveBeenCalledTimes(3);
    expect(
      sqlite.prepare("SELECT count(*) AS n FROM notification_deliveries WHERE status='sent'").get()
        ?.n,
    ).toBe(3);
  });
});
