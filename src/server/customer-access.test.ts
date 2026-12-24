import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { handleCustomerProfile } from "./api/customer-profile";
import { handleCustomerBilling } from "./api/customer-billing";
import { handleCustomerRewardExtras, moderateCollection } from "./api/customer-reward-extras";
import { handleCustomerDelivery } from "./api/customer-delivery";
import { handleCustomerLoyalty } from "./api/customer-loyalty";
import { handleJournalComments } from "./api/journal-comments";
import { handlePersonalization } from "./api/personalization";
import { handleReviewAccount } from "./review-accounts";
import { handleAdminInventory } from "./api/admin-inventory";
import { guardAdminPage } from "./admin-page-guard";

vi.mock("cloudflare:workers", () => ({ env: {} }));

let sql: DatabaseSync;
let env: Env;
const tokenA = "a".repeat(64);
const tokenB = "b".repeat(64);
const eventA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const eventB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const cardB = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

function request(
  path: string,
  token: string | null = tokenA,
  method = "GET",
  body?: unknown,
  origin = "https://cutiutamagica.eu",
) {
  return new Request(`https://cutiutamagica.eu${path}`, {
    method,
    headers: {
      origin,
      "content-type": "application/json",
      ...(token ? { cookie: `cm_reviewer=${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

beforeEach(() => {
  sql = new DatabaseSync(":memory:");
  for (const file of readdirSync("cloudflare/d1/migrations")
    .filter((name) => name.endsWith(".sql"))
    .sort())
    sql.exec(readFileSync(`cloudflare/d1/migrations/${file}`, "utf8"));
  sql.exec(readFileSync("cloudflare/d1/seed/0001_music_boxes.sql", "utf8"));
  const prepare = (query: string) => {
    let values: SQLInputValue[] = [];
    return {
      bind(...args: SQLInputValue[]) {
        values = args;
        return this;
      },
      async first() {
        return sql.prepare(query).get(...values) ?? null;
      },
      async all() {
        const results = sql.prepare(query).all(...values);
        return {
          results,
          success: true,
          meta: { changes: Number(sql.prepare("SELECT changes() AS n").get()?.n ?? 0) },
        };
      },
      async run() {
        const result = sql.prepare(query).run(...values);
        return { success: true, results: [], meta: { changes: Number(result.changes) } };
      },
    };
  };
  env = {
    APP_ENV: "local",
    DB: {
      prepare,
      async batch(statements: Array<ReturnType<typeof prepare>>) {
        sql.exec("BEGIN");
        try {
          const results = [];
          for (const statement of statements) results.push(await statement.all());
          sql.exec("COMMIT");
          return results;
        } catch (error) {
          sql.exec("ROLLBACK");
          throw error;
        }
      },
    },
  } as unknown as Env;
  for (const [id, token] of [
    ["a", tokenA],
    ["b", tokenB],
  ]) {
    sql
      .prepare("INSERT INTO customers(id,email,email_normalized,full_name) VALUES(?,?,?,?)")
      .run(`customer-${id}`, `${id}@example.test`, `${id}@example.test`, `Client ${id}`);
    sql
      .prepare(
        "INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt,customer_id) VALUES(?,?,?,'unused','unused',?)",
      )
      .run(id, `${id}@example.test`, `Client ${id}`, `customer-${id}`);
    sql
      .prepare("INSERT INTO review_sessions(token_hash,account_id,expires_at) VALUES(?,?,?)")
      .run(hash(token), id, Math.floor(Date.now() / 1000) + 3600);
    sql
      .prepare(
        "INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,customer_id,subtotal_bani,total_bani,customer_name,customer_phone_e164,internal_note) VALUES(?,?,?,?,'channel_emag',?,10000,10000,?,'+40700000000',?)",
      )
      .run(
        `order-${id}`,
        `CM-PRIVATE-${id}`,
        `public-${id}`,
        `key-${id}`,
        `customer-${id}`,
        `Client ${id}`,
        `STAFF-ONLY-${id}`,
      );
    sql
      .prepare(
        "INSERT INTO gift_calendar_events(id,review_account_id,occasion,person_name,event_month,event_day,reminder_days_json,email_enabled) VALUES(?,?,'birthday',?,12,31,'[7,3]',0)",
      )
      .run(id === "a" ? eventA : eventB, id, `PRIVATE-PERSON-${id}`);
    sql
      .prepare(
        "INSERT INTO personalization_requests(id,account_id,customer_name,email,phone,box_color,melody,lid_image_r2_key,lid_image_mime,lid_image_original_name,total_bani,consent_processing) VALUES(?,?,?,?,'0712345678','black','melody-1',?,'image/png','cover.png',18900,1)",
      )
      .run(
        `request-${id}`,
        id,
        `Client ${id}`,
        `${id}@example.test`,
        `private/personalizations/${id}.png`,
      );
  }
  sql
    .prepare(
      "INSERT INTO billing_customers(id,customer_id,provider,external_customer_id) VALUES('billing-b','customer-b','stripe','cus_b')",
    )
    .run();
  sql
    .prepare(
      "INSERT INTO customer_payment_methods(id,customer_id,billing_customer_id,provider,external_payment_method_id,display_label,last4) VALUES(?,'customer-b','billing-b','stripe','pm_private_b','Visa •••• 1234','1234')",
    )
    .run(cardB);
  vi.spyOn(globalThis, "fetch").mockRejectedValue(
    new Error("No external calls allowed in account isolation tests"),
  );
});
afterEach(() => {
  sql.close();
  vi.restoreAllMocks();
});

describe("customer account access boundaries", () => {
  it("returns only the session owner's orders, cards and requests despite forged selectors", async () => {
    const billing = await handleCustomerBilling(
      request("/api/v1/customer/billing?customerId=customer-b&accountId=b"),
      env,
    );
    expect(billing?.status).toBe(200);
    const payload = await billing!.text();
    expect(payload).toContain("CM-PRIVATE-a");
    expect(payload).not.toContain("CM-PRIVATE-b");
    expect(payload).not.toContain("STAFF-ONLY");
    expect(payload).not.toContain("pm_private_b");
    const ownCard = await handleCustomerBilling(request("/api/v1/customer/billing", tokenB), env);
    const ownCardBody = await ownCard!.text();
    expect(ownCardBody).toContain("1234");
    expect(ownCardBody).not.toContain("pm_private_b");
    const personalizations = await handlePersonalization(
      request("/api/v1/personalization/requests?accountId=b"),
      env,
    );
    const history = await personalizations!.text();
    expect(history).toContain("request-a");
    expect(history).not.toContain("request-b");
    expect(history).not.toContain("private/personalizations");
  });

  it("returns only saved Extra Magie unit selections and prices for the customer's order", async () => {
    sql.exec(readFileSync("cloudflare/d1/seed/0004_extra_magic.sql", "utf8"));
    sql
      .prepare(
        `INSERT INTO order_items(id,order_id,item_type,service_offering_id,billing_price_id,sku,product_name,quantity,unit_price_bani,tax_rate_bps,line_subtotal_bani,line_total_bani,personalization_json) VALUES('extra-qa','order-a','service','extra-body','extra-body-ron','CM-EX-BODY','Cutiuță din lemn fără mecanism · model QA',2,4500,0,9000,9000,?)`,
      )
      .run(
        JSON.stringify({
          parentLine: "private-parent",
          extraMagic: { id: "extra-body", units: [0, 2], instruction: "STAFF-ONLY-PRODUCTION" },
        }),
      );
    const response = await handleCustomerBilling(request("/api/v1/customer/billing"), env);
    expect(response?.status).toBe(200);
    const payload = (await response!.json()) as { data: { orders: { items: unknown[] }[] } };
    expect(payload.data.orders[0].items).toContainEqual({
      name: "Cutiuță din lemn fără mecanism · model QA",
      quantity: 2,
      totalBani: 9000,
      serviceId: "extra-body",
      extraUnits: [0, 2],
    });
    expect(JSON.stringify(payload)).not.toContain("STAFF-ONLY-PRODUCTION");
    expect(JSON.stringify(payload)).not.toContain("private-parent");
  });

  it("keeps the customer's calendar private and does not serialize staff adjustment notes", async () => {
    sql
      .prepare(
        "INSERT INTO magic_star_ledger(id,review_account_id,delta,reason,source_type,source_id,note) VALUES('adjust-a','a',1,'admin_adjustment','admin_adjustment','internal-action','STAFF-ONLY-INVESTIGATION')",
      )
      .run();
    const response = await handleCustomerLoyalty(
      request("/api/v1/customer/rewards?accountId=b"),
      env,
    );
    expect(response?.status).toBe(200);
    const body = await response!.text();
    expect(body).toContain("PRIVATE-PERSON-a");
    expect(body).not.toContain("PRIVATE-PERSON-b");
    expect(body).not.toContain("STAFF-ONLY");
    const mutation = await handleCustomerLoyalty(
      request(`/api/v1/customer/gift-calendar/${eventB}`, tokenA, "PATCH", { emailEnabled: true }),
      env,
    );
    expect(mutation?.status).toBe(404);
    expect(
      sql.prepare("SELECT email_enabled FROM gift_calendar_events WHERE id=?").get(eventB)
        ?.email_enabled,
    ).toBe(0);
  });

  it("does not treat a customer cookie as an administrative session", async () => {
    const page = await guardAdminPage(request("/admin/orders"), env.DB);
    expect(page?.status).toBe(302);
    expect(page?.headers.get("location")).toContain("/auth?redirect=");
    const api = await handleAdminInventory(
      request("/api/v1/admin/products/product-a/inventory"),
      env,
    );
    expect(api?.status).toBe(401);
    expect(await api!.text()).not.toContain("levels");
  });

  it("rejects unauthenticated, expired, blocked and cross-origin customer operations", async () => {
    expect(
      (await handleCustomerBilling(request("/api/v1/customer/billing", null), env))?.status,
    ).toBe(401);
    sql.prepare("UPDATE review_sessions SET expires_at=1 WHERE account_id='a'").run();
    expect((await handleCustomerLoyalty(request("/api/v1/customer/rewards"), env))?.status).toBe(
      401,
    );
    sql.prepare("UPDATE review_accounts SET status='blocked' WHERE id='b'").run();
    expect(
      (await handlePersonalization(request("/api/v1/personalization/requests", tokenB), env))
        ?.status,
    ).toBe(401);
    sql
      .prepare("UPDATE review_sessions SET expires_at=? WHERE account_id='a'")
      .run(Math.floor(Date.now() / 1000) + 3600);
    const csrf = await handleCustomerLoyalty(
      request(
        `/api/v1/customer/gift-calendar/${eventA}`,
        tokenA,
        "PATCH",
        { emailEnabled: true },
        "https://evil.example",
      ),
      env,
    );
    expect(csrf?.status).toBe(403);
  });

  it("updates only the authenticated display name and cannot change identity or permissions", async () => {
    const response = await handleReviewAccount(
      request("/api/v1/reviewer/profile", tokenA, "POST", {
        displayName: "Ana DEMO",
        accountId: "b",
        email: "b@example.test",
        role: "owner",
      }),
      env,
    );
    expect(response?.status).toBe(200);
    expect(
      sql.prepare("SELECT display_name,email FROM review_accounts WHERE id='a'").get(),
    ).toEqual({ display_name: "Ana DEMO", email: "a@example.test" });
    expect(
      sql.prepare("SELECT display_name FROM review_accounts WHERE id='b'").get()?.display_name,
    ).toBe("Client b");
    expect(
      sql.prepare("SELECT COUNT(*) AS n FROM admin_users WHERE email='a@example.test'").get()?.n,
    ).toBe(0);
    const invalid = await handleReviewAccount(
      request("/api/v1/reviewer/profile", tokenA, "POST", { displayName: "a" }),
      env,
    );
    expect(invalid?.status).toBe(400);
    const csrf = await handleReviewAccount(
      request(
        "/api/v1/reviewer/profile",
        tokenA,
        "POST",
        { displayName: "Other" },
        "https://evil.example",
      ),
      env,
    );
    expect(csrf?.status).toBe(403);
  });

  it("does not remove or contact a provider for another customer's card", async () => {
    const response = await handleCustomerBilling(
      request(`/api/v1/customer/billing/cards/${cardB}`, tokenA, "DELETE"),
      env,
    );
    expect(response?.status).toBe(404);
    expect(
      sql.prepare("SELECT status FROM customer_payment_methods WHERE id=?").get(cardB)?.status,
    ).toBe("active");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("stores quoted profile input as text rather than executable SQL", async () => {
    const displayName = "Ana'); DROP TABLE review_accounts; --";
    const response = await handleReviewAccount(
      request("/api/v1/reviewer/profile", tokenA, "POST", { displayName }),
      env,
    );
    expect(response?.status).toBe(200);
    expect(
      sql.prepare("SELECT display_name FROM review_accounts WHERE id='a'").get()?.display_name,
    ).toBe(displayName);
    expect(sql.prepare("SELECT COUNT(*) AS n FROM review_accounts").get()?.n).toBe(2);
  });
});

describe("public journal comments", () => {
  it("requires a customer session, deduplicates retries, and lists only moderated comments", async () => {
    const path = "/api/v1/journal/pisicuta-si-luna/comments";
    const id = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
    const body = "O poveste frumoasă, cu detalii <și text simplu>.";
    const post = (token: string | null, origin?: string) =>
      handleJournalComments(request(path, token, "POST", { id, body }, origin), env);
    expect((await post(null))?.status).toBe(401);
    expect((await post(tokenA, "https://other.test"))?.status).toBe(403);
    expect(
      (await handleJournalComments(request(path, tokenA, "POST", { id, body: " " }), env))?.status,
    ).toBe(400);
    expect((await post(tokenA))?.status).toBe(201);
    expect((await post(tokenA))?.status).toBe(200);
    expect((await post(tokenB))?.status).toBe(409);
    const adminPath = `/api/v1/admin/journal/comments/${id}`;
    expect(
      (
        await handleJournalComments(
          request(adminPath, tokenB, "PATCH", { status: "published" }),
          env,
        )
      )?.status,
    ).toBe(401);
    const list = () => handleJournalComments(request(path, null), env);
    expect(await (await list())!.json()).toEqual({ data: { comments: [], more: false } });
    sql.prepare("UPDATE journal_comments SET status='published' WHERE id=?").run(id);
    const published = (await list())!;
    expect(published.headers.get("cache-control")).toBe("private, no-store");
    expect(await published.json()).toEqual({
      data: {
        comments: [{ id, author: "Client a", body, createdAt: expect.any(String) }],
        more: false,
      },
    });
    expect(
      await (await handleJournalComments(
        request("/api/v1/journal/winter-is-coming/comments", null),
        env,
      ))!.json(),
    ).toEqual({ data: { comments: [], more: false } });
    sql.prepare("UPDATE journal_comments SET status='hidden' WHERE id=?").run(id);
    expect(await (await list())!.json()).toEqual({ data: { comments: [], more: false } });
    expect(
      (await handleJournalComments(request("/api/v1/journal/unknown/comments", null), env))?.status,
    ).toBe(404);
    expect(
      (
        await handleJournalComments(
          request("/api/v1/journal/o-melodie-pentru-o-pauza-fara-ecrane/comments", null),
          env,
        )
      )?.status,
    ).toBe(200);
  });
});

describe("customer contact details and avatars", () => {
  const profilePath = "/api/v1/customer/profile";
  const avatarPath = profilePath + "/avatar";
  const details = {
    displayName: "Client editat",
    phone: "031 234 5678",
    address: {
      line1: "Strada Exemplului 12",
      city: "București",
      county: "București",
      sector: 3,
      postalCode: "030000",
    },
  };

  it("saves only the authenticated customer's profile and upserts one address", async () => {
    sql.exec("UPDATE review_accounts SET phone_e164='+40711700100' WHERE id='a'");
    expect((await handleCustomerProfile(request(profilePath, null), env))?.status).toBe(401);
    expect(
      (
        await handleCustomerProfile(
          request(profilePath, tokenA, "PUT", details, "https://other.test"),
          env,
        )
      )?.status,
    ).toBe(403);
    const forged = await handleCustomerProfile(
      request(profilePath, tokenA, "PUT", { ...details, accountId: "b" }),
      env,
    );
    expect(forged?.status).toBe(400);
    const invalidSector = { ...details, address: { ...details.address, sector: 7 } };
    expect(
      (await handleCustomerProfile(request(profilePath, tokenA, "PUT", invalidSector), env))
        ?.status,
    ).toBe(400);
    for (const displayName of ["Client editat", "Client actualizat"]) {
      const updated = (await handleCustomerProfile(
        request(profilePath, tokenA, "PUT", { ...details, displayName }),
        env,
      ))!;
      expect(updated.status).toBe(200);
      expect(await updated.json()).toMatchObject({
        data: { displayName, phone: "+40312345678", address: details.address },
      });
    }
    expect(sql.prepare("SELECT COUNT(*) AS n FROM customer_addresses").get()?.n).toBe(1);
    expect(
      sql.prepare("SELECT phone_e164 FROM review_accounts WHERE id='a'").get()?.phone_e164,
    ).toBe("+40711700100");
    const other = (await handleCustomerProfile(
      request(profilePath + "?accountId=a", tokenB),
      env,
    ))!;
    expect(other.headers.get("cache-control")).toBe("private, no-store");
    expect(await other.json()).toMatchObject({
      data: { accountId: "b", address: null, displayName: "Client b" },
    });
    expect(
      (
        await handleCustomerProfile(
          request(profilePath, tokenA, "PUT", { ...details, address: null }),
          env,
        )
      )?.status,
    ).toBe(200);
    expect(sql.prepare("SELECT count(*) AS n FROM customer_addresses").get()?.n).toBe(0);
    expect(sql.prepare("SELECT count(*) AS n FROM orders").get()?.n).toBe(2);
  });

  it("keeps partial profile details private and out of the checkout address", async () => {
    const incomplete = { line1: "Strada QA", city: "București", postalCode: "012" };
    const save = await handleCustomerProfile(
      request(profilePath, tokenA, "PUT", {
        displayName: "Client QA",
        phone: "",
        address: incomplete,
      }),
      env,
    );
    expect(save?.status).toBe(200);
    const mine = await handleCustomerProfile(request(profilePath), env);
    expect(await mine!.json()).toMatchObject({
      data: { displayName: "Client QA", phone: "", address: null, addressDraft: incomplete },
    });
    expect(
      await (await handleCustomerProfile(request(profilePath, tokenB), env))!.json(),
    ).toMatchObject({ data: { address: null, addressDraft: null } });
    const complete = await handleCustomerProfile(request(profilePath, tokenA, "PUT", details), env);
    expect(await complete!.json()).toMatchObject({
      data: { address: details.address, addressDraft: null },
    });
    const newerDraft = await handleCustomerProfile(
      request(profilePath, tokenA, "PUT", { address: incomplete }),
      env,
    );
    expect(await newerDraft!.json()).toMatchObject({
      data: { address: details.address, addressDraft: incomplete },
    });
    expect(sql.prepare("SELECT COUNT(*) AS n FROM customer_addresses").get()?.n).toBe(1);
  });

  it("synchronizes both birthday save routes with one private annual calendar entry", async () => {
    const rewards = "/api/v1/customer/rewards";
    const birthdayPath = rewards + "/birthday";
    const profileRequest = async (body?: unknown) =>
      (await handleCustomerProfile(request(profilePath, tokenA, body ? "PUT" : "GET", body), env))!;
    const dashboard = async (token = tokenA) =>
      (await (await handleCustomerLoyalty(request(rewards, token), env))!.json()) as {
        data: { calendar: Array<{ id: string; eventDay: number; eventMonth: number }> };
      };
    const updateBirthday = async (body: unknown) =>
      (await handleCustomerLoyalty(request(birthdayPath, tokenA, "PUT", body), env))!;
    expect((await profileRequest({ birthDate: "29/02/2001" })).status).toBe(400);
    expect((await profileRequest({ birthDate: "01/01/9999" })).status).toBe(400);
    expect(await (await profileRequest({ birthDate: "06/09/" })).json()).toMatchObject({
      error: { message: "Introdu o dată de naștere validă în formatul dd/mm/yyyy." },
    });
    expect((await updateBirthday({ birthDate: "31/04/2001" })).status).toBe(400);
    expect((await updateBirthday({ month: 2, day: 29 })).status).toBe(200);
    expect(await (await profileRequest()).json()).toMatchObject({
      data: { birthday: { day: 29, month: 2, year: null } },
    });
    expect((await profileRequest({ birthDate: "29/02/2000" })).status).toBe(200);
    expect((await updateBirthday({ month: 2, day: 29 })).status).toBe(200);
    expect(await (await profileRequest({ phone: "" })).json()).toMatchObject({
      data: { birthday: { day: 29, month: 2, year: 2000 } },
    });
    expect(
      (await dashboard()).data.calendar.filter((event) => event.id === "account-birthday"),
    ).toEqual([
      expect.objectContaining({
        eventMonth: 2,
        eventDay: 29,
        automatic: true,
        emailEnabled: false,
      }),
    ]);
    expect((await updateBirthday({ birthDate: "06/09/1997" })).status).toBe(200);
    expect(await (await profileRequest()).json()).toMatchObject({
      data: { birthday: { day: 6, month: 9, year: 1997 } },
    });
    expect(
      (await dashboard()).data.calendar.filter((event) => event.id === "account-birthday"),
    ).toEqual([expect.objectContaining({ eventMonth: 9, eventDay: 6 })]);
    expect((await dashboard(tokenB)).data.calendar.map((event) => event.id)).not.toContain(
      "account-birthday",
    );
    expect((await profileRequest({ birthDate: null })).status).toBe(200);
    expect((await dashboard()).data.calendar.map((event) => event.id)).toEqual([eventA]);
  });

  it("keeps uploaded avatars private and retires a replaced photo", async () => {
    const storage = new Map<string, Uint8Array<ArrayBuffer>>();
    const jpeg = new Uint8Array(readFileSync("public/brand/avatare/cutiuta.jpg"));
    Object.assign(env, {
      MEDIA: {
        put: async (key: string, value: Uint8Array<ArrayBuffer>) => storage.set(key, value),
        get: async (key: string) => {
          const value = storage.get(key);
          return value ? { body: new Blob([value]).stream() } : null;
        },
        delete: async (key: string) => storage.delete(key),
      },
    });
    const avatarRequest = request(avatarPath, tokenA, "PUT", { preset: "vulpea" });
    expect((await handleCustomerProfile(avatarRequest, env))?.status).toBe(200);
    const upload = (bytes: Uint8Array<ArrayBuffer>) =>
      new Request(`https://cutiutamagica.eu${avatarPath}`, {
        method: "POST",
        headers: {
          origin: "https://cutiutamagica.eu",
          "content-type": "image/jpeg",
          cookie: `cm_reviewer=${tokenA}`,
        },
        body: bytes,
      });
    expect((await handleCustomerProfile(upload(new Uint8Array(300000)), env))?.status).toBe(413);
    expect((await handleCustomerProfile(upload(jpeg.slice(0, -2)), env))?.status).toBe(415);
    const saved = (await handleCustomerProfile(upload(jpeg), env))!;
    expect(saved.status).toBe(200);
    const {
      data: { avatar },
    } = (await saved.json()) as { data: { avatar: { url: string } } };
    expect(avatar.url).toMatch(/^\/api\/v1\/customer\/profile\/avatar\?v=/);
    expect(avatar.url).not.toContain("private/");
    const photo = (await handleCustomerProfile(request(avatar.url), env))!;
    expect(photo.status).toBe(200);
    expect(photo.headers.get("cache-control")).toBe("private, no-store");
    expect(new Uint8Array(await photo.arrayBuffer())).toEqual(jpeg);
    expect((await handleCustomerProfile(request(avatar.url, tokenB), env))?.status).toBe(404);
    expect((await handleCustomerProfile(request(avatar.url, null), env))?.status).toBe(401);
    const changed = (await handleCustomerProfile(
      request(avatarPath, tokenA, "PUT", { preset: "bufnita" }),
      env,
    ))!;
    expect(await changed.json()).toMatchObject({ data: { avatar: { preset: "bufnita" } } });
    expect(storage.size).toBe(0);
    expect((await handleCustomerProfile(request(avatar.url), env))?.status).toBe(404);
  });
});

describe("saved gift plans, private collection evidence and delivery preferences", () => {
  it("stores multiple planned boxes and card preferences without first-calendar stars", async () => {
    sql.exec("UPDATE products SET storefront_state='available' WHERE slug='kitten'");
    for (const [personName, greetingCard] of [
      ["Plan one", true],
      ["Plan two", false],
    ] as const) {
      const response = await handleCustomerLoyalty(
        request("/api/v1/customer/gift-calendar", tokenA, "POST", {
          occasion: "birthday",
          personName,
          eventMonth: 2,
          eventDay: 14,
          productSlug: "kitten",
          greetingCard,
          emailEnabled: false,
        }),
        env,
      );
      expect(response?.status).toBe(201);
    }
    const dashboard = (await (await handleCustomerLoyalty(
      request("/api/v1/customer/rewards"),
      env,
    ))!.json()) as { data: { calendar: unknown[]; activities: { code: string }[] } };
    expect(dashboard.data.calendar).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          personName: "Plan one",
          productSlug: "kitten",
          greetingCard: true,
        }),
        expect.objectContaining({
          personName: "Plan two",
          productSlug: "kitten",
          greetingCard: false,
        }),
      ]),
    );
    expect(
      dashboard.data.activities.some((a: { code: string }) => a.code === "first_calendar_event"),
    ).toBe(false);
    expect(
      sql
        .prepare(
          "SELECT COUNT(*) AS n FROM magic_reward_activity_events WHERE activity_code='first_calendar_event'",
        )
        .get()?.n,
    ).toBe(0);
  });
  it("stores private evidence, credits exactly 15 after approval, and rejects duplicate or unowned evidence", async () => {
    sql.exec("UPDATE products SET storefront_state='available' WHERE slug='kitten'");
    const storage = new Map<string, Uint8Array>();
    Object.assign(env, {
      MEDIA: {
        put: async (k: string, v: Uint8Array) => storage.set(k, v),
        delete: async (k: string | string[]) => {
          for (const key of Array.isArray(k) ? k : [k]) storage.delete(key);
        },
      },
    });
    const path = "/api/v1/customer/rewards/collections";
    const options = (await (await handleCustomerRewardExtras(request(path), env))!.json()) as {
      data: { collections: { id: string; models: unknown[] }[] };
    };
    const collection = options.data.collections[0];
    expect(collection.models.length).toBeGreaterThan(0);
    const form = new FormData();
    form.set("collectionId", collection.id);
    form.set("note", "PRIVATE-COLLECTION-EVIDENCE");
    form.append(
      "photos",
      new File([readFileSync("public/brand/avatare/cutiuta.jpg")], "photo.jpg", {
        type: "image/jpeg",
      }),
    );
    function submit() {
      return new Request("https://cutiutamagica.eu" + path, {
        method: "POST",
        headers: { origin: "https://cutiutamagica.eu", cookie: `cm_reviewer=${tokenA}` },
        body: form,
      });
    }
    const result = await handleCustomerRewardExtras(submit(), env);
    expect(result?.status).toBe(201);
    const {
      data: { id },
    } = (await result!.json()) as { data: { id: string } };
    expect(storage.size).toBe(1);
    expect([...storage.keys()][0]).toMatch(/^private\/collection-evidence\//);
    expect(
      sql
        .prepare(
          "SELECT COUNT(*) AS n FROM magic_reward_activity_events WHERE activity_code='collection_completed'",
        )
        .get()?.n,
    ).toBe(0);
    expect((await handleCustomerRewardExtras(submit(), env))?.status).toBe(409);
    expect(
      await (await handleCustomerRewardExtras(request(path, tokenB), env))!.text(),
    ).not.toContain(id);
    const photo = sql
      .prepare("SELECT id FROM collection_reward_photos WHERE submission_id=?")
      .get(id)?.id;
    expect(
      (
        await handleCustomerRewardExtras(
          request(`/api/v1/admin/rewards/collections/photo/${photo}`, tokenB),
          env,
        )
      )?.status,
    ).toBe(401);
    sql.exec(
      "INSERT INTO admin_users(id,external_subject,email) VALUES('qa-moderator','qa-moderator','moderator@example.test')",
    );
    await moderateCollection(env.DB, id, "qa-moderator", "approved", 1, "Colecție verificată");
    expect(
      sql
        .prepare(
          "SELECT stars FROM magic_reward_activity_events WHERE review_account_id='a' AND activity_code='collection_completed'",
        )
        .get()?.stars,
    ).toBe(15);
    await expect(
      moderateCollection(env.DB, id, "qa-moderator", "approved", 1, ""),
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(
      sql
        .prepare(
          "SELECT COUNT(*) AS n FROM magic_reward_activity_events WHERE activity_code='collection_completed'",
        )
        .get()?.n,
    ).toBe(1);
  });
  it("issues a single private referral code to an eligible customer", async () => {
    sql.exec("UPDATE referral_campaigns SET status='active'");
    sql.exec("UPDATE magic_reward_activities SET enabled=1 WHERE code='referral_completed'");
    const path = "/api/v1/customer/rewards/referral";
    const unavailable = await handleCustomerRewardExtras(request(path, tokenA, "POST"), env);
    expect(await unavailable!.json()).toMatchObject({ data: { code: null, canGenerate: false } });
    sql.exec(
      "UPDATE orders SET fulfillment_status='delivered',order_status='completed',payment_status='paid',customer_email='a@example.test' WHERE id='order-a'",
    );
    const issued = await handleCustomerRewardExtras(request(path, tokenA, "POST"), env);
    expect(issued?.status).toBe(200);
    const body = (await issued!.json()) as { data: { code: { code: string } } };
    expect(body.data.code.code).toMatch(/^MAGIC-/);
    expect(
      await (await handleCustomerRewardExtras(request(path, tokenA, "POST"), env))!.json(),
    ).toMatchObject({ data: { code: { code: body.data.code.code } } });
    expect(
      await (await handleCustomerRewardExtras(request(path, tokenB, "POST"), env))!.json(),
    ).toMatchObject({ data: { code: null } });
    expect(
      sql.prepare("SELECT COUNT(*) AS n FROM referral_codes WHERE source_order_id='order-a'").get()
        ?.n,
    ).toBe(1);
  });
  it("saves a separate courier recipient without renaming the account", async () => {
    const path = "/api/v1/customer/profile";
    const response = await handleCustomerProfile(
      request(path, tokenA, "PUT", {
        displayName: "Client a",
        phone: "0711111111",
        address: {
          recipientName: "Destinatar QA",
          recipientPhone: "0722222222",
          line1: "Strada QA 10",
          city: "Bucuresti",
          county: "Bucuresti",
          postalCode: "030000",
          sector: 3,
        },
      }),
      env,
    );
    expect(response?.status).toBe(200);
    expect(await response!.json()).toMatchObject({
      data: {
        displayName: "Client a",
        phone: "+40711111111",
        address: {
          recipientName: "Destinatar QA",
          recipientPhone: "+40722222222",
          line1: "Strada QA 10",
        },
      },
    });
  });
  it("validates locker IDs against the directories, saves both providers privately and keeps the address separate", async () => {
    const cache = new Map<string, string>();
    cache.set(
      "smartship:easyboxes:v2",
      JSON.stringify([
        {
          id: 88,
          name: "Easybox QA",
          address: "Strada QA 2",
          city: "Bucuresti",
          county: "Bucuresti",
          postalCode: "030000",
          latitude: 44.4,
          longitude: 26.1,
          supportsCashOnDelivery: true,
        },
      ]),
    );
    Object.assign(env, {
      CACHE: {
        get: async (k: string, t?: string) =>
          cache.has(k) ? (t === "json" ? JSON.parse(cache.get(k)!) : cache.get(k)) : null,
        put: async (k: string, v: string) => {
          cache.set(k, v);
        },
        delete: async (k: string) => cache.delete(k),
      },
    });
    vi.mocked(fetch).mockImplementation(async (url) => {
      expect(String(url)).toContain("https://api.fancourier.ro/reports/map/pickup-points");
      return Response.json({
        data: {
          fanbox: [
            {
              id: "F1000005",
              name: "FANbox QA",
              address: "Bucuresti, Bucuresti, Strada QA 1, 030000",
              latitude: 44.4,
              longitude: 26.1,
            },
          ],
        },
      });
    });
    const path = "/api/v1/customer/delivery/lockers";
    for (const [provider, id] of [
      ["sameday", "88"],
      ["fanbox", "F1000005"],
    ]) {
      const list = await handleCustomerDelivery(
        request(path + `?provider=${provider}&q=Bucuresti`),
        env,
      );
      expect(list?.status).toBe(200);
      expect(
        (
          await handleCustomerDelivery(
            request(path, tokenA, "PUT", { provider, id: "NONEXISTENT", query: "Bucuresti" }),
            env,
          )
        )?.status,
      ).toBe(409);
      expect(
        (
          await handleCustomerDelivery(
            request(path, tokenA, "PUT", { provider, id, query: "Bucuresti" }),
            env,
          )
        )?.status,
      ).toBe(200);
    }
    const owner = (await (await handleCustomerDelivery(request(path), env))!.json()) as {
      data: unknown[];
    };
    expect(owner.data).toHaveLength(2);
    const other = (await (await handleCustomerDelivery(request(path, tokenB), env))!.json()) as {
      data: unknown[];
    };
    expect(other.data).toEqual([]);
    expect(
      (await handleCustomerDelivery(request(path + "?provider=fanbox", tokenB, "DELETE"), env))
        ?.status,
    ).toBe(200);
    expect(
      sql
        .prepare("SELECT COUNT(*) AS n FROM customer_saved_lockers WHERE review_account_id='a'")
        .get()?.n,
    ).toBe(2);
  });
});
