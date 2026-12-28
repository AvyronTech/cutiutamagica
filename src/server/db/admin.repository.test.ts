import { accountInventory } from "../services/account-inventory";
import { checkConnection } from "../services/traffic-integrations";
import { vi, afterEach, beforeEach, describe, expect, it } from "vitest";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import {
  listAdminNotifications,
  createAdminOrder,
  getAdminDashboardData,
  findAdminOrder,
  createAdminProduct,
  getAdminSettingsData,
  listAdminProducts,
  searchAdminOrders,
  updateOrderStatus,
  listOrderFilterProducts,
  saveAdminBusinessSettingsData,
} from "./admin.repository";
import {
  listAdminCustomerDirectory,
  readAdminCustomerDirectoryDetail,
  saveAdminCustomerAccount,
} from "./customer-admin.repository";
import { listAdminReturns } from "./commerce-operations.repository";
import {
  getWorkshopOrderDetails,
  listWorkshopOrders,
  listWorkshopProjects,
  workshopProjectImage,
} from "./workshop-admin.repository";

let sqlite: DatabaseSync;

class Statement {
  private args: Record<string, SQLInputValue> = {};
  constructor(private readonly sql: string) {}
  bind(...args: SQLInputValue[]) {
    this.args = Object.fromEntries(args.map((value, index) => [`?${index + 1}`, value]));
    return this;
  }
  execute() {
    if (/^\s*SELECT/i.test(this.sql)) {
      return {
        success: true,
        results: sqlite.prepare(this.sql).all(this.args),
        meta: { changes: 0 },
      };
    }
    const result = sqlite.prepare(this.sql).run(this.args);
    return { success: true, meta: { changes: Number(result.changes) } };
  }
  async run() {
    return this.execute();
  }
  async all<T>() {
    const statement = sqlite.prepare(this.sql);
    const results = /\?(?!\d)/.test(this.sql)
      ? statement.all(...Object.values(this.args))
      : statement.all(this.args);
    return { results: results as T[] };
  }
  async first<T>() {
    return (sqlite.prepare(this.sql).get(this.args) as T | undefined) ?? null;
  }
}

function database() {
  return {
    prepare: (sql: string) => new Statement(sql),
    async batch(statements: Statement[]) {
      sqlite.exec("BEGIN");
      try {
        const results = statements.map((statement) => statement.execute());
        sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  } as unknown as D1Database;
}

beforeEach(() => {
  sqlite = new DatabaseSync(":memory:");
  for (const file of readdirSync(resolve("cloudflare/d1/migrations"))
    .filter((name) => name.endsWith(".sql"))
    .sort()) {
    sqlite.exec(readFileSync(resolve("cloudflare/d1/migrations", file), "utf8"));
  }
  for (const file of [
    "0001_music_boxes.sql",
    "0002_vinted_catalog.sql",
    "0003_vinted_prices.sql",
  ]) {
    sqlite.exec(readFileSync(resolve("cloudflare/d1/seed", file), "utf8"));
  }
  sqlite
    .prepare(
      "INSERT INTO admin_users(id,external_subject,email,status) VALUES('admin-test','admin-test','admin@example.test','active')",
    )
    .run();
});

afterEach(() => sqlite.close());

function seedOrder(channel: string, product: string) {
  const id = `order-test-${channel}`;
  sqlite
    .prepare(
      "UPDATE products SET storefront_state='available',published_at=CURRENT_TIMESTAMP WHERE id=?",
    )
    .run(product);
  sqlite
    .prepare("UPDATE product_variants SET inventory_policy='untracked' WHERE product_id=?")
    .run(product);
  sqlite
    .prepare(
      `INSERT INTO orders(
    id, order_number, public_token, idempotency_key, channel_id,
    subtotal_bani, total_bani, customer_name, customer_phone_e164
  ) VALUES(?1,?1,?1,?1,?2,10000,10000,'Client test','+40712345678')`,
    )
    .run(id, `channel_${channel}`);
  sqlite
    .prepare(
      `INSERT INTO order_items(
    id,order_id,product_id,variant_id,sku,product_name,quantity,unit_price_bani,
    tax_rate_bps,line_subtotal_bani,line_total_bani
  ) SELECT ?1,?1,?2,id,sku,'Cutiuță',1,10000,0,10000,10000
    FROM product_variants WHERE product_id=?2 AND status='active' ORDER BY sort_order LIMIT 1`,
    )
    .run(id, product);
  return id;
}

describe("admin business settings", () => {
  it("updates business details without rewriting hidden legacy settings", async () => {
    sqlite
      .prepare(
        `INSERT INTO site_settings(key,value_json,visibility,validation_status)
       VALUES ('admin.social','{"instagram":"kept"}','private','review_required')`,
      )
      .run();
    const before = await getAdminSettingsData(database());
    const saved = await saveAdminBusinessSettingsData(
      database(),
      { ...before.business, description: "Cutiuțe muzicale" },
      "admin-test",
      "business-settings-test",
    );
    expect(saved.business.description).toBe("Cutiuțe muzicale");
    expect(saved.social.instagram).toBe("kept");
    expect(
      sqlite.prepare("SELECT value_json FROM site_settings WHERE key='admin.social'").get(),
    ).toMatchObject({ value_json: '{"instagram":"kept"}' });
  });
});

describe("admin creation flows", () => {
  it("creates a future product with a variant, price and tracked inventory", async () => {
    const result = await createAdminProduct(database(), {
      name: "Cutiuța Lunii Albastre",
      slug: "cutiuta-lunii-albastre",
      sku: "CM-LUNA-01",
      category: "Cadouri speciale",
      priceBani: 13900,
      actorId: "admin-test",
      requestId: "request-product",
    });

    const products = await listAdminProducts(database(), "https://cutiutamagica.eu");
    const created = products.find((product) => product.id === result.id);
    expect(created).toMatchObject({
      name: "Cutiuța Lunii Albastre",
      status: "inactiv",
      price: 139,
      sku: "CM-LUNA-01",
      stock: 0,
      inventoryTracked: true,
    });
  });

  it("allocates SKU codes atomically and never reuses an archived code", async () => {
    const first = await createAdminProduct(database(), {
      name: "Pisicuță muzicală",
      slug: "pisicuta-noua",
      category: "Cadouri speciale",
      priceBani: 13900,
      actorId: "admin-test",
      requestId: "auto-sku-1",
    });
    expect(first.sku).toMatch(/^CM-PM-\d{3,}$/);
    sqlite.prepare("UPDATE product_variants SET status='archived' WHERE sku=?").run(first.sku);
    const second = await createAdminProduct(database(), {
      name: "Pisicuță muzicală",
      slug: "pisicuta-noua-2",
      category: "Cadouri speciale",
      priceBani: 13900,
      actorId: "admin-test",
      requestId: "auto-sku-2",
    });
    expect(second.sku).not.toBe(first.sku);
    expect(Number(second.sku.split("-").at(-1))).toBe(Number(first.sku.split("-").at(-1)) + 1);
    expect(() =>
      sqlite.prepare("DELETE FROM product_sku_registry WHERE sku=?").run(first.sku),
    ).toThrow();
  });

  it("creates an audited manual marketplace order from the real catalog price", async () => {
    const order = await createAdminOrder(database(), {
      channelCode: "vinted",
      customerName: "Ana Test",
      customerPhone: "0712345678",
      customerEmail: "ana@example.test",
      productId: "product_hp_keeper",
      quantity: 2,
      shippingBani: 1500,
      externalOrderId: "VINTED-TEST-1",
      internalNote: "Comandă asistată",
      actorId: "admin-test",
      requestId: "request-order",
    });

    expect(order.platform).toBe("Vinted");
    expect(order.status).toBe("Nouă");
    expect(order.phone).toBe("+40712345678");
    expect(order.products).toContain("x2");
    expect(order.total).toBeGreaterThan(15);
    const audit = sqlite
      .prepare("SELECT action FROM audit_log WHERE entity_id=?")
      .get(order.id) as { action: string };
    expect(audit.action).toBe("order.manual.create");
  });

  it("shows the saved component selection, unit numbers and price in the order detail", async () => {
    sqlite.exec(readFileSync(resolve("cloudflare/d1/seed/0004_extra_magic.sql"), "utf8"));
    const order = await createAdminOrder(database(), {
      requestId: crypto.randomUUID(),
      channelCode: "vinted",
      actorId: "admin-test",
      productId: "product_hp_keeper",
      quantity: 2,
      customerName: "Client QA",
      customerPhone: "0740000000",
      customerEmail: "qa@example.test",
      shippingBani: 0,
      internalNote: "",
      externalOrderId: "",
    });
    sqlite
      .prepare(
        `INSERT INTO order_items(id,order_id,item_type,service_offering_id,billing_price_id,sku,product_name,quantity,unit_price_bani,tax_rate_bps,line_subtotal_bani,line_total_bani,personalization_json) VALUES('extra-qa',?,'service','extra-mechanism','extra-mechanism-ron','CM-EX-MECH','Mecanism muzical suplimentar · model QA',1,5900,0,5900,5900,?)`,
      )
      .run(
        order.id,
        JSON.stringify({
          extraMagic: { id: "extra-mechanism", units: [1], instruction: "PRIVATE-INSTRUCTION" },
        }),
      );
    const detail = await findAdminOrder(database(), order.id);
    expect(detail?.itemAmounts).toContainEqual({
      id: "extra-qa",
      name: "Mecanism muzical suplimentar · model QA",
      quantity: 1,
      total: 59,
      serviceId: "extra-mechanism",
      extraUnits: [1],
    });
    expect(JSON.stringify(detail?.itemAmounts)).not.toContain("PRIVATE-INSTRUCTION");
  });

  it("returns persisted product and shipping amounts without using current tariffs", async () => {
    const order = await createAdminOrder(database(), {
      requestId: crypto.randomUUID(),
      channelCode: "vinted",
      actorId: "admin-test",
      productId: "product_hp_keeper",
      quantity: 2,
      customerName: "Client QA",
      customerPhone: "0740000000",
      customerEmail: "qa@example.test",
      shippingBani: 1199,
      internalNote: "",
      externalOrderId: "",
    });
    const initial = await findAdminOrder(database(), order.id);
    expect(initial?.shippingTotal).toBe(11.99);
    expect(initial?.itemAmounts).toHaveLength(1);
    expect(initial?.itemAmounts?.[0]).toMatchObject({ quantity: 2, total: initial!.itemsTotal });
    expect(Math.round(initial!.itemsTotal! * 100) + Math.round(initial!.shippingTotal! * 100)).toBe(
      Math.round(initial!.total * 100),
    );
    sqlite
      .prepare("UPDATE orders SET discount_bani=1000,total_bani=total_bani-1000 WHERE id=?")
      .run(order.id);
    const discounted = await findAdminOrder(database(), order.id);
    expect(discounted?.shippingTotal).toBe(11.99);
    expect(discounted?.discountTotal).toBe(10);
    expect(discounted?.itemsTotal).toBe(initial!.itemsTotal! - 10);
    sqlite
      .prepare("UPDATE orders SET total_bani=total_bani-shipping_bani,shipping_bani=0 WHERE id=?")
      .run(order.id);
    const free = await findAdminOrder(database(), order.id);
    expect(free?.shippingTotal).toBe(0);
    expect(free?.itemsTotal).toBe(free?.total);
  });

  it("intersects product and platform filters while preserving historical orders", async () => {
    const ids = ["website", "emag", "vinted", "esteto"].map((channel) =>
      seedOrder(channel, channel === "emag" ? "product_kitten" : "product_hp_keeper"),
    );
    const byProduct = { search: "", status: "Toate", productId: "product_hp_keeper" } as const;
    const all = await searchAdminOrders(database(), { ...byProduct, section: "all" });
    expect(all.orders.map((order) => order.id).sort()).toEqual([ids[0], ids[2], ids[3]].sort());
    const marketplace = await searchAdminOrders(database(), {
      ...byProduct,
      section: "marketplaces",
    });
    expect(marketplace.orders).toHaveLength(0);
    const webshop = await searchAdminOrders(database(), {
      ...byProduct,
      section: "website",
      status: "Nouă",
    });
    expect(webshop.orders.map((order) => order.id)).toEqual([ids[0]]);
    expect(await listOrderFilterProducts(database())).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "product_kitten" }),
        expect.objectContaining({ id: "product_hp_keeper" }),
      ]),
    );
  });

  it("shows courier-confirmed returns without a customer request and avoids counting the same order twice", async () => {
    const orderId = seedOrder("website", "product_hp_keeper");
    sqlite
      .prepare(
        "UPDATE orders SET order_status='cancelled',fulfillment_status='returned' WHERE id=?",
      )
      .run(orderId);
    sqlite
      .prepare("INSERT INTO order_tags(order_id,tag) VALUES(?,'delivery_refused')")
      .run(orderId);
    sqlite
      .prepare(
        `INSERT INTO shipments(id,order_id,awb,status,updated_at) VALUES
      ('return-old',?,'TEST-OLD','returned','2026-12-10'),
      ('return-new',?,'TEST-NEW','returned','2026-12-11')`,
      )
      .run(orderId, orderId);
    const result = await listAdminReturns(database());
    expect(result.requests).toEqual([]);
    expect(result.deliveries).toEqual([
      expect.objectContaining({
        orderId,
        awb: "TEST-NEW",
        refused: true,
        complete: true,
        hasRequest: false,
      }),
    ]);
  });

  it("permits reconciliation of a physically handed-over SAMEDAY order while preserving missing artwork", async () => {
    const id = seedOrder("website", "product_hp_keeper");
    sqlite
      .prepare(
        "UPDATE orders SET order_status='processing',fulfillment_status='packed',payment_method_requested='cash_on_delivery' WHERE id=?",
      )
      .run(id);
    sqlite
      .prepare("UPDATE order_items SET personalization_json=? WHERE order_id=?")
      .run(
        JSON.stringify({ source: "admin_manual", manual: { photoStatus: "awaiting_upload" } }),
        id,
      );
    const update = {
      orderId: id,
      status: "Expediată" as const,
      expectedVersion: 1,
      actorId: "admin-test",
      requestId: "direct-dropoff-test",
    };
    await expect(updateOrderStatus(database(), update)).rejects.toThrow(/Atașează fotografia/);
    sqlite
      .prepare(
        "INSERT INTO shipments(id,order_id,provider,awb,status) VALUES('qa-direct',?,'sameday_eawb','QA-AWB-001','label_created')",
      )
      .run(id);
    sqlite.exec(
      "INSERT INTO shipment_events(id,shipment_id,status,occurred_at,metadata_json) VALUES('qa-dropoff','qa-direct','sender_dropoff_confirmed','2026-12-17T15:00:00Z','{\"source\":\"admin\"}')",
    );
    const updated = await updateOrderStatus(database(), update);
    expect(updated.status).toBe("Expediată");
    expect(
      sqlite
        .prepare(
          "SELECT json_extract(personalization_json,'$.manual.photoStatus') AS photo FROM order_items WHERE order_id=?",
        )
        .get(id),
    ).toMatchObject({ photo: "awaiting_upload" });
    expect(sqlite.prepare("SELECT status FROM shipments WHERE id='qa-direct'").get()).toMatchObject(
      { status: "in_transit" },
    );
  });
  it("finds personalizations before production in both order lists and scopes materials to the order", async () => {
    const manual = seedOrder("website", "product_hp_keeper");
    const standard = seedOrder("emag", "product_kitten");
    sqlite.prepare("UPDATE orders SET order_status='draft' WHERE id=?").run(manual);
    sqlite.prepare("UPDATE order_items SET personalization_json=? WHERE order_id=?").run(
      JSON.stringify({
        source: "admin_manual",
        finish: "Negru",
        melody: "halloween",
        manual: { photoStatus: "awaiting_upload" },
      }),
      manual,
    );
    sqlite
      .prepare(
        "INSERT INTO studio_materials(id,code,name,unit,on_hand) VALUES('qa-paper','QA-P','Hârtie test','coli',100)",
      )
      .run();
    sqlite
      .prepare(
        "INSERT INTO studio_material_reservations(item_id,material_id,units) VALUES(?, 'qa-paper', 2), (?, 'qa-paper', 1)",
      )
      .run(manual, standard);
    const result = await listWorkshopOrders(database(), manual);
    expect(result.totals?.all).toBe(1);
    expect(result.totals!.new + result.totals!.processing).toBe(1);
    const filtered = await listWorkshopOrders(
      database(),
      manual,
      undefined,
      result.totals?.new ? "new" : "processing",
    );
    expect(filtered.orders.map((o) => o.id)).toEqual([manual]);
    expect(result.orders).toEqual([
      expect.objectContaining({
        id: manual,
        units: 1,
        producedUnits: 0,
        manual: true,
        draft: true,
      }),
    ]);
    const general = await searchAdminOrders(database(), {
      section: "all",
      search: "",
      status: "Toate",
      personalized: true,
    });
    expect(general.orders).toEqual([expect.objectContaining({ id: manual, personalized: true })]);
    const detail = await getWorkshopOrderDetails(database(), manual);
    expect(detail.lines).toEqual([
      expect.objectContaining({ manualPhoto: "awaiting_upload", finish: "Negru" }),
    ]);
    expect(detail.materials).toEqual([
      expect.objectContaining({ id: "qa-paper", state: "held", units: 2 }),
    ]);
  });

  it("lists available drafts and their framing without granting access to the private photo", async () => {
    sqlite.exec(`INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt) VALUES
      ('draft-test','draft@example.test','Client test','hash','salt'),
      ('draft-old','old@example.test','Client vechi','hash','salt');`);
    const data = JSON.stringify({
      body: "kitten",
      version: 1,
      melody: "kitten",
      inside: "7ece8306-3a64-4118-b138-38ddfe690f82",
      insideBrief: "",
      insideCrop: { sourceWidth: 1200, sourceHeight: 1000, x: 0, y: 0, zoom: 1, angle: 0 },
      extras: ["studio-exterior"],
    });
    sqlite
      .prepare("INSERT INTO studio_drafts(account_id,revision,details) VALUES('draft-test',2,?)")
      .run(data);
    sqlite
      .prepare(
        "INSERT INTO studio_drafts(account_id,revision,details,updated_at) VALUES('draft-old',1,?,'2000-01-01T10:00:00Z')",
      )
      .run(data);
    const [draft, ...rest] = await listWorkshopProjects(database());
    expect(rest).toEqual([]);
    expect(draft).toMatchObject({
      kind: "draft",
      finish: "Bej",
      revision: 2,
      inside: { attached: true, crop: { sourceWidth: 1200 } },
    });
    expect(JSON.stringify(draft)).not.toContain("7ece8306-3a64-4118-b138-38ddfe690f82");
    const id = "7ece8306-3a64-4118-b138-38ddfe690f82",
      key = "private/personalizations/workshop/" + id + ".png";
    sqlite
      .prepare(
        "INSERT INTO studio_images(id,account_id,storage_key,width,height,bytes,state) VALUES(?,'draft-test',?,200,150,500,'ready')",
      )
      .run(id, key);
    const preview = (revision: number) =>
      workshopProjectImage(database(), "draft", "draft-test", revision);
    expect(await preview(2)).toEqual({ storage_key: key, bytes: 500 });
    expect(await preview(1)).toBeNull();
    expect(await workshopProjectImage(database(), "draft", "draft-old", 1)).toBeNull();
    sqlite.exec("UPDATE studio_images SET account_id='draft-old'");
    expect(await preview(2)).toBeNull();
    expect(await workshopProjectImage(database(), "draft", "draft-old", 1)).toBeNull();
    sqlite.exec("UPDATE studio_images SET account_id='draft-test',erased_at=CURRENT_TIMESTAMP");
    expect(await preview(2)).toBeNull();
  });
});

describe("admin customer directory", () => {
  it("includes accounts without orders and keeps orders and totals bound to the linked customer", async () => {
    sqlite.exec(`INSERT INTO customers(id,email,full_name) VALUES('buyer','buyer@example.test','Client cu comandă'),('member','member@example.test','Membru'),('anon','anon@example.test','Client anonim');
      UPDATE customers SET status='anonymized' WHERE id='anon';
      INSERT INTO review_accounts(id,customer_id,email,display_name,password_hash,password_salt,status) VALUES
      ('member-account','member','member@example.test','Membru','hash','salt','active'),
      ('new-account',NULL,'new@example.test','Cont fără comenzi','hash','salt','blocked'),
      ('anon-account','anon','anon@example.test','Client anonim','hash','salt','active');
      INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,customer_id,order_status,payment_status,currency,subtotal_bani,total_bani,paid_bani,customer_name,customer_phone_e164)
      VALUES ('buyer-order','BUY','buyer-order','buyer-order','channel_website','buyer','confirmed','paid','RON',10000,10000,10000,'Client','+40711111111'),
      ('member-order','MEM','member-order','member-order','channel_website','member','confirmed','paid','EUR',1000,1000,1000,'Membru','+40711111111');`);
    const db = database();
    const all = await listAdminCustomerDirectory(db, { scope: "all", page: 0, search: "" });
    expect(all.summary).toEqual({ all: 3, guests: 1, both: 1, prospects: 1 });
    expect(all.customers.map((row) => row.id).sort()).toEqual([
      "buyer",
      "member-account",
      "new-account",
    ]);
    for (const [scope, id] of [
      ["both", "member-account"],
      ["guests", "buyer"],
      ["prospects", "new-account"],
    ] as const) {
      const segment = await listAdminCustomerDirectory(db, { scope, page: 0, search: "" });
      expect(segment.customers.map((r) => r.id)).toEqual([id]);
    }
    const blocked = await listAdminCustomerDirectory(db, {
      scope: "all",
      page: 0,
      search: "",
      filter: "blocked",
    });
    expect(blocked.summary).toMatchObject({ all: 1, prospects: 1 });
    const customers = await listAdminCustomerDirectory(db, {
      scope: "all",
      page: 0,
      search: "buyer@",
    });
    expect(customers.customers.map((row) => row.id)).toEqual(["buyer"]);
    expect(customers.summary.all).toBe(1);
    expect(
      (await listAdminCustomerDirectory(db, { scope: "all", page: 0, search: "%" })).summary.all,
    ).toBe(0);
    const detail = await readAdminCustomerDirectoryDetail(db, {
      scope: "registered",
      id: "member-account",
    });
    expect(detail.orders.map((row) => row.orderNumber)).toEqual(["MEM"]);
    expect(detail.totals).toEqual([
      expect.objectContaining({ currency: "EUR", paid: 1000, orders: 1 }),
    ]);
    expect(
      (await readAdminCustomerDirectoryDetail(db, { scope: "registered", id: "new-account" }))
        .totals,
    ).toEqual([]);
    {
      sqlite.exec(`INSERT INTO customers(id,account_subject,full_name) VALUES('legacy','new-account','Legacy');
        INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,customer_id,order_status,payment_status,currency,subtotal_bani,total_bani,paid_bani,customer_name,customer_phone_e164)
        SELECT 'legacy','LEG','legacy','legacy',channel_id,'legacy',order_status,payment_status,currency,subtotal_bani,total_bani,paid_bani,customer_name,customer_phone_e164 FROM orders WHERE id='buyer-order';
        INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,customer_id,order_status,payment_status,currency,subtotal_bani,total_bani,paid_bani,customer_name,customer_phone_e164)
        SELECT 'repeat','REP','repeat','repeat',channel_id,'buyer',order_status,payment_status,currency,subtotal_bani,total_bani,paid_bani,customer_name,customer_phone_e164 FROM orders WHERE id='buyer-order';`);
      const directory = await listAdminCustomerDirectory(db, {
        scope: "all",
        page: 0,
        search: "",
        sort: "orders",
      });
      expect(directory.summary).toEqual({ all: 3, guests: 1, both: 2, prospects: 0 });
      expect(directory.customers[0]).toMatchObject({ id: "buyer", validOrders: 2 });
      const returning = await listAdminCustomerDirectory(db, {
        scope: "all",
        page: 0,
        search: "",
        filter: "returning",
      });
      expect(returning.summary.all).toBe(1);
      expect(
        (await readAdminCustomerDirectoryDetail(db, { scope: "registered", id: "new-account" }))
          .orders[0].orderNumber,
      ).toBe("LEG");
      sqlite.exec("UPDATE orders SET order_status='cancelled' WHERE id='repeat'");
      expect(
        (
          await listAdminCustomerDirectory(db, {
            scope: "all",
            page: 0,
            search: "",
            filter: "returning",
          })
        ).summary.all,
      ).toBe(0);
    }
    expect(JSON.stringify(all)).not.toContain('"password_hash"');
  });

  it("updates customer access atomically, expires existing sessions and audits the actor", async () => {
    sqlite.exec(`INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt) VALUES('account','customer@example.test','Client test','hash','salt');
      INSERT INTO review_sessions(token_hash,account_id,expires_at) VALUES('test-hash','account',4102444800);`);
    const db = database();
    const change = {
      id: "account",
      displayName: "Nume corectat",
      status: "blocked",
      expectedName: "Client test",
      expectedStatus: "active",
    } as const;
    await saveAdminCustomerAccount(db, "admin-test", change);
    await expect(saveAdminCustomerAccount(db, "admin-test", change)).rejects.toThrow("între timp");
    expect(
      sqlite
        .prepare("SELECT status,display_name,email FROM review_accounts WHERE id='account'")
        .get(),
    ).toMatchObject({
      status: "blocked",
      display_name: "Nume corectat",
      email: "customer@example.test",
    });
    expect(
      sqlite.prepare("SELECT expires_at FROM review_sessions WHERE account_id='account'").get()
        ?.expires_at,
    ).toBe(0);
    expect(
      sqlite
        .prepare("SELECT actor_id,action FROM business_activity WHERE entity_id='account'")
        .all(),
    ).toEqual([{ actor_id: "admin-test", action: "customer.account.blocked" }]);
    expect(
      sqlite
        .prepare(
          "SELECT COUNT(*) AS count FROM role_permissions WHERE permission_id='perm_customers_write'",
        )
        .get()?.count,
    ).toBe(2);
  });
});

describe("overview order and channel integrity", () => {
  it("includes marketplace channels without alphabetical truncation and excludes incomplete card checkouts from totals", async () => {
    const before = await getAdminDashboardData(database());
    const insert =
      sqlite.prepare(`INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,order_status,payment_method_requested,subtotal_bani,total_bani,customer_name,customer_phone_e164)
      VALUES(?1,?1,?1,?1,?2,?3,?4,10000,10000,'Fixture','0700000000')`);
    insert.run("qa-ty", "channel_trendyol", "confirmed", "cash_on_delivery");
    insert.run("qa-emag", "channel_emag", "confirmed", "cash_on_delivery");
    insert.run("qa-cancelled", "channel_website", "cancelled", "cash_on_delivery");
    insert.run("qa-unpaid", "channel_website", "pending", "card");
    sqlite.prepare("UPDATE orders SET placed_at='2031-07-14T20:12:42Z' WHERE id='qa-ty'").run();
    const after = await getAdminDashboardData(database());
    expect(after.recentOrders.find((order) => order.id === "qa-ty")?.placedAt).toBe(
      "2031-07-14T20:12:42Z",
    );
    expect(after.stats.ordersTotal).toBe(before.stats.ordersTotal + 3);
    expect(after.stats.ordersCancelled).toBe(before.stats.ordersCancelled + 1);
    expect(after.recentOrders.some((row) => row.id === "qa-unpaid")).toBe(false);
    expect(after.channels.find((row) => row.code === "trendyol")?.validOrdersCount).toBeGreaterThan(
      0,
    );
    expect(after.channels.find((row) => row.code === "emag")?.validOrdersCount).toBeGreaterThan(0);
    expect(after.channels.some((row) => row.code === "esteto")).toBe(false);
    expect(after.channels.reduce((sum, row) => sum + row.ordersCount, 0)).toBe(
      after.stats.ordersTotal,
    );
  });
});

describe("connector notifications", () => {
  it("requires evidence for resolved alerts and preserves the audit trail", async () => {
    const db = database();
    const id = seedOrder("website", "product_hp_keeper");
    sqlite.exec(`DELETE FROM admin_notifications;
 INSERT INTO admin_notifications(id,title,message,notification_type,entity_type,entity_id,created_at) VALUES
 ('sameday-sync:test','sync','test','integration','integration','sameday','2026-01-01'),
 ('invoice-workflow/issue/${id}','issue','test','integration','order','${id}','2026-01-01'),
 ('invoice-workflow/email/${id}','email','test','integration','order','${id}','2026-01-01'),
 ('sameday-cod-check/${id}','cod','test','payment','order','${id}','2026-01-01');
 INSERT INTO invoices(id,order_id,status) VALUES('inv','${id}','draft');
 INSERT INTO order_invoice_workflows(order_id,trigger_event,status,invoice_id) VALUES('${id}','delivery','review','inv');
 UPDATE orders SET payment_status='paid',paid_bani=total_bani WHERE id='${id}';
 INSERT OR REPLACE INTO operational_settings(key,updated_at,value_json) VALUES('sameday.status_sync','2026-02-01','{"end":1800000001,"checkedAt":1800000000,"lastError":"error"}');`);
    expect(await listAdminNotifications(db)).toHaveLength(4);
    sqlite.exec(`UPDATE invoices SET status='issued' WHERE id='inv';
 UPDATE order_invoice_workflows SET status='issued' WHERE invoice_id='inv';
 UPDATE operational_settings SET value_json=json_set(value_json,'$.lastError',NULL) WHERE key='sameday.status_sync';
 INSERT INTO payment_attempts(id,order_id,provider,payment_method,idempotency_key,status,amount_bani,currency)
 VALUES('pay','${id}','courier_cod','cash_on_delivery','pay','captured',10000,'RON');`);
    expect((await listAdminNotifications(db)).map((n) => n.title)).toEqual(["email"]);
    expect(
      sqlite
        .prepare(
          "SELECT COUNT(*) AS n FROM admin_notifications WHERE dismissed_at IS NULL AND read_at IS NULL",
        )
        .get()?.n,
    ).toBe(4);
  });

  it("ranks reminders before pagination and never folds unrelated orders or revives dismissed copies", async () => {
    const db = database();
    sqlite.exec(`DELETE FROM admin_notifications;
 INSERT INTO admin_notifications(id,title,message,notification_type,entity_type,entity_id,created_at,deduplication_key,expires_at) VALUES
 ('old','old','msg','integration','ai_agent','agent_marketing_orders','2026-01-01','marketing-agent:gsc_credential_unverified:2026-01-01',NULL),
 ('new','new','msg','integration','ai_agent','agent_marketing_orders','2026-01-02','marketing-agent:gsc_credential_unverified:2026-01-02',NULL),
 ('social','new','msg','integration','ai_agent','agent_marketing_orders','2026-01-03','marketing-agent:social_connector_unverified:2026-01-03',NULL),
 ('expired','expired','msg','integration','ai_agent','agent_marketing_orders','2026-01-05',NULL,'2026-01-06'),
 ('a','order','msg','order',NULL,NULL,'2025-01-01',NULL,NULL),
 ('b','order','msg','order',NULL,NULL,'2025-01-02',NULL,NULL)`);
    const rows = await listAdminNotifications(db, 4);
    expect(rows.map((r) => r.id)).toEqual(["social", "new", "b", "a"]);
    expect(rows.slice(0, 2).map((r) => r.actionUrl)).toEqual(["/admin/social", "/admin/accounts"]);
    sqlite.exec("UPDATE admin_notifications SET dismissed_at='2026-01-03' WHERE id='new'");
    expect((await listAdminNotifications(db)).map((r) => r.id)).toEqual(["social", "b", "a"]);
  });
  it("keeps an unverified browser connection blocked and retires only the resolved alert", async () => {
    const { processMarketingAgentMonitoring: run } =
      await import("../services/marketing-agent-monitor");
    const db = database();
    sqlite.exec("UPDATE account_connections SET status='active' WHERE provider='metricool'");
    const now = new Date(Date.now() - 4 * 3600000);
    await run(db, now);
    const active = async () => (await listAdminNotifications(db)).map((n) => n.actionUrl);
    expect(await active()).toEqual(expect.arrayContaining(["/admin/social", "/admin/accounts"]));
    sqlite.exec(
      "INSERT INTO integration_credentials(provider,ciphertext,iv,updated_at,check_status) VALUES('google','test','test','2026-01-01','verified')",
    );
    await run(db, new Date(now.getTime() + 7200000));
    expect(await active()).not.toContain("/admin/accounts");
    expect(await active()).toEqual(
      expect.arrayContaining(["/admin/social", "/admin/traffic-sources"]),
    );
  });
});

describe("private supply directory", () => {
  it("keeps multi-product quotes, independent freight and audited versioned changes", async () => {
    const { partnerSchema, newPartner, newOffer, newRoute, matchesPartner } =
      await import("@/lib/supply-partners");
    const { listSupplyPartners, saveSupplyPartner } = await import("./supply-partners.repository");
    const { listBackupTables } = await import("../services/backup-center");
    const db = database();
    const supplier = newPartner("supplier");
    Object.assign(supplier.profile, {
      name: "Fabrică QA",
      email: "qa@example.test",
      contact: "Reprezentant test",
      offers: [
        { ...newOffer(), name: "Cutiuțe", quantity: "100", minimum: "5", price: "4,1205" },
        { ...newOffer(), name: "Mecanisme", quantity: "250", price: "" },
      ],
      routes: [
        { ...newRoute(), cost: "0" },
        { ...newRoute(), mode: "Maritim", cost: "41,50", basis: "m³", currency: "EUR" },
      ],
    });
    const first = partnerSchema.parse(supplier);
    const freight = newPartner("freight");
    Object.assign(freight.profile, {
      name: "Logistică QA",
      routes: [{ ...newRoute(), mode: "Feroviar", cost: "42", terms: "DDP" }],
    });
    const save = (value: typeof supplier) => saveSupplyPartner(db, value, "admin-test");
    expect((await save(first)).conflict).toBe(false);
    expect((await save(first)).conflict).toBe(false);
    expect((await save(partnerSchema.parse(freight))).conflict).toBe(false);
    const saved = await listSupplyPartners(db);
    expect(saved).toHaveLength(2);
    expect(saved.find((v) => v.kind === "supplier")).toMatchObject({
      version: 1,
      profile: {
        source: "Alibaba",
        offers: [{ name: "Cutiuțe", price: "4.1205" }, { price: "" }],
        routes: [{ cost: "0" }, { cost: "41.50", basis: "m³" }],
      },
    });
    expect(saved.find((v) => v.kind === "freight")?.profile.routes[0].terms).toBe("DDP");
    expect(matchesPartner(first.profile, "cutiute")).toBe(true);
    expect(matchesPartner(first.profile, "mecanisme")).toBe(true);
    const edited = {
      ...first,
      version: 1,
      profile: { ...first.profile, name: "Firma actualizată" },
    };
    expect((await save(edited)).conflict).toBe(false);
    expect((await save(edited)).conflict).toBe(false);
    expect((await save({ ...first, version: 1 })).conflict).toBe(true);
    expect((await listSupplyPartners(db)).find((v) => v.id === first.id)?.profile.name).toBe(
      "Firma actualizată",
    );
    const log = sqlite
      .prepare("SELECT metadata_json FROM audit_log WHERE entity_type='supply_partner'")
      .all();
    expect(log).toHaveLength(3);
    expect(JSON.stringify(log)).not.toContain("qa@example.test");
    expect(await listBackupTables(db, false)).not.toContain("supply_partners");
  });
});

it("connection inventory separates verified APIs, collector jobs, AI binding and browser evidence", async () => {
  const now = Date.parse("2026-12-28T15:00:00Z");
  sqlite.exec(`INSERT INTO trendyol_sync_state(id,seller_id,verified_at,enabled) VALUES(1,'test','2026-12-28T14:40:00Z',1);
 INSERT INTO sync_jobs(id,channel_id,job_type,direction,status,requested_by,result_json,records_seen,records_changed,records_failed,started_at,finished_at) VALUES('sample','channel_emag','import_orders','inbound','succeeded','emag-collector','{}',0,0,0,'2026-12-28T14:50:00Z','2026-12-28T14:51:00Z');`);
  const rows = sqlite
    .prepare(
      "SELECT id,owner,provider,label,auth_method authMethod,status,last_verified_at lastVerifiedAt,expires_at expiresAt,notes,secret_reference secretReference,scopes_json scopesJson FROM account_connections WHERE owner='cutiuta_magica'",
    )
    .all() as unknown as Parameters<typeof accountInventory>[1];
  const env = {
    DB: database(),
    TRENDYOL_API_CREDENTIALS: "configured",
    EMAG_COLLECTOR_SECRET: "configured",
    AI: {
      run: () => {
        throw new Error("model call");
      },
    },
  } as unknown as Parameters<typeof accountInventory>[0];
  const list = await accountInventory(env, rows, "OPR/122", now);
  expect(list.slice(0, 2).map((row) => row.id)).toEqual([
    "account_trendyol_cutiuta_magica",
    "account_emag_cutiuta_magica",
  ]);
  const get = (name: string) =>
    list.find((row) => row.id === "account_" + name + "_cutiuta_magica")!;
  expect(get("emag").health).toMatchObject({
    label: "Colector activ",
    synced: "2026-12-28T14:51:00Z",
  });
  expect(get("trendyol").health).toMatchObject({ label: "API verificat", synced: null });
  const local = list.find((row) => row.id === "connection_ai_ollama_local")!;
  expect(local.health.label).toBe("Fără semnal recent");
  const [active] = await accountInventory(
    env,
    [{ ...local, status: "active", lastVerifiedAt: new Date(now - 60000).toISOString() }],
    "",
    now,
  );
  expect(active.health.label).toBe("Semnal recent");
  expect((await accountInventory(env, [active], "", now + 600000))[0].health.state).toBe("review");
  expect(get("opera").health.label).toBe("Sesiune Opera");
  expect(get("workers_ai").health.label).toBe("Conectat la Worker");
  const mock = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(Response.json({ isError: true, messages: ["Invalid vendor IP"] }));
  try {
    const direct = await checkConnection(
      {
        ...env,
        EMAG_API_CREDENTIALS: JSON.stringify({
          username: "demo@example.test",
          password: "example",
        }),
      },
      "emag",
    );
    expect(direct).toMatchObject({
      ok: false,
      message: expect.stringContaining("IP-ul Workerului"),
    });
    const [dual] = await accountInventory(env, [get("emag")], "", now);
    expect(dual.health).toMatchObject({
      state: "review",
      label: "Colector activ",
      detail: expect.stringContaining("a eșuat"),
    });
  } finally {
    mock.mockRestore();
  }
  const check = async (row: (typeof rows)[number]) =>
    (await accountInventory(env, [row], "", now + 3600000))[0].health;
  expect((await check(get("emag"))).label).toBe("Sincronizare întârziată");
  expect((await check({ ...get("trendyol"), status: "revoked" })).state).toBe("off");
  expect((await check({ ...get("trendyol"), expiresAt: "2026-12-27T00:00:00Z" })).label).toBe(
    "Expirat",
  );
  expect((await check({ ...get("emag"), owner: "other" })).state).toBe("review");
  expect((await check(get("opera"))).state).toBe("info");
  sqlite.exec("UPDATE sync_jobs SET status='partial',records_failed=1 WHERE id='sample'");
  expect((await check(get("emag"))).label).toBe("Import de verificat");
});
