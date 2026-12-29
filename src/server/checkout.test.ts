import { registerSamedayAwb } from "./services/sameday-eawb-fulfillment";
import { getAdminCommerceOperations } from "@/server/db/commerce-operations.repository";
import { handleOrderTracking } from "./api/order-tracking";
import { orderTrackingLink } from "./services/order-tracking";
import { handleCartSession, convertCartSession, expireCartSessions } from "./api/cart-session";
import { readCartFragrance, withCartFragrance } from "./services/cart-fragrance";
import { guardSecurityEdge } from "./security/edge";
import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { createWebsiteOrder, checkoutSubtotal } from "./db/order.repository";
import { websiteOrderInputSchema } from "@/lib/order-contracts";
import { handlePayments, safeCheckoutUrl } from "./api/payments";
import { handleApiRequest } from "./api/router";
import { findAdminOrder, updateOrderStatus } from "./db/admin.repository";
import { digest } from "./review-accounts";
import { handleCommerceApi } from "./api/commerce";
import { handleCheckoutAdmin } from "./api/checkout-admin";
import { handleShippingCheckout } from "./api/shipping-checkout";
import { handleAdminShippingLabel } from "./api/admin-shipping-label";
import type { CommercePublicConfig } from "@/lib/commerce-operations-contracts";
import type { CheckoutSettings } from "@/lib/checkout-settings";
import { checkoutSettingsSchema } from "@/lib/checkout-settings";
import { shippingFingerprint } from "./services/shipping-fingerprint";
import { hmacHex, type CommerceEnv } from "./integrations/provider-runtime";
import { createStripeCheckoutSession, verifyStripeWebhook } from "./integrations/stripe";
import { checkoutReadiness } from "./services/checkout-readiness";
import { issueSmartShipAwb, reconcileSmartShipAwb } from "./services/smartship-fulfillment";
import {
  createStripeCardSetup,
  completeStripeCardSetup,
  removeStripeCard,
} from "./services/customer-stripe-cards";
import {
  sendReturnAcknowledgementForId,
  sendOrderConfirmation,
  sendOrderOwnerNotification,
} from "./integrations/resend";
import { deliverOrderConfirmation, deliverOrderEmail } from "./queue/order-email";
import { customerEmailSummary } from "./services/email-monitoring";
import { evaluateCheckoutCode, issuePostDeliveryReferral } from "./services/referrals";
import {
  awardMagicStarsForApprovedReview,
  awardMagicStarsForDeliveredOrder,
  awardMagicStarsForShare,
  magicRewardsDashboard,
  processBirthdayRewards,
  redeemMagicStars,
  saveGiftProfile,
} from "./services/magic-rewards";
vi.mock("@/lib/admin-auth", () => ({
  authenticateAdminRequest: vi.fn(async () => ({
    id: "test-admin",
    email: "test@example.test",
    permissions: ["inventory.write", "catalog.write"],
  })),
}));
let sqlite: DatabaseSync;
class Statement {
  private args: Record<string, SQLInputValue> = {};
  constructor(private sql: string) {}
  bind(...args: SQLInputValue[]) {
    this.args = Object.fromEntries(args.map((v, i) => [`?${i + 1}`, v]));
    return this;
  }
  execute() {
    const q = sqlite.prepare(this.sql);
    if (/^\s*SELECT/i.test(this.sql))
      return { success: true, results: q.all(this.args), meta: { changes: 0 } };
    const result = q.run(this.args);
    return { success: true, meta: { changes: Number(result.changes) } };
  }
  async run() {
    return this.execute();
  }
  async all() {
    return { results: sqlite.prepare(this.sql).all(this.args) };
  }
  async first() {
    return sqlite.prepare(this.sql).get(this.args) ?? null;
  }
}
function bindings() {
  const cache = new Map<string, string>();
  return {
    DB: {
      prepare: (sql: string) => new Statement(sql),
      async batch(statements: Statement[]) {
        sqlite.exec("BEGIN");
        try {
          const results = statements.map((s) => s.execute());
          sqlite.exec("COMMIT");
          return results;
        } catch (e) {
          sqlite.exec("ROLLBACK");
          throw e;
        }
      },
    },
    CACHE: {
      async get(k: string) {
        return cache.get(k) ?? null;
      },
      async put(k: string, v: string) {
        cache.set(k, v);
      },
      async delete(k: string) {
        cache.delete(k);
      },
    },
    MEDIA: {
      async put(_key: string, body: ReadableStream) {
        return { size: (await new Response(body).arrayBuffer()).byteLength };
      },
      async delete() {},
    },
  } as unknown as Env;
}

let env: CommerceEnv;
beforeEach(() => {
  sqlite = new DatabaseSync(":memory:");
  const files = readdirSync(resolve("cloudflare/d1/migrations"))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const f of files.filter((f) => f < "0019"))
    sqlite.exec(readFileSync(resolve("cloudflare/d1/migrations", f), "utf8"));
  for (const f of ["0001_music_boxes.sql", "0002_vinted_catalog.sql", "0003_vinted_prices.sql"])
    sqlite.exec(readFileSync(resolve("cloudflare/d1/seed", f), "utf8"));
  for (const f of files.filter((f) => f >= "0019"))
    sqlite.exec(readFileSync(resolve("cloudflare/d1/migrations", f), "utf8"));
  sqlite.exec(
    "INSERT INTO admin_users(id,external_subject,email) VALUES('test-admin','test-admin','test@example.test')",
  );
  sqlite.exec(
    "UPDATE shipping_policy_configs SET validation_status='verified',standard_price_bani=1900,free_over_bani=NULL WHERE code='RO_STANDARD'",
  );
  const settings = checkoutSettingsSchema.parse({
    stripe: { enabled: true, acceptanceTestReference: "local-test" },
  });
  sqlite
    .prepare(
      "INSERT INTO operational_settings(key,value_json,updated_at) VALUES('commerce.checkout',?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))",
    )
    .run(JSON.stringify(settings));
  env = {
    ...bindings(),
    COMMERCE_EVENTS: { send: vi.fn(async () => undefined) },
    APP_ENV: "development",
    PUBLIC_SITE_URL: "https://shop.test",
    STRIPE_SECRET_KEY: "sk_test_fixture",
    STRIPE_WEBHOOK_SECRET: "whsec_fixture",
  } as unknown as CommerceEnv;
});
afterEach(() => {
  sqlite.close();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
function input() {
  return websiteOrderInputSchema.parse({
    idempotencyKey: crypto.randomUUID(),
    customer: {
      name: "Test Local",
      email: "test@example.test",
      phone: "0712345678",
      address: "Strada Test 10",
      city: "Cluj-Napoca",
      county: "Cluj",
      postalCode: "400001",
      notes: "",
    },
    paymentMethod: "card",
    paymentProvider: "stripe",
    shippingOption: "home_delivery",
    checkoutConsentAccepted: true,
    checkoutConsentVersion: "2026.09",
    items: [{ productId: "hp-keeper", quantity: 1 }],
  });
}
function request(path: string, body: unknown, method = "POST") {
  return new Request(`https://shop.test${path}`, {
    method,
    headers: { origin: "https://shop.test", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}
async function order() {
  return createWebsiteOrder(env.DB, input());
}
function stripeFetch(url = "https://checkout.stripe.com/c/pay/cs_test_local") {
  const fetcher = vi.fn(async (_request: string | URL | Request, _options?: RequestInit) =>
    Response.json({ id: "cs_test_local", url }),
  );
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}
async function start() {
  const created = await order();
  stripeFetch();
  const response = await handlePayments(request("/api/v1/payments/checkout", created), env);
  expect(response!.status).toBe(200);
  return created;
}
async function event(
  created: Awaited<ReturnType<typeof order>>,
  extra: Record<string, unknown> = {},
  id = "evt_local",
  live = false,
  ctx?: Pick<ExecutionContext, "waitUntil">,
) {
  const body = JSON.stringify({
    id,
    type: "checkout.session.completed",
    livemode: live,
    data: {
      object: {
        id: "cs_test_local",
        payment_status: "paid",
        amount_total: Math.round(created.total * 100),
        currency: "ron",
        ...extra,
      },
    },
  });
  const t = String(Math.floor(Date.now() / 1000));
  const signature = await hmacHex(env.STRIPE_WEBHOOK_SECRET!, `${t}.${body}`);
  return handlePayments(
    new Request("https://shop.test/api/v1/webhooks/stripe", {
      method: "POST",
      headers: { "stripe-signature": `t=${t},v1=${signature}`, "content-type": "application/json" },
      body,
    }),
    env,
    ctx,
  );
}
function storedPayment(id: string) {
  return sqlite.prepare("SELECT payment_status FROM orders WHERE id=?").get(id)!.payment_status;
}

describe("secure checkout", () => {
  it("accepts and reserves the new romantic music box at the verified website price", async () => {
    const created = await createWebsiteOrder(env.DB, {
      ...input(),
      items: [{ productId: "falling-in-love", quantity: 1 }],
    });
    expect(created.subtotal).toBe(119);
    expect(
      sqlite
        .prepare("SELECT sku, unit_price_bani, quantity FROM order_items WHERE order_id=?")
        .get(created.orderId),
    ).toEqual({
      sku: "CM-FALLING-IN-LOVE",
      unit_price_bani: 11900,
      quantity: 1,
    });
    expect(
      sqlite
        .prepare(
          "SELECT on_hand_quantity, reserved_quantity FROM inventory_levels WHERE variant_id='variant_falling_in_love_standard'",
        )
        .get(),
    ).toEqual({ on_hand_quantity: 10, reserved_quantity: 1 });
  });

  it("keeps a new card checkout provisional until the processor confirms payment", async () => {
    const waitUntil = vi.fn((_promise: Promise<unknown>) => undefined);
    const response = await handleApiRequest(request("/api/v1/orders", input()), env, {
      waitUntil,
    } as unknown as ExecutionContext);
    expect(response?.status).toBe(201);
    const created = (await response!.json()) as { data: { orderId: string } };
    expect(env.COMMERCE_EVENTS.send).not.toHaveBeenCalled();
    expect(waitUntil).not.toHaveBeenCalled();
    const row = sqlite
      .prepare(
        `SELECT o.payment_status, o.order_status, c.order_count, c.lifetime_value_bani
       FROM orders o JOIN customers c ON c.id=o.customer_id WHERE o.id=?`,
      )
      .get(created.data.orderId)!;
    expect(row).toMatchObject({
      payment_status: "unpaid",
      order_status: "pending",
      order_count: 0,
      lifetime_value_bani: 0,
    });
  });
  it("blocks admin processing of an unpaid card checkout", async () => {
    const created = await order();
    await expect(
      updateOrderStatus(env.DB, {
        orderId: created.orderId,
        status: "Procesare",
        expectedVersion: 1,
        actorId: "test-admin",
        requestId: crypto.randomUUID(),
      }),
    ).rejects.toThrow("ORDER_PAYMENT_NOT_CONFIRMED");
  });
  it("recognizes a restricted Stripe key only in its matching environment", async () => {
    env.APP_ENV = "production";
    env.STRIPE_SECRET_KEY = "rk_live_fixture";
    sqlite
      .prepare(
        "INSERT INTO operational_settings(key,value_json,updated_at) VALUES('finance',?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))",
      )
      .run(JSON.stringify({ stripeAccount: "acct_CutiutaMagica" }));
    expect((await checkoutReadiness(env)).configured.stripe).toBe(true);
    env.STRIPE_SECRET_KEY = "rk_test_fixture";
    expect((await checkoutReadiness(env)).configured.stripe).toBe(false);
  });
  it("never starts a live Stripe payment with a key from another account", async () => {
    env.APP_ENV = "production";
    env.STRIPE_SECRET_KEY = "sk_live_fixture";
    sqlite
      .prepare(
        "INSERT INTO operational_settings(key,value_json,updated_at) VALUES('finance',?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))",
      )
      .run(JSON.stringify({ stripeAccount: "acct_CutiutaMagica" }));
    const fetcher = vi.fn(async () =>
      Response.json({ id: "acct_Avyron", country: "RO", charges_enabled: true }),
    );
    vi.stubGlobal("fetch", fetcher);
    await expect(
      createStripeCheckoutSession(env, {
        orderId: crypto.randomUUID(),
        orderNumber: "CM-TEST",
        customerEmail: "client@example.test",
        amountBani: 12000,
        currency: "RON",
        description: "Comandă test",
      }),
    ).rejects.toMatchObject({ code: "STRIPE_ACCOUNT_MISMATCH" });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("keeps the operational schema marker aligned with the latest D1 migration", () => {
    const latest = readdirSync(resolve("cloudflare/d1/migrations"))
      .filter((file) => /^\d{4}_.*\.sql$/.test(file))
      .sort()
      .at(-1)!;
    const marker = sqlite
      .prepare("SELECT value FROM schema_metadata WHERE key='schema_version'")
      .get()?.value;
    expect(Number(marker)).toBe(Number(latest.slice(0, 4)));
  });

  it("keeps guest orders separate when two buyers provide the same phone number", async () => {
    const first = await createWebsiteOrder(env.DB, input());
    const second = await createWebsiteOrder(env.DB, {
      ...input(),
      idempotencyKey: crypto.randomUUID(),
      customer: {
        ...input().customer,
        name: "Alt cumpărător",
        email: "alt@example.test",
      },
    });
    const firstCustomer = sqlite
      .prepare("SELECT customer_id FROM orders WHERE id=?1")
      .get(first.orderId) as { customer_id: string };
    const secondCustomer = sqlite
      .prepare("SELECT customer_id FROM orders WHERE id=?1")
      .get(second.orderId) as { customer_id: string };
    expect(secondCustomer.customer_id).not.toBe(firstCustomer.customer_id);
  });

  it("exposes only the guest tracking projection and rejects tampering", async () => {
    const created = await order();
    const trackingEnv = { ...env, INTEGRATION_ENCRYPTION_KEY: "disposable-test-key" };
    const link = await orderTrackingLink(trackingEnv, created.orderId);
    expect(link).toBeTruthy();
    const token = link!.split("/").at(-1)!;
    const response = (await handleOrderTracking(
      new Request("https://cutiutamagica.eu/api/v1/order-tracking/" + token),
      trackingEnv,
    ))!;
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    const body = await response.text();
    expect(body).toContain(created.orderNumber);
    expect(body).not.toContain("test@example.test");
    expect(body).not.toContain("public_token");
    expect(body).not.toContain("customer_email");
    const forged = (await handleOrderTracking(
      new Request("https://cutiutamagica.eu/api/v1/order-tracking/" + token.slice(0, -1) + "x"),
      trackingEnv,
    ))!;
    expect(forged.status).toBe(404);
  });

  it.each(["stars", "voucher"] as const)(
    "issues referrals after delivery with a %s snapshot and no duplicate reward",
    async (rewardKind) => {
      const source = await order();
      expect(await issuePostDeliveryReferral(env.DB, source.orderId)).toEqual({
        invitation: null,
        advocateReward: null,
      });

      sqlite
        .prepare(
          "UPDATE orders SET order_status='completed',fulfillment_status='delivered' WHERE id=?",
        )
        .run(source.orderId);
      const issued = await issuePostDeliveryReferral(env.DB, source.orderId);
      expect(issued.invitation?.code).toMatch(/^MAGIC-[A-F0-9]{8}$/);
      expect(issued.advocateReward).toBeNull();

      const subtotal = await checkoutSubtotal(env.DB, input().items);
      await expect(
        evaluateCheckoutCode(env.DB, issued.invitation!.code, subtotal, {
          email: "test@example.test",
          phone: "0712345678",
        }),
      ).rejects.toThrow("nu poate fi folosit");

      const friendInput = websiteOrderInputSchema.parse({
        ...input(),
        idempotencyKey: crypto.randomUUID(),
        promotionCode: issued.invitation!.code,
        customer: {
          ...input().customer,
          name: "Prieten Test",
          email: "friend@example.test",
          phone: "0722222222",
        },
      });
      const referred = await createWebsiteOrder(env.DB, friendInput);
      expect(referred.discount).toBeGreaterThanOrEqual(15);
      expect(
        sqlite
          .prepare("SELECT status FROM referral_redemptions WHERE referred_order_id=?")
          .get(referred.orderId)!.status,
      ).toBe("reserved");

      sqlite
        .prepare(
          "UPDATE orders SET order_status='completed',fulfillment_status='delivered' WHERE id=?",
        )
        .run(referred.orderId);
      const stored = sqlite
        .prepare(
          "SELECT advocate_reward_kind,advocate_reward_stars FROM referral_redemptions WHERE referred_order_id=?",
        )
        .get(referred.orderId)!;
      expect(stored.advocate_reward_kind).toBe("stars");
      expect(stored.advocate_reward_stars).toBe(30);
      if (rewardKind === "voucher")
        sqlite
          .prepare(
            "UPDATE referral_redemptions SET advocate_reward_kind='voucher',advocate_reward_stars=0 WHERE referred_order_id=?",
          )
          .run(referred.orderId);
      const rewarded = await issuePostDeliveryReferral(env.DB, referred.orderId);
      if (rewardKind === "stars") {
        expect(rewarded.advocateReward).toMatchObject({ code: null, valueBani: 0, stars: 30 });
        expect(
          sqlite
            .prepare(
              "SELECT count(*) n FROM promotion_codes WHERE promotion_id='promotion_referral_advocate_15'",
            )
            .get()!.n,
        ).toBe(0);
        // A later administrative change must not alter this confirmed reward snapshot.
        sqlite.exec("UPDATE magic_reward_activities SET stars=40 WHERE code='referral_completed'");
      } else {
        expect(rewarded.advocateReward?.code).toMatch(/^POVESTE-[A-F0-9]{8}$/);
        expect(rewarded.advocateReward?.valueBani).toBe(1500);
      }
      sqlite
        .prepare(
          "INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt) VALUES('referral-advocate','test@example.test','Advocate local','unused','unused')",
        )
        .run();
      // Account creation after the qualifying order must still receive its reward once.
      await issuePostDeliveryReferral(env.DB, referred.orderId);
      await issuePostDeliveryReferral(env.DB, referred.orderId);
      const events = sqlite
        .prepare(
          "SELECT stars FROM magic_reward_activity_events WHERE review_account_id='referral-advocate' AND activity_code='referral_completed'",
        )
        .all();
      expect(events).toHaveLength(rewardKind === "stars" ? 1 : 0);
      if (rewardKind === "stars") expect(events[0].stars).toBe(30);

      expect((await issuePostDeliveryReferral(env.DB, referred.orderId)).advocateReward).toBeNull();
    },
  );

  it("registers and acknowledges a reason-free withdrawal just once on retry", async () => {
    const created = await order();
    const enqueue = vi.fn(async () => {});
    env.COMMERCE_EVENTS = { send: enqueue } as unknown as Queue;
    const send = vi.fn(async (_message: EmailMessageBuilder) => ({ messageId: "local-return" }));
    env.EMAIL = { send } as unknown as SendEmail;
    const declaration = {
      submissionKey: crypto.randomUUID(),
      orderNumber: created.orderNumber,
      customerName: "Test Local",
      email: "test@example.test",
      requestType: "withdrawal",
      preferredResolution: "refund",
      policyAccepted: true,
    };
    const submit = () =>
      handleCommerceApi(request("/api/v1/returns", declaration), env, {} as ExecutionContext);
    const first = await submit(),
      repeat = await submit();
    expect(first?.status).toBe(201);
    expect(repeat?.status).toBe(200);
    const receipt = (
      (await first!.json()) as { data: { returnNumber: string; submittedAt: string } }
    ).data;
    expect(((await repeat!.json()) as { data: unknown }).data).toMatchObject({
      returnNumber: receipt.returnNumber,
      submittedAt: receipt.submittedAt,
    });
    expect(enqueue).toHaveBeenCalledTimes(1);
    const saved = sqlite
      .prepare("SELECT id FROM return_requests WHERE order_id=?")
      .get(created.orderId)!;
    await sendReturnAcknowledgementForId(env, String(saved.id));
    const email = send.mock.calls[0][0];
    expect(email.text).toContain(created.orderNumber);
    expect(email.text).toContain("Înregistrată la:");
    expect(email.text).not.toContain("\\n");
    expect(
      sqlite.prepare("SELECT reason FROM return_requests WHERE order_id=?").all(created.orderId),
    ).toEqual([{ reason: "Retragere fără motiv" }]);
  });

  it("keeps optional return collection details in the private return record", async () => {
    const created = await order();
    const enqueue = vi.fn(async () => {});
    env.COMMERCE_EVENTS = { send: enqueue } as unknown as Queue;
    const send = vi.fn(async (_message: EmailMessageBuilder) => ({ messageId: "local-return" }));
    env.EMAIL = { send } as unknown as SendEmail;
    const declaration = {
      submissionKey: crypto.randomUUID(),
      orderNumber: created.orderNumber,
      customerName: "Test Local",
      email: "test@example.test",
      requestType: "withdrawal",
      preferredResolution: "refund",
      policyAccepted: true,
      handoff: {
        method: "courier",
        address: "Strada Colectare Test 31",
        city: "Cluj-Napoca",
        county: "Cluj",
        availability: "Marți după 16:00",
        instructions: "Intrarea laterală",
      },
    };
    const submit = (body: object) =>
      handleCommerceApi(request("/api/v1/returns", body), env, {} as ExecutionContext);

    const invalid = await submit({ ...declaration, handoff: { method: "courier" } });
    expect(invalid?.status).toBe(400);
    const first = await submit(declaration);
    const retry = await submit(declaration);
    expect(first?.status).toBe(201);
    expect(retry?.status).toBe(200);
    expect(await first!.text()).not.toContain(declaration.handoff.address);
    expect(enqueue).toHaveBeenCalledTimes(1);

    const operations = await getAdminCommerceOperations(env.DB);
    expect(operations.returnRequests).toHaveLength(1);
    expect(operations.returnRequests[0].handoff).toEqual(declaration.handoff);
    await sendReturnAcknowledgementForId(env, operations.returnRequests[0].id);
    expect(send.mock.calls[0][0].text).not.toContain(declaration.handoff.address);
  });

  it("sends one idempotent internal order email to the configured owner inbox", async () => {
    env.RESEND_API_KEY = "re_test_fixture";
    const created = await order();
    sqlite
      .prepare("UPDATE orders SET payment_status='paid', paid_bani=total_bani WHERE id=?")
      .run(created.orderId);
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ id: "email-order-owner" }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetcher);

    await sendOrderOwnerNotification(env, created.orderId);

    expect(fetcher).toHaveBeenCalledTimes(1);
    const init = (fetcher.mock.calls as unknown as Array<[string, RequestInit]>)[0][1];
    const body = JSON.parse(String(init.body));
    expect(body.to).toEqual(["cutiutamagicaofficial@gmail.com"]);
    expect(body.subject).toContain(created.orderNumber);
    expect(body.subject).toMatch(/^\[Magazin online\]/);
    expect(body.text.startsWith("Magazin online")).toBe(true);
    expect(body.html).toContain("Produse comandate</h2>");
    expect(body.html).toContain("/admin/orders?orderId=" + created.orderId);
    expect(body.text).toContain("panoul intern Cutiuța Magică");
    expect(body.text).toContain("Stare plată:");
    expect(new Headers(init.headers).get("idempotency-key")).toBe(
      `order-owner-notification/${created.orderId}`,
    );
  });

  it("distinguishes Resend acceptance from verified delivery and ignores replayed events", async () => {
    env.RESEND_API_KEY = "re_test_fixture";
    env.RESEND_WEBHOOK_SECRET = "whsec_" + btoa("w".repeat(32));
    const { handleRecoveryWebhook } = await import("./services/cart-recovery-webhook");
    const { createHmac } = await import("node:crypto");
    const provider = vi.fn(async (_url: string, _init: RequestInit) =>
      Response.json({ id: "welcome-mail-id" }),
    );
    vi.stubGlobal("fetch", provider);
    sqlite.exec(
      "INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt) VALUES('welcome-id','buyer@example.test','Test','x','x')",
    );
    await deliverOrderEmail(env, "welcome-id", "customer.welcome");
    expect(provider).toHaveBeenCalledTimes(1);
    expect(provider.mock.calls[0][0]).toBe("https://api.resend.com/emails");
    expect(JSON.parse(String(provider.mock.calls[0][1].body))).toMatchObject({
      to: ["buyer@example.test"],
      reply_to: "contact@cutiutamagica.eu",
    });
    const report = async () =>
      (await customerEmailSummary(env.DB)).find((r) => r.stage === "customer.welcome");
    expect(await report()).toMatchObject({ accepted: 1, delivered: 0, issues: 0 });
    const event = async (type: string) => {
      const body = JSON.stringify({ type, data: { email_id: "welcome-mail-id" } });
      const timestamp = String(Math.floor(Date.now() / 1000));
      const id = "evt-" + type;
      const signature = createHmac("sha256", "w".repeat(32))
        .update([id, timestamp, body].join("."))
        .digest("base64");
      const headers = {
        "svix-id": id,
        "svix-timestamp": timestamp,
        "svix-signature": "v1," + signature,
      };
      const response = await handleRecoveryWebhook(
        new Request("https://shop.test/api/v1/webhooks/resend", { method: "POST", headers, body }),
        env,
      );
      expect(response?.status).toBe(200);
    };
    await event("email.delivered");
    await event("email.delivered");
    expect(await report()).toMatchObject({ accepted: 1, delivered: 1, issues: 0 });
    await event("email.complained");
    await event("email.delivered");
    expect(await report()).toMatchObject({ accepted: 1, delivered: 0, issues: 1 });
  });

  it("sends a welcome once and ignores blocked accounts, stale quotes and cancelled requests", async () => {
    const send = vi.fn(async (_message: EmailMessageBuilder) => ({
      messageId: crypto.randomUUID(),
    }));
    env.EMAIL = { send } as unknown as SendEmail;
    sqlite.exec(`INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt) VALUES
      ('member','member@example.test','Test','x','x'),('blocked','blocked@example.test','Test','x','x');
      UPDATE review_accounts SET status='blocked' WHERE id='blocked';
      INSERT INTO corporate_requests(id,details_json) VALUES
        ('quote','{"email":"business@example.test","quantity":20,"lang":"en","notes":"private notes"}'),
        ('stale','{"email":"stale@example.test","quantity":5}');
      UPDATE corporate_requests SET status='declined' WHERE id='stale';
      INSERT INTO personalization_requests(id,customer_name,email,phone,box_color,melody,lid_image_r2_key,lid_image_mime,lid_image_original_name,total_bani,consent_processing)
        VALUES('custom','Client','art@example.test','0700000000','black','melody-1','private/image','image/png','original.png',18900,1),
        ('abandoned','Client','unused@example.test','0700000000','black','melody-1','private/image2','image/png','second.png',18900,1);
      UPDATE personalization_requests SET status='cancelled' WHERE id='abandoned';`);
    await Promise.all([
      deliverOrderEmail(env, "member", "customer.welcome"),
      deliverOrderEmail(env, "member", "customer.welcome"),
    ]);
    await deliverOrderEmail(env, "blocked", "customer.welcome");
    await deliverOrderEmail(env, "stale", "customer.corporate");
    await deliverOrderEmail(env, "quote", "customer.corporate");
    await deliverOrderEmail(env, "abandoned", "customer.personalization");
    await deliverOrderEmail(env, "custom", "customer.personalization");
    sqlite.exec(
      "UPDATE personalization_requests SET status='approved' WHERE id='custom';UPDATE personalization_requests SET status='in_production' WHERE id='custom'",
    );
    await deliverOrderEmail(env, "custom", "customer.production");
    await deliverOrderEmail(env, "custom", "customer.production");
    expect(send.mock.calls.map(([m]) => m.to)).toEqual([
      "member@example.test",
      "business@example.test",
      "art@example.test",
      "art@example.test",
    ]);
    expect(send.mock.calls[0][0].text).toContain("https://shop.test/cont");
    expect(send.mock.calls[1][0].text).toContain("No payment is due");
    expect(send.mock.calls[2][0].text).toContain("cererea de personalizare");
    expect(send.mock.calls[3][0].text).toContain("a intrat în producție");
    expect(JSON.stringify(send.mock.calls)).not.toMatch(
      /private notes|original.png|private\/image/,
    );
    const rows = await customerEmailSummary(env.DB);
    expect(rows.find((r) => r.stage === "customer.welcome")).toMatchObject({
      accepted: 1,
      skipped: 1,
      pending: 0,
    });
  });

  it("queues only opaque identifiers and respects disabled customer mail", async () => {
    sqlite.exec(`INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt) VALUES ('signup','hidden@example.test','Test','x','x');
      INSERT OR REPLACE INTO operational_settings(key,value_json,updated_at) VALUES('email','{"customerEmailsEnabled":false}',CURRENT_TIMESTAMP)`);
    const send = vi.fn(async (_m: EmailMessageBuilder) => ({ messageId: crypto.randomUUID() }));
    const sendBatch = vi.fn(async () => undefined);
    env.EMAIL = { send } as unknown as SendEmail;
    env.COMMERCE_EVENTS = { sendBatch } as unknown as Queue;
    const { enqueueOrderEmails } = await import("./queue/order-email");
    await enqueueOrderEmails(env, "signup");
    expect(sendBatch).toHaveBeenCalledWith([
      { body: { version: 7, type: "customer.welcome", orderId: "signup" } },
    ]);
    await deliverOrderEmail(env, "signup", "customer.welcome");
    expect(send).not.toHaveBeenCalled();
    expect(
      (await customerEmailSummary(env.DB)).find((r) => r.stage === "customer.welcome"),
    ).toMatchObject({ skipped: 1, accepted: 0 });
  });

  it("confirms a corporate bank transfer only on conversion and never claims it is paid", async () => {
    const send = vi.fn(async (_m: EmailMessageBuilder) => ({ messageId: crypto.randomUUID() }));
    env.EMAIL = { send } as unknown as SendEmail;
    const created = await order();
    sqlite
      .prepare("UPDATE orders SET payment_method_requested='bank_transfer' WHERE id=?")
      .run(created.orderId);
    sqlite
      .prepare("INSERT INTO order_tags(order_id,tag) VALUES(?,'corporate_b2b')")
      .run(created.orderId);
    sqlite.exec(
      `INSERT INTO corporate_requests(id,details_json) VALUES('request','{"email":"test@example.test","quantity":10}'); UPDATE corporate_requests SET status='approved' WHERE id='request'`,
    );
    await deliverOrderEmail(env, created.orderId, "customer.confirmation");
    expect(send).not.toHaveBeenCalled();
    sqlite
      .prepare("UPDATE corporate_requests SET status='ordered',order_id=? WHERE id=?")
      .run(created.orderId, "request");
    await deliverOrderEmail(env, "request", "customer.corporate");
    await deliverOrderEmail(env, created.orderId, "customer.confirmation");
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].text).toContain("conform ofertei acceptate");
    expect(send.mock.calls[0][0].text).not.toContain("plată confirmată");
  });

  it("uses Cloudflare Email Sending first and does not duplicate an order confirmation", async () => {
    const send = vi.fn(async (_message: EmailMessageBuilder) => ({
      messageId: "cf-message-order",
    }));
    env.EMAIL = { send } as unknown as SendEmail;
    const created = await order();
    sqlite
      .prepare("UPDATE orders SET payment_status='paid', paid_bani=total_bani WHERE id=?")
      .run(created.orderId);

    await sendOrderConfirmation(env, created.orderId);
    await sendOrderConfirmation(env, created.orderId);

    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toMatchObject({
      from: { email: "contact@cutiutamagica.eu", name: "Cutiuța Magică" },
      to: "test@example.test",
      replyTo: "contact@cutiutamagica.eu",
      subject: `Am primit comanda ta ${created.orderNumber}`,
    });
    expect(send.mock.calls[0][0].text).toContain("În comanda ta");
    expect(send.mock.calls[0][0].text).toContain("\n\n");
    expect(
      sqlite
        .prepare(
          "SELECT status FROM provider_operations WHERE provider='cloudflare_email' AND idempotency_key=?",
        )
        .get(`order-confirmation/${created.orderId}`)!.status,
    ).toBe("succeeded");
  });

  it("queues a durable confirmation for website guests and customers, including the delivery estimate", async () => {
    const send = vi.fn(async (_message: EmailMessageBuilder) => ({
      messageId: crypto.randomUUID(),
    }));
    env.EMAIL = { send } as unknown as SendEmail;
    const guest = await createWebsiteOrder(env.DB, {
      ...input(),
      paymentMethod: "cash_on_delivery",
      paymentProvider: undefined,
    });
    sqlite.exec(`INSERT INTO customers(id,account_subject,email,email_normalized,full_name,customer_type)
      VALUES('email-account-customer','email-buyer','registered@example.test','registered@example.test','Client Înregistrat','registered');
      INSERT INTO review_accounts(id,customer_id,email,display_name,password_hash,password_salt)
      VALUES('email-buyer','email-account-customer','registered@example.test','Client Înregistrat','test','test');`);
    const registeredInput = input();
    const paid = await createWebsiteOrder(
      env.DB,
      {
        ...registeredInput,
        customer: { ...registeredInput.customer, email: "registered@example.test" },
      },
      undefined,
      { customerAccountId: "email-buyer" },
    );
    const jobs = () =>
      sqlite
        .prepare(
          "SELECT aggregate_id FROM outbox_events WHERE destination='customer.confirmation' ORDER BY created_at,id",
        )
        .all();
    expect(jobs()).toEqual([{ aggregate_id: guest.orderId }]);
    sqlite
      .prepare("UPDATE orders SET payment_status='paid',paid_bani=total_bani WHERE id=?")
      .run(paid.orderId);
    expect(jobs()).toHaveLength(2);
    await Promise.all([
      deliverOrderConfirmation(env, guest.orderId),
      deliverOrderEmail(env, guest.orderId, "customer.confirmation"),
    ]);
    await deliverOrderConfirmation(env, paid.orderId);
    expect(send.mock.calls.map(([message]) => message.to)).toEqual([
      "test@example.test",
      "registered@example.test",
    ]);
    for (const [email] of send.mock.calls) {
      expect(email.text).toContain(
        "Termenul estimat va fi disponibil după confirmarea curierului.",
      );
      expect(email.text).toContain(
        "Emitem factura după ce curierul confirmă că ai primit coletul.",
      );
      expect(email.html).toContain(
        "O primești online, prin e-mail, la adresa folosită la comandă.",
      );
      expect(email.text).toContain("https://shop.test/");
      expect(email.html).toContain("mailto:contact@cutiutamagica.eu");
    }
    const rows = await customerEmailSummary(env.DB);
    expect(rows.find((row) => row.stage === "customer.confirmation")).toMatchObject({
      accepted: 2,
      delivered: 0,
      pending: 0,
    });
  });

  it("uses courier handover and the final delivered parcel to send each customer update once", async () => {
    const send = vi.fn(async (_message: EmailMessageBuilder) => ({
      messageId: crypto.randomUUID(),
    }));
    env.EMAIL = { send } as unknown as SendEmail;
    const { orderId } = await order();
    sqlite
      .prepare("UPDATE orders SET payment_status='paid',paid_bani=total_bani WHERE id=?")
      .run(orderId);
    for (const id of ["parcel-1", "parcel-2"])
      sqlite
        .prepare(
          "INSERT INTO shipments(id,order_id,status,provider,tracking_url) VALUES(?,?,'label_created','smartship','https://smartship.ro/tracking/123')",
        )
        .run(id, orderId);
    await deliverOrderEmail(env, orderId, "customer.shipped");
    expect(send).not.toHaveBeenCalled();
    sqlite.prepare("UPDATE orders SET fulfillment_status='shipped' WHERE id=?").run(orderId);
    await deliverOrderEmail(env, orderId, "customer.shipped");
    expect(send).not.toHaveBeenCalled();
    const scan = (id: string, transit: boolean, at: string) => {
      const field = transit ? "shipped_at" : "delivered_at";
      sqlite
        .prepare(
          `UPDATE shipments SET status=?1,${field}=?2,updated_at=?2,tracking_checked_at=?2 WHERE id=?3`,
        )
        .run(transit ? "in_transit" : "delivered", at, id);
    };
    scan("parcel-1", true, new Date().toISOString());
    await Promise.all([
      deliverOrderEmail(env, orderId, "customer.shipped"),
      deliverOrderEmail(env, orderId, "customer.shipped"),
    ]);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].text).toContain("https://smartship.ro/tracking/123");
    scan("parcel-1", false, new Date().toISOString());
    const reviewJob = () =>
      sqlite
        .prepare(
          "SELECT available_at FROM outbox_events WHERE aggregate_id=? AND destination='customer.review'",
        )
        .get(orderId);
    expect(reviewJob()).toBeUndefined();
    const delivered = new Date().toISOString();
    scan("parcel-2", false, delivered);
    expect(reviewJob()?.available_at).toBe(
      new Date(Date.parse(delivered) + 48 * 3600000).toISOString(),
    );
    await deliverOrderEmail(env, orderId, "customer.review");
    expect(send).toHaveBeenCalledTimes(1);
    sqlite
      .prepare(
        "UPDATE outbox_events SET available_at='2000-01-01' WHERE aggregate_id=? AND destination='customer.review'",
      )
      .run(orderId);
    await deliverOrderEmail(env, orderId, "customer.review");
    expect(send).toHaveBeenCalledTimes(1);
    expect(reviewJob()?.available_at).toBe(
      new Date(Date.parse(delivered) + 48 * 3600000).toISOString(),
    );
    sqlite
      .prepare("UPDATE shipments SET delivered_at='2000-01-01T00:00:00Z' WHERE order_id=?")
      .run(orderId);
    sqlite
      .prepare(
        "UPDATE outbox_events SET available_at='2000-01-03T00:00:00Z' WHERE aggregate_id=? AND destination='customer.review'",
      )
      .run(orderId);
    await deliverOrderEmail(env, orderId, "customer.review");
    await deliverOrderEmail(env, orderId, "customer.review");
    expect(send).toHaveBeenCalledTimes(2);
    const review = send.mock.calls[1][0];
    expect(review.text).toContain("/produs-cutiuta-muzicala-harry-potter-hedwig#recenzii");
    expect(review.text).toContain("/auth?role=client");
    expect(review.html).toContain("tel:+40734605742");
    expect(review.html).not.toMatch(/Strada Test|\/admin\/|office@|cutiutamagicaofficial/);
  });

  it("respects the checkout preference on manual delivery", async () => {
    const { orderId } = await createWebsiteOrder(env.DB, { ...input(), declineReviewEmail: true });
    sqlite.prepare("UPDATE orders SET fulfillment_status='delivered' WHERE id=?").run(orderId);
    expect(
      sqlite
        .prepare(
          "SELECT id FROM outbox_events WHERE destination='customer.review' AND aggregate_id=?",
        )
        .get(orderId),
    ).toBeUndefined();
  });

  it("keeps marketplace buyers outside the store email lifecycle", async () => {
    const send = vi.fn(async () => ({ messageId: "should-not-send" }));
    env.EMAIL = { send } as unknown as SendEmail;
    for (const channel of ["channel_trendyol", "channel_emag"]) {
      const { orderId } = await order();
      sqlite
        .prepare(
          "UPDATE orders SET channel_id=?1,payment_status='paid',paid_bani=total_bani WHERE id=?2",
        )
        .run(channel, orderId);
      sqlite
        .prepare(
          "INSERT INTO shipments(id,order_id,status,provider) VALUES(?1,?2,'label_created','smartship')",
        )
        .run(channel, orderId);
      sqlite
        .prepare(
          "UPDATE shipments SET status='in_transit',shipped_at='2026-12-01',tracking_checked_at='2026-12-01',updated_at='2026-12-01' WHERE id=?1",
        )
        .run(channel);
      sqlite
        .prepare(
          "UPDATE shipments SET status='delivered',delivered_at='2026-12-03',tracking_checked_at='2026-12-03',updated_at='2026-12-03' WHERE id=?1",
        )
        .run(channel);
      await deliverOrderConfirmation(env, orderId);
      expect(
        sqlite
          .prepare(
            "SELECT COUNT(*) AS n FROM outbox_events WHERE aggregate_id=? AND destination LIKE 'customer.%'",
          )
          .get(orderId)?.n,
      ).toBe(0);
    }
    expect(send).not.toHaveBeenCalled();
  });

  it("never emails an unpaid card checkout", async () => {
    const send = vi.fn(async () => ({ messageId: "should-not-send" }));
    env.EMAIL = { send } as unknown as SendEmail;
    const created = await order();
    await Promise.all([
      sendOrderConfirmation(env, created.orderId),
      sendOrderOwnerNotification(env, created.orderId),
    ]);
    expect(send).not.toHaveBeenCalled();
  });

  it("lets a buyer change method only after Stripe confirms an open unpaid session was expired", async () => {
    const created = await start();
    const queue = env.COMMERCE_EVENTS.send as ReturnType<typeof vi.fn>;
    expect(queue).not.toHaveBeenCalled();
    const customerId = String(
      sqlite.prepare("SELECT customer_id FROM orders WHERE id=?").get(created.orderId)!.customer_id,
    );
    sqlite
      .prepare(
        `INSERT INTO promotion_codes(id,promotion_id,code,status,usage_limit,used_count)
       VALUES('test-expiring-code','promotion_referral_friend_15','TEST-EXPIRE','active',1,0)`,
      )
      .run();
    sqlite
      .prepare(
        `INSERT INTO promotion_redemptions(id,promotion_id,promotion_code_id,customer_id,order_id,status,discount_bani)
       VALUES('test-expiring-redemption','promotion_referral_friend_15','test-expiring-code',?,?,'reserved',100)`,
      )
      .run(customerId, created.orderId);
    sqlite
      .prepare(
        "UPDATE promotion_codes SET status='consumed',used_count=1 WHERE id='test-expiring-code'",
      )
      .run();
    const fetcher = vi.fn(async (_url: string | URL | Request, options?: RequestInit) => {
      if (options?.method === "GET")
        return Response.json({
          status: "open",
          payment_status: "unpaid",
          client_reference_id: created.orderId,
        });
      return Response.json({ status: "expired", payment_status: "unpaid" });
    });
    vi.stubGlobal("fetch", fetcher);
    const response = await handlePayments(request("/api/v1/payments/abandon", created), env);
    expect(response!.status).toBe(200);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(
      sqlite.prepare("SELECT order_status FROM orders WHERE id=?").get(created.orderId)!
        .order_status,
    ).toBe("cancelled");
    expect(storedPayment(created.orderId)).toBe("unpaid");
    expect(
      sqlite
        .prepare("SELECT status FROM promotion_redemptions WHERE id='test-expiring-redemption'")
        .get()!.status,
    ).toBe("released");
    expect(
      sqlite
        .prepare("SELECT status,used_count FROM promotion_codes WHERE id='test-expiring-code'")
        .get(),
    ).toMatchObject({ status: "active", used_count: 0 });
    expect(queue).not.toHaveBeenCalled();
    expect((await event(created))!.status).toBe(409);
  });

  it("reuses one hosted session; sends authoritative amount and no order access token", async () => {
    const created = await order();
    const fetcher = stripeFetch();
    const a = await handlePayments(request("/api/v1/payments/checkout", created), env);
    const b = await handlePayments(request("/api/v1/payments/checkout", created), env);
    expect(a!.status).toBe(200);
    expect(b!.status).toBe(200);
    expect(fetcher).toHaveBeenCalledTimes(1);
    const init = (fetcher.mock.calls as unknown as Array<[string, RequestInit]>)[0][1];
    const body = String(init.body);
    expect(body).toContain(String(Math.round(created.total * 100)));
    expect(body).not.toContain(created.publicToken);
    expect(sqlite.prepare("SELECT count(*) AS n FROM payment_attempts").get()!.n).toBe(1);
  });
  it("does not expose a saved Stripe card to a guest who knows the order token", async () => {
    const created = await order();
    const customer = sqlite
      .prepare("SELECT customer_id AS id FROM orders WHERE id=?")
      .get(created.orderId)!;
    sqlite
      .prepare(
        "INSERT INTO billing_customers(id,customer_id,provider,environment,external_customer_id) VALUES('billing-guest',?,'stripe','sandbox','cus_existing')",
      )
      .run(customer.id);
    const fetcher = stripeFetch();
    expect((await handlePayments(request("/api/v1/payments/checkout", created), env))!.status).toBe(
      200,
    );
    const params = new URLSearchParams(
      String((fetcher.mock.calls as unknown as Array<[string, RequestInit]>)[0][1].body),
    );
    expect(params.get("customer")).toBeNull();
    expect(params.get("customer_email")).toBe("test@example.test");
  });
  it("shows a saved card only to its signed-in owner, including resumed checkout", async () => {
    const created = await order();
    const customer = sqlite
      .prepare("SELECT customer_id AS id FROM orders WHERE id=?")
      .get(created.orderId)!;
    sqlite
      .prepare(
        "INSERT INTO billing_customers(id,customer_id,provider,environment,external_customer_id) VALUES('billing-member',?,'stripe','sandbox','cus_member')",
      )
      .run(customer.id);
    sqlite
      .prepare(
        "INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt,customer_id) VALUES('account-member','test@example.test','Test','unused','unused',?)",
      )
      .run(customer.id);
    const token = "a".repeat(64);
    sqlite
      .prepare(
        "INSERT INTO review_sessions(token_hash,account_id,expires_at) VALUES(?,'account-member',?)",
      )
      .run(await digest(token), Math.floor(Date.now() / 1000) + 3600);
    const fetcher = stripeFetch();
    const signedIn = request("/api/v1/payments/checkout", created);
    signedIn.headers.set("cookie", `cm_reviewer=${token}`);
    expect((await handlePayments(signedIn, env))!.status).toBe(200);
    const params = new URLSearchParams(
      String((fetcher.mock.calls as unknown as Array<[string, RequestInit]>)[0][1].body),
    );
    expect(params.get("customer")).toBe("cus_member");
    expect(params.get("customer_email")).toBeNull();
    expect((await handlePayments(request("/api/v1/payments/checkout", created), env))!.status).toBe(
      403,
    );
  });
  it("accepts only paid exact-amount, exact-currency events and handles replay once", async () => {
    const created = await start();
    expect((await event(created, { payment_status: "unpaid" }, "evt_unpaid"))!.status).toBe(200);
    expect(storedPayment(created.orderId)).toBe("unpaid");
    expect((await event(created, { amount_total: 1 }, "evt_wrong_amount"))!.status).toBe(409);
    expect((await event(created, { currency: "eur" }, "evt_wrong_currency"))!.status).toBe(409);
    expect(storedPayment(created.orderId)).toBe("unpaid");
    expect((await event(created))!.status).toBe(200);
    expect((await event(created))!.status).toBe(200);
    expect(storedPayment(created.orderId)).toBe("paid");
    const customer = sqlite
      .prepare(
        "SELECT order_count,lifetime_value_bani FROM customers WHERE id=(SELECT customer_id FROM orders WHERE id=?)",
      )
      .get(created.orderId)!;
    expect(customer).toMatchObject({
      order_count: 1,
      lifetime_value_bani: Math.round(created.total * 100),
    });
    expect(env.COMMERCE_EVENTS.send).toHaveBeenCalledTimes(2);
    expect(
      sqlite
        .prepare("SELECT count(*) AS n FROM order_events WHERE event_type='payment.captured'")
        .get()!.n,
    ).toBe(1);
    const status = await handlePayments(request("/api/v1/payments/status", created), env);
    expect(((await status!.json()) as { data: unknown }).data).toMatchObject({
      status: "paid",
      canResume: false,
      analyticsItems: created.analyticsItems,
    });
  });
  it("confirms a real provider result after a missing webhook and dispatches order notifications only once", async () => {
    const created = await start();
    sqlite.exec("UPDATE payment_attempts SET updated_at=datetime('now','-1 minute')");
    const fetcher = vi.fn(async (url: string | URL | Request, options?: RequestInit) => {
      expect(String(url)).toBe("https://api.stripe.com/v1/checkout/sessions/cs_test_local");
      expect(options?.method).toBe("GET");
      return Response.json({
        id: "cs_test_local",
        livemode: false,
        mode: "payment",
        client_reference_id: created.orderId,
        status: "complete",
        payment_status: "paid",
        amount_total: Math.round(created.total * 100),
        currency: "ron",
      });
    });
    vi.stubGlobal("fetch", fetcher);
    const status = await handlePayments(request("/api/v1/payments/status", created), env);
    expect(await status?.json()).toMatchObject({ data: { status: "paid", canResume: false } });
    expect((await event(created, {}, "evt_late_after_lookup"))?.status).toBe(200);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(env.COMMERCE_EVENTS.send).toHaveBeenCalledTimes(2);
    expect(
      sqlite
        .prepare("SELECT COUNT(*) n FROM order_events WHERE event_type='payment.captured'")
        .get()?.n,
    ).toBe(1);
  });

  it("keeps a checkout pending when the provider returns a different order reference", async () => {
    const created = await start();
    sqlite.exec("UPDATE payment_attempts SET updated_at=datetime('now','-1 minute')");
    const fetcher = vi.fn(async () =>
      Response.json({
        id: "cs_test_local",
        livemode: false,
        mode: "payment",
        client_reference_id: crypto.randomUUID(),
        status: "complete",
        payment_status: "paid",
        amount_total: Math.round(created.total * 100),
        currency: "ron",
      }),
    );
    vi.stubGlobal("fetch", fetcher);
    const status = await handlePayments(request("/api/v1/payments/status", created), env);
    expect(await status?.json()).toMatchObject({ data: { status: "pending" } });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(storedPayment(created.orderId)).toBe("unpaid");
    expect(env.COMMERCE_EVENTS.send).not.toHaveBeenCalled();
  });

  it("acknowledges a captured payment while accounting reconciliation runs in the Worker context", async () => {
    const created = await start();
    const scheduled: Promise<unknown>[] = [];
    const ctx = {
      waitUntil(promise: Promise<unknown>) {
        scheduled.push(promise);
      },
    };
    expect((await event(created, {}, "evt_background", false, ctx))!.status).toBe(200);
    expect(storedPayment(created.orderId)).toBe("paid");
    expect(scheduled).toHaveLength(1);
    await Promise.all(scheduled);
    expect((await event(created, {}, "evt_background", false, ctx))!.status).toBe(200);
    expect(scheduled).toHaveLength(1);
  });
  it("retries an early webhook after the attempt becomes known", async () => {
    const created = await order();
    expect((await event(created))!.status).toBe(503);
    stripeFetch();
    await handlePayments(request("/api/v1/payments/checkout", created), env);
    expect((await event(created))!.status).toBe(200);
    expect(storedPayment(created.orderId)).toBe("paid");
  });
  it("rejects cancelled orders, environment mismatch, changed totals and unauthenticated capabilities", async () => {
    const created = await start();
    expect((await event(created, {}, "evt_live", true))!.status).toBe(400);
    expect(
      (await handlePayments(
        request("/api/v1/payments/status", { ...created, publicToken: crypto.randomUUID() }),
        env,
      ))!.status,
    ).toBe(404);
    sqlite.prepare("UPDATE orders SET order_status='cancelled' WHERE id=?").run(created.orderId);
    expect((await event(created))!.status).toBe(409);
    expect(storedPayment(created.orderId)).toBe("unpaid");
    expect((await handlePayments(request("/api/v1/payments/checkout", created), env))!.status).toBe(
      409,
    );
  });
  it("rejects hostile redirect hosts and signatures; accepts any valid rotation signature", async () => {
    expect(() =>
      safeCheckoutUrl("https://checkout.stripe.com.evil.test/pay", "stripe", "production"),
    ).toThrow();
    expect(() =>
      safeCheckoutUrl("https://evil@checkout.stripe.com/pay", "stripe", "production"),
    ).toThrow();
    const t = String(Math.floor(Date.now() / 1000)),
      payload = "{}",
      sig = await hmacHex("secret", `${t}.${payload}`);
    expect(
      await verifyStripeWebhook(payload, `t=${t},v1=${sig},v1=${"0".repeat(64)}`, "secret"),
    ).toBe(true);
    expect(await verifyStripeWebhook(payload, `t=1,v1=${sig}`, "secret")).toBe(false);
  });
  it("does not expose setup information or enable payments from credentials alone", async () => {
    sqlite
      .prepare("UPDATE operational_settings SET value_json='{}' WHERE key='commerce.checkout'")
      .run();
    const response = await handleCommerceApi(
      new Request("https://shop.test/api/v1/commerce/config"),
      env,
      {} as ExecutionContext,
    );
    const config = ((await response!.json()) as { data: CommercePublicConfig }).data;
    expect(config.payments.options).toEqual([]);
    expect(config.payments.card.enabled).toBe(false);
    expect(config.seller).not.toHaveProperty("profileComplete");
    expect(config.shipping).not.toHaveProperty("defaultWeightG");
    expect(config.currencies).not.toHaveProperty("planned");
    expect(response!.headers.get("cache-control")).toBe("no-store");
    const created = await order();
    stripeFetch();
    expect((await handlePayments(request("/api/v1/payments/checkout", created), env))!.status).toBe(
      409,
    );
  });
  it("lets Stripe choose eligible checkout methods without restricting the session to cards", async () => {
    const created = await order();
    const fetcher = stripeFetch();
    const response = await handlePayments(request("/api/v1/payments/checkout", created), env);
    expect(response!.status).toBe(200);
    const options = fetcher.mock.calls[0][1] as RequestInit;
    const params = options.body as URLSearchParams;
    expect(params.get("mode")).toBe("payment");
    expect(params.has("payment_method_types[0]")).toBe(false);
  });
  it("does not permit online orders with an unknown delivery cost", async () => {
    sqlite.exec("UPDATE shipping_policy_configs SET validation_status='requires_approval'");
    await expect(order()).rejects.toThrow("Costul livrării");
  });
});
describe("delivery quote integrity", () => {
  it("identifies an unavailable product before contacting SmartShip", async () => {
    env.SMARTSHIP_API_KEY = "private";
    sqlite.exec("UPDATE shipping_policy_configs SET use_live_quotes=1");
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const response = await handleShippingCheckout(
      request("/api/v1/shipping/quotes", {
        ...input(),
        items: [{ productId: "missing-product", quantity: 1 }],
      }),
      env,
    );
    expect(response?.status).toBe(409);
    expect(await response?.json()).toMatchObject({
      error: { message: "Un produs nu mai este disponibil." },
    });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("uses the configured fallback when SmartShip location lookup is unavailable", async () => {
    env.SMARTSHIP_API_KEY = "private";
    sqlite.exec(
      "UPDATE shipping_policy_configs SET use_live_quotes=1,standard_price_bani=3200,sender_name='Atelier',sender_address='Strada Test 2',sender_phone='0712345678',sender_city_id=1",
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({}, { status: 503 })),
    );
    const response = await handleShippingCheckout(request("/api/v1/shipping/quotes", input()), env);
    expect(response?.status).toBe(200);
    expect(await response?.json()).toMatchObject({
      data: [{ price: 32, fixedFallback: true }],
    });
  });
  async function savedQuote(body = input()) {
    const id = crypto.randomUUID(),
      hash = await shippingFingerprint(body, await checkoutSubtotal(env.DB, body.items));
    sqlite
      .prepare(
        "INSERT INTO shipping_quotes(id,provider,method_code,amount_bani,request_hash,expires_at) VALUES(?,'smartship','home_delivery',1234,?,?)",
      )
      .run(id, hash, new Date(Date.now() + 600000).toISOString());
    return { id, body };
  }
  it("uses the stored offer price, claims it atomically and permits an order retry", async () => {
    const { id, body } = await savedQuote();
    body.shippingQuoteId = id;
    const a = await createWebsiteOrder(env.DB, body),
      b = await createWebsiteOrder(env.DB, body);
    expect(a.shipping).toBe(12.34);
    expect(b.orderId).toBe(a.orderId);
    expect(
      sqlite.prepare("SELECT order_id FROM shipping_quotes WHERE id=?").get(id)!.order_id,
    ).toBe(a.orderId);
    await expect(
      createWebsiteOrder(env.DB, { ...body, idempotencyKey: crypto.randomUUID() }),
    ).rejects.toThrow("Oferta de livrare");
  });
  it("requires a selected live courier offer for both card and cash orders, including free delivery", async () => {
    sqlite.exec("UPDATE shipping_policy_configs SET use_live_quotes=1,free_over_bani=0");
    for (const paymentMethod of ["card", "cash_on_delivery"] as const) {
      await expect(
        createWebsiteOrder(env.DB, {
          ...input(),
          paymentMethod,
          paymentProvider: paymentMethod === "card" ? "stripe" : undefined,
        }),
      ).rejects.toThrow("Alege un curier");
    }
    const { id, body } = await savedQuote();
    const created = await createWebsiteOrder(env.DB, { ...body, shippingQuoteId: id });
    expect(created.shipping).toBe(12.34);
  });
  it("rejects changed destination, quantity, method and expired quotes", async () => {
    const { id, body } = await savedQuote();
    await expect(
      createWebsiteOrder(env.DB, {
        ...body,
        shippingQuoteId: id,
        customer: { ...body.customer, city: "Brasov" },
      }),
    ).rejects.toThrow("Oferta de livrare");
    await expect(
      createWebsiteOrder(env.DB, {
        ...body,
        shippingQuoteId: id,
        paymentMethod: "cash_on_delivery",
      }),
    ).rejects.toThrow("Oferta de livrare");
    await expect(
      createWebsiteOrder(env.DB, {
        ...body,
        shippingQuoteId: id,
        items: body.items.map((item) => ({ ...item, fragranceUnits: [0] })),
      }),
    ).rejects.toThrow("Oferta de livrare");
    sqlite.prepare("UPDATE shipping_quotes SET expires_at='2000-01-01' WHERE id=?").run(id);
    await expect(createWebsiteOrder(env.DB, { ...body, shippingQuoteId: id })).rejects.toThrow(
      "Oferta de livrare",
    );
  });
  it("obtains offers with a server-resolved destination and returns no integration internals", async () => {
    env.SMARTSHIP_API_KEY = "private";
    sqlite.exec(
      "UPDATE shipping_policy_configs SET use_live_quotes=1,sender_name='Atelier',sender_address='Strada Test 2',sender_phone='0712345678',sender_city_id=1",
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        Response.json(
          url.includes("/counties")
            ? { counties: [{ id: 13, county: "Cluj" }] }
            : url.includes("/cities")
              ? { cities: [{ id: 256212, city: "Cluj-Napoca" }] }
              : {
                  costs: [
                    {
                      courier_id: 1,
                      courier_name: "Cargus propriu",
                      cost: 17.55,
                      own_contract: true,
                    },
                    { courier_id: 2, courier_name: "Invalid", cost: -1 },
                  ],
                },
        ),
      ),
    );
    const response = await handleShippingCheckout(request("/api/v1/shipping/quotes", input()), env);
    expect(response!.status).toBe(200);
    const data = ((await response!.json()) as { data: Array<{ price: number }> }).data;
    expect(data).toHaveLength(1);
    expect(data[0]).toMatchObject({ courier: "Cargus", price: 17.55, rate: 17.55 });
    expect(data[0]).not.toHaveProperty("ownContract");
  });
  it("keeps a selected Bucharest sector from the quote through the order and AWB", async () => {
    env.SMARTSHIP_API_KEY = "private";
    sqlite.exec(
      "UPDATE shipping_policy_configs SET use_live_quotes=1,sender_name='Atelier Magic',sender_address='Strada Test 2',sender_phone='0712345678',sender_city_id=1",
    );
    const customer = {
      ...input().customer,
      city: "București",
      county: "București",
      postalCode: "",
      sector: 3,
    };
    expect(() =>
      websiteOrderInputSchema.parse({
        ...input(),
        customer: { ...customer, sector: 0 },
      }),
    ).toThrow();
    const body = websiteOrderInputSchema.parse({ ...input(), customer });
    const missingSector = await handleShippingCheckout(
      request("/api/v1/shipping/quotes", { ...body, customer: { ...customer, sector: 0 } }),
      env,
    );
    expect(missingSector?.status).toBe(400);
    expect((await missingSector!.json()) as { error: { message: string } }).toMatchObject({
      error: { message: "Alege sectorul pentru livrarea în București." },
    });
    const sentSectors: number[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, options?: RequestInit) => {
        if (url.includes("/counties"))
          return Response.json({ counties: [{ id: 40, county: "București" }] });
        if (url.includes("/cities"))
          return Response.json({ cities: [{ id: 255154, city: "București" }] });
        if (url.includes("/cost") || url.includes("/awb/new")) {
          const payload = JSON.parse(String(options?.body)) as {
            recipient: { sector: number };
          };
          sentSectors.push(payload.recipient.sector);
          return url.includes("/cost")
            ? Response.json({
                status: 200,
                costs: [{ courier_id: 1, courier_name: "Cargus", cost: 23.81 }],
              })
            : Response.json({ status: 200, awb: "874156063269" });
        }
        throw new Error("Unexpected URL");
      }),
    );
    const quoteResponse = await handleShippingCheckout(
      request("/api/v1/shipping/quotes", body),
      env,
    );
    expect(quoteResponse?.status).toBe(200);
    const offer = ((await quoteResponse!.json()) as { data: Array<{ id: string }> }).data[0];
    const created = await createWebsiteOrder(env.DB, { ...body, shippingQuoteId: offer.id });
    expect(
      sqlite.prepare("SELECT sector FROM order_addresses WHERE order_id=?").get(created.orderId)!
        .sector,
    ).toBe(3);
    sqlite
      .prepare("UPDATE orders SET payment_status='paid',paid_bani=total_bani WHERE id=?")
      .run(created.orderId);
    await issueSmartShipAwb(env, created.orderId, "test-admin");
    expect(sentSectors).toEqual([3, 3]);
  });
  it("requires the encrypted payout IBAN before asking SmartShip for a cash-on-delivery quote", async () => {
    env.SMARTSHIP_API_KEY = "private";
    sqlite.exec(
      "UPDATE shipping_policy_configs SET use_live_quotes=1,sender_name='Atelier',sender_address='Strada Test 2',sender_phone='0712345678',sender_city_id=1",
    );
    const fetcher = vi.fn(async (url: string, options?: RequestInit) => {
      if (url.includes("/counties"))
        return Response.json({ counties: [{ id: 13, county: "Cluj" }] });
      if (url.includes("/cities"))
        return Response.json({ cities: [{ id: 256212, city: "Cluj-Napoca" }] });
      if (url.includes("/cost")) {
        const payload = JSON.parse(String(options?.body)) as {
          content: { cash_on_delivery: number; iban: string };
        };
        expect(payload.content.cash_on_delivery).toBe(expectedCash);
        expect(payload.content.iban).toBe("RO49AAAA1B31007593840000");
        return Response.json({ costs: [{ courier_id: 1, courier_name: "Cargus", cost: 20 }] });
      }
      throw new Error("Unexpected URL");
    });
    vi.stubGlobal("fetch", fetcher);
    const body = { ...input(), paymentMethod: "cash_on_delivery", paymentProvider: undefined };
    body.items = body.items.map((item) => ({ ...item, fragranceUnits: [0] }));
    const expectedCash = (await checkoutSubtotal(env.DB, body.items)) / 100 + 15;
    const missing = await handleShippingCheckout(request("/api/v1/shipping/quotes", body), env);
    expect(missing?.status).toBe(409);
    expect(fetcher.mock.calls.filter(([url]) => url.includes("/cost"))).toHaveLength(0);
    env.SMARTSHIP_COD_IBAN = "ro49 aaaa 1b31 0075 9384 0000";
    const ready = await handleShippingCheckout(request("/api/v1/shipping/quotes", body), env);
    expect(ready?.status).toBe(200);
    expect(fetcher.mock.calls.filter(([url]) => url.includes("/cost"))).toHaveLength(1);
  });
  it.each([false, true])(
    "quotes only the four storefront couriers and preserves their rates when shipping is free: %s",
    async (free) => {
      env.SMARTSHIP_API_KEY = "private";
      sqlite.exec(
        "UPDATE shipping_policy_configs SET use_live_quotes=1,sender_name='Atelier',sender_address='Strada Test 2',sender_phone='0712345678',sender_city_id=1",
      );
      sqlite.prepare("UPDATE shipping_policy_configs SET free_over_bani=?").run(free ? 0 : 30000);
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) =>
          Response.json(
            url.includes("/counties")
              ? { counties: [{ id: 13, county: "Cluj" }] }
              : url.includes("/cities")
                ? { cities: [{ id: 256212, city: "Cluj-Napoca" }] }
                : {
                    costs: [
                      { courier_id: 5, courier_name: "DragonStar", cost: 17 },
                      { courier_id: 1, courier_name: "Cargus", cost: 21 },
                      { courier_id: 2, courier_name: "SameDay", cost: 18 },
                      {
                        courier_id: 1,
                        courier_name: "Cargus propriu",
                        cost: 19,
                        own_contract: true,
                      },
                      { courier_id: 8, courier_name: "PTT Express", cost: 12 },
                      { courier_id: 6, courier_name: "DPD", cost: 21.5 },
                      { courier_id: 4, courier_name: "FAN Courier", cost: 22 },
                      { courier_id: 12, courier_name: "Sameday Easybox", cost: 11 },
                      { courier_id: 19, courier_name: "FedEx", cost: 22 },
                    ],
                  },
          ),
        ),
      );
      const response = await handleShippingCheckout(
        request("/api/v1/shipping/quotes", input()),
        env,
      );
      expect(response?.status).toBe(200);
      const offers = (
        (await response!.json()) as {
          data: Array<{ id: string; courier: string; price: number; rate: number }>;
        }
      ).data;
      expect(offers.map(({ courier, price, rate }) => [courier, price, rate])).toEqual([
        ["SAMEDAY", free ? 0 : 18, 18],
        ["Cargus", free ? 0 : 19, 19],
        ["DPD", free ? 0 : 21.5, 21.5],
        ["FAN Courier", free ? 0 : 22, 22],
      ]);
      expect(
        sqlite
          .prepare("SELECT courier_id, amount_bani, own_contract FROM shipping_quotes WHERE id=?")
          .get(offers[1].id),
      ).toMatchObject({ courier_id: 1, amount_bani: free ? 0 : 1900, own_contract: 1 });
    },
  );
  it("requires a fresh quote if an earlier PTT offer is used to place a new order", async () => {
    const { id, body } = await savedQuote();
    sqlite
      .prepare("UPDATE shipping_quotes SET courier_id=8,courier_name='PTT Express' WHERE id=?")
      .run(id);
    await expect(createWebsiteOrder(env.DB, { ...body, shippingQuoteId: id })).rejects.toThrow(
      "Oferta de livrare",
    );
  });
  it("uses calibrated prices only when SmartShip quotes fail and later resolves the home AWB", async () => {
    env.SMARTSHIP_API_KEY = "private";
    sqlite.exec(
      "UPDATE shipping_policy_configs SET use_live_quotes=1,easybox_enabled=1,standard_price_bani=3200,locker_price_bani=2400,sender_name='Atelier',sender_address='Strada Test 2',sender_phone='0712345678',sender_city_id=1",
    );
    let providerUnavailable = true;
    const fetcher = vi.fn(async (url: string, options?: RequestInit) => {
      if (url.includes("/geolocation/easybox"))
        return Response.json({
          lockers: [
            {
              locker_id: 7123,
              name: "easybox Piața Unirii",
              address: "Piața Unirii 1",
              city: "Cluj-Napoca",
              county: "Cluj",
              postal_code: "400015",
              lat: 46.77,
              long: 23.59,
              supportedPayment: true,
            },
          ],
        });
      if (url.includes("/counties"))
        return Response.json({ counties: [{ id: 13, county: "Cluj" }] });
      if (url.includes("/cities"))
        return Response.json({ cities: [{ id: 256212, city: "Cluj-Napoca" }] });
      if (url.includes("/cost"))
        return providerUnavailable
          ? Response.json({ status: 91929 })
          : Response.json({
              status: 200,
              costs: [
                { courier_id: 1, courier_name: "Cargus", cost: 25.74, delivery_date: "2027-01-05" },
              ],
            });
      if (url.includes("/awb/new")) {
        const payload = JSON.parse(String(options?.body)) as { courier_id: number };
        expect(payload.courier_id).toBe(1);
        return Response.json({ status: 200, awb: "874156063270" });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal("fetch", fetcher);
    const home = input();
    const homeResponse = await handleShippingCheckout(
      request("/api/v1/shipping/quotes", home),
      env,
    );
    expect(homeResponse?.status).toBe(200);
    const homeOffer = (
      (await homeResponse!.json()) as {
        data: Array<{ id: string; price: number; fixedFallback: boolean }>;
      }
    ).data[0];
    expect(homeOffer).toMatchObject({ price: 32, fixedFallback: true, estimate: null });
    expect(
      sqlite
        .prepare("SELECT provider,courier_id FROM shipping_quotes WHERE id=?")
        .get(homeOffer.id),
    ).toMatchObject({ provider: "fixed_fallback", courier_id: null });
    const homeOrder = await createWebsiteOrder(env.DB, { ...home, shippingQuoteId: homeOffer.id });
    expect(homeOrder.shipping).toBe(32);
    sqlite
      .prepare("UPDATE orders SET payment_status='paid',paid_bani=total_bani WHERE id=?")
      .run(homeOrder.orderId);

    const locker = websiteOrderInputSchema.parse({
      ...input(),
      shippingOption: "easybox",
      easyboxLockerId: 7123,
    });
    const lockerResponse = await handleShippingCheckout(
      request("/api/v1/shipping/quotes", locker),
      env,
    );
    expect(lockerResponse?.status).toBe(200);
    const lockerOffer = (
      (await lockerResponse!.json()) as {
        data: Array<{ id: string; price: number; fixedFallback: boolean }>;
      }
    ).data[0];
    expect(lockerOffer).toMatchObject({ price: 24, fixedFallback: false, estimate: null });
    expect(
      sqlite
        .prepare("SELECT provider,courier_id FROM shipping_quotes WHERE id=?")
        .get(lockerOffer.id),
    ).toMatchObject({ provider: "sameday_eawb", courier_id: null });
    expect(
      (await createWebsiteOrder(env.DB, { ...locker, shippingQuoteId: lockerOffer.id })).shipping,
    ).toBe(24);

    providerUnavailable = false;
    const datedQuote = await handleShippingCheckout(request("/api/v1/shipping/quotes", home), env);
    expect(datedQuote?.status).toBe(200);
    expect(((await datedQuote!.json()) as { data: unknown[] }).data[0]).toMatchObject({
      price: 25.74,
      estimate: "2027-01-05",
      fixedFallback: false,
    });
    expect((await issueSmartShipAwb(env, homeOrder.orderId, "test-admin")).awb).toBe(
      "874156063270",
    );
    expect(fetcher.mock.calls.filter(([url]) => url.includes("/awb/new"))).toHaveLength(1);
  });
  it.each(["card", "cash_on_delivery"] as const)(
    "stores the same SAMEDAY eAWB locker route for %s and records the external AWB once",
    async (paymentMethod) => {
      env.SMARTSHIP_API_KEY = "local-directory-key";
      sqlite.exec(
        "UPDATE shipping_policy_configs SET easybox_enabled=1, use_live_quotes=1, locker_price_bani=1500",
      );
      const fetcher = vi.fn(async (url: string) => {
        if (!url.includes("/geolocation/easybox"))
          throw Error("Unexpected shipping network request");
        return Response.json({
          lockers: [
            {
              locker_id: 7123,
              name: "easybox Piața Unirii",
              address: "Piața Unirii 1",
              city: "Cluj-Napoca",
              county: "Cluj",
              postal_code: "400015",
              lat: 46.77,
              long: 23.59,
              supportedPayment: true,
            },
            {
              locker_id: 7124,
              name: "easybox Plata Online",
              address: "Adresă de test 1",
              city: "Cluj-Napoca",
              county: "Cluj",
              postal_code: "400015",
              lat: 46.77,
              long: 23.59,
              supportedPayment: false,
            },
          ],
        });
      });
      vi.stubGlobal("fetch", fetcher);
      const data = websiteOrderInputSchema.parse({
        ...input(),
        paymentMethod,
        paymentProvider: paymentMethod === "card" ? "stripe" : undefined,
        shippingOption: "easybox",
        easyboxLockerId: 7123,
      });
      if (paymentMethod === "cash_on_delivery") {
        const cardOnlyLocker = await handleShippingCheckout(
          request("/api/v1/shipping/quotes", { ...data, easyboxLockerId: 7124 }),
          env,
        );
        expect(cardOnlyLocker?.status).toBe(409);
      }
      const quoteResponse = await handleShippingCheckout(
        request("/api/v1/shipping/quotes", data),
        env,
      );
      expect(quoteResponse?.status).toBe(200);
      const {
        data: [quote],
      } = (await quoteResponse!.json()) as {
        data: { id: string; price: number; courier: string }[];
      };
      expect(quote).toMatchObject({ price: 15, courier: "SAMEDAY Easybox" });
      expect(
        sqlite
          .prepare("SELECT provider,courier_id,locker_id FROM shipping_quotes WHERE id=?")
          .get(quote.id),
      ).toEqual({ provider: "sameday_eawb", courier_id: null, locker_id: "7123" });
      await expect(
        createWebsiteOrder(env.DB, {
          ...data,
          paymentMethod: paymentMethod === "card" ? "cash_on_delivery" : "card",
          shippingQuoteId: quote.id,
        }),
      ).rejects.toThrow("Oferta de livrare");
      const created = await createWebsiteOrder(env.DB, { ...data, shippingQuoteId: quote.id });
      expect(
        sqlite
          .prepare(
            "SELECT line1,city,pickup_point_provider,pickup_point_id FROM order_addresses WHERE order_id=? AND address_type='shipping'",
          )
          .get(created.orderId),
      ).toMatchObject({
        line1: "Piața Unirii 1",
        city: "Cluj-Napoca",
        pickup_point_provider: "sameday",
        pickup_point_id: "7123",
      });
      expect(
        sqlite
          .prepare(
            "SELECT line1,city,pickup_point_id FROM order_addresses WHERE order_id=? AND address_type='billing'",
          )
          .get(created.orderId),
      ).toMatchObject({ line1: "Strada Test 10", city: "Cluj-Napoca", pickup_point_id: null });
      await expect(issueSmartShipAwb(env, created.orderId, "test-admin")).rejects.toThrow(
        "SAMEDAY eAWB",
      );

      const registration = {
        orderId: created.orderId,
        awb: "1SM1234567",
        originLocker: "easybox Atelier",
        verifiedRouteAndAmount: true as const,
      };
      if (paymentMethod === "card") {
        await expect(registerSamedayAwb(env.DB, registration, "test-admin")).rejects.toThrow(
          "Verifică plata",
        );
        sqlite
          .prepare("UPDATE orders SET payment_status='paid',paid_bani=total_bani WHERE id=?")
          .run(created.orderId);
      }
      sqlite
        .prepare("INSERT INTO order_tags(order_id,tag) VALUES(?,'studio_payment_unconfirmed')")
        .run(created.orderId);
      expect(await findAdminOrder(env.DB, created.orderId)).toMatchObject({ paymentMethod: "" });
      await expect(registerSamedayAwb(env.DB, registration, "test-admin")).rejects.toThrow(
        "Verifică plata",
      );
      sqlite
        .prepare("DELETE FROM order_tags WHERE order_id=? AND tag='studio_payment_unconfirmed'")
        .run(created.orderId);
      await Promise.all([
        registerSamedayAwb(env.DB, registration, "test-admin"),
        registerSamedayAwb(env.DB, registration, "test-admin"),
      ]);
      expect(
        sqlite
          .prepare("SELECT provider,awb,status FROM shipments WHERE order_id=?")
          .all(created.orderId),
      ).toEqual([{ provider: "sameday_eawb", awb: "1SM1234567", status: "label_created" }]);
      const event = sqlite
        .prepare(
          "SELECT metadata_json FROM order_events WHERE order_id=? AND event_type='shipping.awb.recorded'",
        )
        .all(created.orderId);
      expect(event).toHaveLength(1);
      expect(JSON.parse(String(event[0].metadata_json))).toMatchObject({
        originLocker: "easybox Atelier",
        destinationLockerId: "7123",
        rambursBani: paymentMethod === "card" ? 0 : Math.round(created.total * 100),
      });
      expect(await findAdminOrder(env.DB, created.orderId)).toMatchObject({
        courierName: "SAMEDAY Easybox",
        pickupPointProvider: "sameday",
        paymentMethod,
        shipmentStatus: "label_created",
      });
      const trackingEnv = { ...env, INTEGRATION_ENCRYPTION_KEY: "disposable-test-key" };
      const trackingLink = await orderTrackingLink(trackingEnv, created.orderId);
      const trackingToken = trackingLink?.split("/").at(-1);
      expect(trackingToken).toBeTruthy();
      const tracked = await handleOrderTracking(
        new Request("https://cutiutamagica.eu/api/v1/order-tracking/" + trackingToken),
        trackingEnv,
      );
      expect(tracked?.status).toBe(200);
      const trackingPayload = await tracked?.json();
      expect(trackingPayload).toMatchObject({
        data: {
          awb: registration.awb,
          shipmentStatus: "label_created",
          trackingUrl: "https://sameday.ro/status-colet/",
        },
      });
      expect(JSON.stringify(trackingPayload)).not.toContain("Piața Unirii 1");
      expect(fetcher.mock.calls.every(([url]) => url.includes("/geolocation/easybox"))).toBe(true);
    },
  );
  it("issues one audited SmartShip AWB after payment and never sends a duplicate request", async () => {
    env.SMARTSHIP_API_KEY = "private";
    sqlite.exec(
      "UPDATE shipping_policy_configs SET sender_name='Atelier',sender_address='Strada Test 2',sender_phone='0712345678',sender_city_id=1",
    );
    const { id, body } = await savedQuote();
    sqlite
      .prepare("UPDATE shipping_quotes SET courier_id=1,courier_name='Cargus' WHERE id=?")
      .run(id);
    const created = await createWebsiteOrder(env.DB, { ...body, shippingQuoteId: id });
    sqlite
      .prepare("UPDATE orders SET payment_status='paid',paid_bani=total_bani WHERE id=?")
      .run(created.orderId);
    const fetcher = vi.fn(async (url: string, options?: RequestInit) => {
      if (url.includes("/counties"))
        return Response.json({ counties: [{ id: 13, county: "Cluj" }] });
      if (url.includes("/cities"))
        return Response.json({ cities: [{ id: 256212, city: "Cluj-Napoca" }] });
      if (url.includes("/awb/new")) {
        const payload = JSON.parse(String(options?.body)) as {
          content: { order_id: string; cash_on_delivery: number };
        };
        expect(payload.content.order_id).toBe(created.orderNumber);
        expect(payload.content.cash_on_delivery).toBe(0);
        return Response.json({
          status: 200,
          awb: "874156063265",
          tracking_url: "https://smartship.ro/t/test",
        });
      }
      if (url.includes("/awb/print/"))
        return new Response("%PDF-1.4 local", { headers: { "content-type": "application/pdf" } });
      throw new Error("Unexpected URL");
    });
    vi.stubGlobal("fetch", fetcher);
    const result = await issueSmartShipAwb(env, created.orderId, "test-admin");
    expect(result.awb).toBe("874156063265");
    sqlite
      .prepare(
        `INSERT INTO payment_attempts(id,order_id,provider,payment_method,idempotency_key,status,amount_bani,updated_at)
       SELECT 'attempt-sheet',id,'stripe','card','admin-sheet-test','captured',total_bani,'2026-12-01T10:00:00Z' FROM orders WHERE id=?`,
      )
      .run(created.orderId);
    expect(await findAdminOrder(env.DB, created.orderId)).toMatchObject({
      courierName: "Cargus",
      paymentProvider: "stripe",
      paymentStatus: "paid",
      paymentConfirmedAt: "2026-12-01T10:00:00Z",
      shipmentProvider: "smartship",
      shipmentStatus: "label_created",
    });
    expect(
      sqlite.prepare("SELECT awb FROM shipments WHERE order_id=?").get(created.orderId)?.awb,
    ).toBe(result.awb);
    expect(
      sqlite
        .prepare("SELECT status FROM smartship_awb_requests WHERE order_id=?")
        .get(created.orderId)?.status,
    ).toBe("issued");
    await expect(issueSmartShipAwb(env, created.orderId, "test-admin")).rejects.toThrow(
      "există deja",
    );
    expect(fetcher.mock.calls.filter(([url]) => url.includes("/awb/new"))).toHaveLength(1);
    const label = await handleAdminShippingLabel(
      new Request(`https://shop.test/api/v1/admin/shipping/orders/${created.orderId}/label`),
      env,
    );
    expect(label?.status).toBe(200);
    expect(label?.headers.get("content-type")).toBe("application/pdf");
    expect(label?.headers.get("cache-control")).toBe("private, no-store");
    expect(await label?.text()).toBe("%PDF-1.4 local");
  });
  it("keeps a failed AWB request blocked and records the SmartShip credit error", async () => {
    env.SMARTSHIP_API_KEY = "private";
    sqlite.exec(
      "UPDATE shipping_policy_configs SET sender_name='Atelier',sender_address='Strada Test 2',sender_phone='0712345678',sender_city_id=1",
    );
    const { id, body } = await savedQuote();
    sqlite
      .prepare("UPDATE shipping_quotes SET courier_id=1,courier_name='Cargus' WHERE id=?")
      .run(id);
    const created = await createWebsiteOrder(env.DB, { ...body, shippingQuoteId: id });
    sqlite
      .prepare("UPDATE orders SET payment_status='paid',paid_bani=total_bani WHERE id=?")
      .run(created.orderId);
    let creditAvailable = false;
    const fetcher = vi.fn(async (url: string) => {
      if (url.includes("/counties"))
        return Response.json({ counties: [{ id: 13, county: "Cluj" }] });
      if (url.includes("/cities"))
        return Response.json({ cities: [{ id: 256212, city: "Cluj-Napoca" }] });
      if (url.includes("/awb/new"))
        return creditAvailable
          ? Response.json({ status: 200, awb: "874156063280" })
          : Response.json({ status: 605, message: "Credit insuficient" });
      if (url.includes("/awb/order_id/")) return Response.json({ status: 301 });
      if (url.includes("/account/balance"))
        return Response.json({
          status: 200,
          balance: 50,
          available_for_shipping: 50,
          credit_limit: 0,
        });
      if (url.includes("/awbs") || url.includes("/payouts") || url.includes("/invoices"))
        return Response.json({ status: 200 });
      throw new Error("Unexpected URL");
    });
    vi.stubGlobal("fetch", fetcher);
    await expect(issueSmartShipAwb(env, created.orderId, "test-admin")).rejects.toThrow(
      "Nu am confirmarea emiterii AWB",
    );
    expect(
      sqlite
        .prepare("SELECT status,last_error_code FROM smartship_awb_requests WHERE order_id=?")
        .get(created.orderId),
    ).toMatchObject({ status: "needs_review", last_error_code: "SMARTSHIP_AWB_605" });
    await expect(issueSmartShipAwb(env, created.orderId, "test-admin")).rejects.toThrow(
      "deja inițiată",
    );
    expect(fetcher.mock.calls.filter(([url]) => url.includes("/awb/new"))).toHaveLength(1);
    sqlite
      .prepare(
        "UPDATE smartship_awb_requests SET updated_at='2026-01-01T00:00:00.000Z' WHERE order_id=?",
      )
      .run(created.orderId);
    creditAvailable = true;
    expect((await issueSmartShipAwb(env, created.orderId, "test-admin", true)).awb).toBe(
      "874156063280",
    );
    expect(fetcher.mock.calls.filter(([url]) => url.includes("/awb/new"))).toHaveLength(2);
  });
  it("chooses an eligible live courier only when issuing a fixed-price home AWB", async () => {
    env.SMARTSHIP_API_KEY = "private";
    env.SMARTSHIP_COD_IBAN = "RO49AAAA1B31007593840000";
    sqlite.exec(
      "UPDATE shipping_policy_configs SET sender_name='Atelier',sender_address='Strada Test 2',sender_phone='0712345678',sender_city_id=1,standard_price_bani=3200",
    );
    const body = websiteOrderInputSchema.parse({
      ...input(),
      paymentMethod: "cash_on_delivery",
      paymentProvider: undefined,
    });
    const created = await createWebsiteOrder(env.DB, body);
    expect(created.shipping).toBe(32);
    expect(
      sqlite.prepare("SELECT shipping_quote_id FROM orders WHERE id=?").get(created.orderId),
    ).toMatchObject({ shipping_quote_id: null });
    const fetcher = vi.fn(async (url: string, options?: RequestInit) => {
      if (url.includes("/counties"))
        return Response.json({ counties: [{ id: 13, county: "Cluj" }] });
      if (url.includes("/cities"))
        return Response.json({ cities: [{ id: 256212, city: "Cluj-Napoca" }] });
      if (url.includes("/cost")) {
        const payload = JSON.parse(String(options?.body)) as {
          content: { cash_on_delivery: number };
        };
        expect(payload.content.cash_on_delivery).toBe(created.total);
        return Response.json({
          status: 200,
          costs: [
            { courier_id: 5, courier_name: "Fără etichetă automată", cost: 12 },
            { courier_id: 8, courier_name: "PTT Express", cost: 13 },
            { courier_id: 6, courier_name: "DPD", cost: 27.49 },
            { courier_id: 1, courier_name: "Cargus", cost: 25.74 },
          ],
        });
      }
      if (url.includes("/awb/new")) {
        const payload = JSON.parse(String(options?.body)) as {
          courier_id: number;
          content: { cash_on_delivery: number; order_id: string };
        };
        expect(payload.courier_id).toBe(1);
        expect(payload.content.cash_on_delivery).toBe(created.total);
        expect(payload.content.order_id).toBe(created.orderNumber);
        return Response.json({ status: 200, awb: "874156063268", cost: 26.15 });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal("fetch", fetcher);
    const issued = await issueSmartShipAwb(env, created.orderId, "test-admin");
    expect(issued.awb).toBe("874156063268");
    expect(fetcher.mock.calls.filter(([url]) => url.includes("/cost"))).toHaveLength(1);
    expect(fetcher.mock.calls.filter(([url]) => url.includes("/awb/new"))).toHaveLength(1);
    expect(
      sqlite.prepare("SELECT metadata_json FROM audit_log WHERE action='shipping.awb.issue'").get(),
    ).toMatchObject({
      metadata_json: JSON.stringify({
        provider: "smartship",
        courierId: 1,
        courier: "Cargus",
        quotedProviderCostBani: 2574,
        providerCostBani: 2615,
      }),
    });
    await expect(issueSmartShipAwb(env, created.orderId, "test-admin")).rejects.toThrow(
      "există deja",
    );
  });
  it("reconciles an uncertain AWB by order number without issuing it again", async () => {
    env.SMARTSHIP_API_KEY = "private";
    sqlite.exec(
      "UPDATE shipping_policy_configs SET sender_name='Atelier',sender_address='Strada Test 2',sender_phone='0712345678',sender_city_id=1",
    );
    const { id, body } = await savedQuote();
    sqlite
      .prepare("UPDATE shipping_quotes SET courier_id=1,courier_name='Cargus' WHERE id=?")
      .run(id);
    const created = await createWebsiteOrder(env.DB, { ...body, shippingQuoteId: id });
    sqlite
      .prepare("UPDATE orders SET payment_status='paid',paid_bani=total_bani WHERE id=?")
      .run(created.orderId);
    let sends = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("/counties"))
          return Response.json({ counties: [{ id: 13, county: "Cluj" }] });
        if (url.includes("/cities"))
          return Response.json({ cities: [{ id: 256212, city: "Cluj-Napoca" }] });
        if (url.includes("/awb/new")) {
          sends += 1;
          throw new Error("connection lost");
        }
        if (url.includes("/awb/order_id/"))
          return Response.json({
            status: 200,
            awb: "874156063266",
            tracking_link: "https://smartship.ro/t/recovered",
          });
        throw new Error("Unexpected URL");
      }),
    );
    await expect(issueSmartShipAwb(env, created.orderId, "test-admin")).rejects.toThrow(
      "Nu am confirmarea",
    );
    await expect(issueSmartShipAwb(env, created.orderId, "test-admin")).rejects.toThrow(
      "deja inițiată",
    );
    sqlite.prepare("UPDATE orders SET order_status='cancelled' WHERE id=?").run(created.orderId);
    const recovered = await reconcileSmartShipAwb(env, created.orderId, "test-admin");
    expect(recovered.awb).toBe("874156063266");
    expect(sends).toBe(1);
  });
});

describe("Magic Stars loyalty", () => {
  it("awards the initial activities once and issues a fixed one-use reward", async () => {
    sqlite.exec(
      `INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt,status,auth_mode)
       VALUES('reviewer-magic','magic@example.test','Client Magic','unused','unused','active','oauth')`,
    );
    await saveGiftProfile(env.DB, "reviewer-magic", {
      recipients: ["mama"],
      occasions: ["aniversare"],
      themes: ["muzică"],
    });
    const before = await magicRewardsDashboard(env.DB, {
      id: "reviewer-magic",
      email: "magic@example.test",
    });
    expect(before.account.availableStars).toBe(10);
    expect(before.activities.find((activity) => activity.code === "account_created")?.stars).toBe(
      5,
    );

    const reward = await redeemMagicStars(env.DB, "reviewer-magic");
    expect(reward.valueBani).toBe(500);
    expect(reward.code).toMatch(/^STEA-[A-Z0-9]{10}$/);
    const promotion = sqlite
      .prepare(
        `SELECT p.value,p.ends_at,pc.status,pc.usage_limit
         FROM promotion_codes pc JOIN promotions p ON p.id=pc.promotion_id
         WHERE pc.code=?`,
      )
      .get(reward.code)!;
    expect(promotion).toMatchObject({ value: 500, status: "active", usage_limit: 1 });

    const after = await magicRewardsDashboard(env.DB, {
      id: "reviewer-magic",
      email: "magic@example.test",
    });
    expect(after.account.availableStars).toBe(5);
    expect(after.account.redeemedStars).toBe(5);

    sqlite.prepare("UPDATE promotion_codes SET status='consumed' WHERE code=?").run(reward.code);
    expect(
      sqlite.prepare("SELECT status FROM magic_star_rewards WHERE code=?").get(reward.code),
    ).toMatchObject({ status: "used" });
  });

  it("enforces social limits and awards approved reviews and birthdays idempotently", async () => {
    sqlite.exec(
      `INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt,status,auth_mode,birth_month,birth_day)
       VALUES('reviewer-activity','activity@example.test','Client Activ','unused','unused','active','oauth',10,4)`,
    );
    await Promise.all(
      Array.from({ length: 6 }, (_, index) =>
        awardMagicStarsForShare(env.DB, {
          accountId: "reviewer-activity",
          channel: "facebook",
          productId: "hp-keeper",
          actionId: `00000000-0000-4000-8000-00000000000${index}`,
        }),
      ),
    );
    const shares = sqlite
      .prepare(
        `SELECT COUNT(*) AS count,COALESCE(SUM(stars),0) AS stars
         FROM magic_reward_activity_events
         WHERE review_account_id='reviewer-activity' AND activity_code='social_share'`,
      )
      .get()!;
    expect(shares).toMatchObject({ count: 5, stars: 5 });

    const product = sqlite.prepare("SELECT id FROM products LIMIT 1").get() as { id: string };
    sqlite
      .prepare(
        `INSERT INTO product_reviews(
          id,product_id,account_id,display_name,email,rating,body,language,country_code,origin,status
        ) VALUES('review-reward',?,'reviewer-activity','Client Activ','activity@example.test',5,
          'O recenzie autentică și suficient de detaliată.','ro','RO','account','approved')`,
      )
      .run(product.id);
    await awardMagicStarsForApprovedReview(env.DB, "review-reward");
    await awardMagicStarsForApprovedReview(env.DB, "review-reward");
    expect(
      sqlite
        .prepare(
          `SELECT stars FROM magic_reward_activity_events
           WHERE review_account_id='reviewer-activity' AND activity_code='review_approved'`,
        )
        .get(),
    ).toMatchObject({ stars: 3 });

    const birthdayNow = new Date("2026-10-04T09:00:00Z");
    expect(await processBirthdayRewards(env.DB, birthdayNow)).toBe(1);
    expect(await processBirthdayRewards(env.DB, birthdayNow)).toBe(0);
    expect(
      sqlite
        .prepare(
          `SELECT stars FROM magic_reward_activity_events
           WHERE review_account_id='reviewer-activity' AND activity_code='birthday_bonus'`,
        )
        .get(),
    ).toMatchObject({ stars: 10 });
  });

  it("credits a delivered order to the signed-in account instead of its contact email", async () => {
    sqlite.exec(`
      INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt) VALUES
        ('stars-owner','owner@example.test','Client local','unused','unused'),
        ('stars-contact','test@example.test','Contact local','unused','unused');
      INSERT INTO customers(id,account_subject,email,email_normalized,status,customer_type) VALUES
        ('stars-customer','stars-owner','owner@example.test','owner@example.test','active','registered');
      UPDATE review_accounts SET customer_id='stars-customer' WHERE id='stars-owner';
    `);
    const form = input();
    const order = await createWebsiteOrder(env.DB, form, undefined, {
      customerAccountId: "stars-owner",
    });
    const rejected = await createWebsiteOrder(
      env.DB,
      { ...form, idempotencyKey: crypto.randomUUID() },
      undefined,
      { customerAccountId: "stars-owner" },
    );
    sqlite
      .prepare("UPDATE orders SET fulfillment_status='delivered' WHERE id IN (?,?)")
      .run(order.orderId, rejected.orderId);
    sqlite.prepare("UPDATE orders SET order_status='cancelled' WHERE id=?").run(rejected.orderId);
    sqlite.prepare("UPDATE customers SET account_subject=NULL WHERE id='stars-customer'").run();
    await awardMagicStarsForDeliveredOrder(env.DB, order.orderId);
    const owner = await magicRewardsDashboard(env.DB, {
      id: "stars-owner",
      email: "owner@example.test",
    });
    const contact = await magicRewardsDashboard(env.DB, {
      id: "stars-contact",
      email: form.customer.email,
    });
    expect(owner.ledger.filter((entry) => entry.activity_code === "order_delivered")).toHaveLength(
      1,
    );
    expect(
      contact.ledger.filter((entry) => entry.activity_code === "order_delivered"),
    ).toHaveLength(0);
    expect(
      sqlite.prepare("SELECT email FROM customers WHERE id='stars-customer'").get()?.email,
    ).toBe("owner@example.test");
  });
});

describe("internal checkout configuration", () => {
  it("saves configuration with a version guard and cannot activate unfinished NETOPIA", async () => {
    const current = await handleCheckoutAdmin(
      new Request("https://shop.test/api/v1/admin/checkout-settings"),
      env,
    );
    const data = (
      (await current!.json()) as { data: { version: number; settings: CheckoutSettings } }
    ).data;
    const settings = {
      ...data.settings,
      invoiceProvider: "oblio" as const,
      oblioEmail: "billing@example.test",
    };
    expect(
      (await handleCheckoutAdmin(
        request(
          "/api/v1/admin/checkout-settings",
          { settings, expectedVersion: data.version },
          "PUT",
        ),
        env,
      ))!.status,
    ).toBe(200);
    expect(
      (await handleCheckoutAdmin(
        request(
          "/api/v1/admin/checkout-settings",
          { settings, expectedVersion: data.version },
          "PUT",
        ),
        env,
      ))!.status,
    ).toBe(409);
    settings.netopia = {
      enabled: true,
      environment: "sandbox",
      acceptanceTestReference: "not-verified",
    };
    expect(
      (await handleCheckoutAdmin(
        request(
          "/api/v1/admin/checkout-settings",
          { settings, expectedVersion: data.version + 1 },
          "PUT",
        ),
        env,
      ))!.status,
    ).toBe(409);
  });
});

describe("Revolut Merchant and interrupted payments", () => {
  function enableRevolut() {
    env.REVOLUT_MERCHANT_SECRET_KEY = "merchant_fixture";
    env.REVOLUT_MERCHANT_WEBHOOK_SECRET = "merchant_webhook_fixture";
    const settings = checkoutSettingsSchema.parse({
      revolut_pay: { enabled: true, acceptanceTestReference: "sandbox-test" },
    });
    sqlite
      .prepare("UPDATE operational_settings SET value_json=? WHERE key='commerce.checkout'")
      .run(JSON.stringify(settings));
  }
  it("NETOPIA hosted checkout, signed notification, server confirmation and idempotent settlement", async () => {
    const { SignJWT, generateKeyPair, exportSPKI } = await import("jose");
    const keys = await generateKeyPair("RS512", { extractable: true });
    env.NETOPIA_API_KEY = "fixture";
    env.NETOPIA_PUBLIC_KEY = await exportSPKI(keys.publicKey);
    const settings = checkoutSettingsSchema.parse({
      netopia: { enabled: true, environment: "sandbox", acceptanceTestReference: "fixture" },
      netopiaPosSignature: "fixture-pos",
    });
    sqlite
      .prepare("UPDATE operational_settings SET value_json=? WHERE key='commerce.checkout'")
      .run(JSON.stringify(settings));
    const data = input();
    data.paymentProvider = "netopia";
    const created = await createWebsiteOrder(env.DB, data);
    const origin = "https://secure-sandbox.netopia-payments.com";
    const payload = {
      payment: { ntpID: "test-123", status: 3, amount: created.total, currency: "RON" },
      order: { orderID: created.orderId, posSignature: "fixture-pos" },
    };
    const fetcher = vi.fn(async (url: string) =>
      url.endsWith("/operation/status")
        ? Response.json(payload)
        : Response.json({
            error: { code: "101" },
            payment: { ntpID: "test-123", paymentURL: origin + "/ui/card?p=fixture" },
          }),
    );
    vi.stubGlobal("fetch", fetcher);
    for (let i = 0; i < 2; i++)
      expect(
        (await handlePayments(request("/api/v1/payments/checkout", created), env))!.status,
      ).toBe(200);
    expect(fetcher).toHaveBeenCalledTimes(1);
    const body = JSON.stringify(payload);
    const hash = await crypto.subtle.digest("SHA-512", new TextEncoder().encode(body));
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: "RS512" })
      .setIssuer("NETOPIA Payments")
      .setAudience("fixture-pos")
      .setSubject(btoa(String.fromCharCode(...new Uint8Array(hash))))
      .setExpirationTime("5m")
      .sign(keys.privateKey);
    const ipn = (raw: string) =>
      handlePayments(
        new Request("https://shop.test/api/v1/webhooks/netopia", {
          method: "POST",
          body: raw,
          headers: { "verification-token": token },
        }),
        env,
      );
    expect((await ipn(body + " "))!.status).toBe(401);
    expect(storedPayment(created.orderId)).not.toBe("paid");
    for (let i = 0; i < 2; i++) expect((await ipn(body))!.status).toBe(200);
    expect(storedPayment(created.orderId)).toBe("paid");
  });
  async function revolutEvent(id: string) {
    const payload = JSON.stringify({ event: "ORDER_COMPLETED", order_id: id });
    const t = String(Date.now()),
      signature = await hmacHex(env.REVOLUT_MERCHANT_WEBHOOK_SECRET!, `v1.${t}.${payload}`);
    return handlePayments(
      new Request("https://shop.test/api/v1/webhooks/revolut", {
        method: "POST",
        headers: { "revolut-request-timestamp": t, "revolut-signature": `v1=${signature}` },
        body: payload,
      }),
      env,
    );
  }
  it("creates one hosted order with item and address data, then verifies the captured provider order", async () => {
    enableRevolut();
    const data = input();
    data.paymentProvider = "revolut_pay";
    const created = await createWebsiteOrder(env.DB, data),
      external = crypto.randomUUID();
    const fetcher = vi.fn(async (_url: string, init: RequestInit) =>
      Response.json(
        init.method === "POST"
          ? {
              id: external,
              checkout_url: `https://sandbox-checkout.revolut.com/payment-link/${external}`,
            }
          : {
              id: external,
              state: "completed",
              outstanding_amount: 0,
              amount: Math.round(created.total * 100),
              currency: "RON",
              metadata: { order_id: created.orderId },
            },
      ),
    );
    vi.stubGlobal("fetch", fetcher);
    expect((await handlePayments(request("/api/v1/payments/checkout", created), env))!.status).toBe(
      200,
    );
    expect((await handlePayments(request("/api/v1/payments/checkout", created), env))!.status).toBe(
      200,
    );
    expect(fetcher).toHaveBeenCalledTimes(1);
    const outgoing = JSON.parse(String(fetcher.mock.calls[0][1]?.body));
    expect(
      outgoing.line_items.reduce(
        (sum: number, item: { total_amount: number }) => sum + item.total_amount,
        0,
      ),
    ).toBe(Math.round(created.total * 100));
    expect(outgoing.shipping.address.postcode).toBe(data.customer.postalCode);
    expect((await revolutEvent(external))!.status).toBe(200);
    expect(storedPayment(created.orderId)).toBe("paid");
  });
  it("never repeats an ambiguous create; recovers from authenticated webhook data", async () => {
    enableRevolut();
    const data = input();
    data.paymentProvider = "revolut_pay";
    const created = await createWebsiteOrder(env.DB, data);
    const fetcher = vi.fn(async () => {
      throw new Error("network timeout");
    });
    vi.stubGlobal("fetch", fetcher);
    expect((await handlePayments(request("/api/v1/payments/checkout", created), env))!.status).toBe(
      502,
    );
    expect((await handlePayments(request("/api/v1/payments/checkout", created), env))!.status).toBe(
      409,
    );
    expect(fetcher).toHaveBeenCalledTimes(1);
    const external = crypto.randomUUID();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          id: external,
          state: "completed",
          outstanding_amount: 0,
          amount: Math.round(created.total * 100),
          currency: "RON",
          metadata: { order_id: created.orderId },
        }),
      ),
    );
    expect((await revolutEvent(external))!.status).toBe(200);
    expect(storedPayment(created.orderId)).toBe("paid");
  });
  it("rejects a forged Revolut notification without fetching provider data", async () => {
    enableRevolut();
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const response = await handlePayments(
      new Request("https://shop.test/api/v1/webhooks/revolut", {
        method: "POST",
        body: JSON.stringify({ event: "ORDER_COMPLETED", order_id: crypto.randomUUID() }),
      }),
      env,
    );
    expect(response!.status).toBe(401);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("locks an amount already offered for payment and expires an unpaid session safely", async () => {
    const created = await start();
    expect(() =>
      sqlite.prepare("UPDATE orders SET total_bani=total_bani+100 WHERE id=?").run(created.orderId),
    ).toThrow("PAYMENT_AMOUNT_LOCKED");
    const payload = JSON.stringify({
      id: "evt_expiry",
      type: "checkout.session.expired",
      livemode: false,
      data: { object: { id: "cs_test_local", payment_status: "unpaid" } },
    });
    const t = String(Math.floor(Date.now() / 1000)),
      sig = await hmacHex(env.STRIPE_WEBHOOK_SECRET!, `${t}.${payload}`);
    expect(
      (await handlePayments(
        new Request("https://shop.test/api/v1/webhooks/stripe", {
          method: "POST",
          headers: { "stripe-signature": `t=${t},v1=${sig}` },
          body: payload,
        }),
        env,
      ))!.status,
    ).toBe(200);
    expect(
      sqlite.prepare("SELECT order_status FROM orders WHERE id=?").get(created.orderId)!
        .order_status,
    ).toBe("cancelled");
    const result = await handlePayments(request("/api/v1/payments/status", created), env);
    expect(((await result!.json()) as { data: unknown }).data).toMatchObject({
      status: "cancelled",
      canResume: false,
    });
  });
  it("allows an idempotent retry after a payment method has been disabled", async () => {
    const data = input(),
      created = await createWebsiteOrder(env.DB, data);
    const authorize = vi.fn(async () => {
      throw new Error("disabled");
    });
    const repeated = await createWebsiteOrder(env.DB, data, authorize);
    expect(repeated.orderId).toBe(created.orderId);
    expect(authorize).not.toHaveBeenCalled();
  });
});

it("does not place an order whose authoritative total differs from the buyer's accepted total", async () => {
  await expect(createWebsiteOrder(env.DB, { ...input(), expectedTotalBani: 1 })).rejects.toThrow(
    "Prețul sau livrarea",
  );
  expect(sqlite.prepare("SELECT count(*) AS n FROM orders").get()!.n).toBe(0);
});

describe("Stripe saved cards", () => {
  it("saves only a provider token after a successful setup and detaches on removal", async () => {
    const created = await order();
    const customer = sqlite
      .prepare("SELECT customer_id AS id FROM orders WHERE id=?")
      .get(created.orderId)!;
    sqlite
      .prepare(
        `INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt,customer_id)
       VALUES('account-card-test','test@example.test','Test','unused','unused',?)`,
      )
      .run(customer.id);
    const fetcher = vi.fn(async (url: string, _init?: RequestInit) => {
      if (url.endsWith("/customers")) return Response.json({ id: "cus_test_customer" });
      if (url.endsWith("/checkout/sessions"))
        return Response.json({
          id: "cs_test_saved",
          url: "https://checkout.stripe.com/c/pay/cs_test_saved",
        });
      if (url.endsWith("/setup_intents/seti_test_saved"))
        return Response.json({
          status: "succeeded",
          customer: "cus_test_customer",
          payment_method: "pm_test_saved",
        });
      if (url.endsWith("/payment_methods/pm_test_saved"))
        return Response.json({
          id: "pm_test_saved",
          customer: "cus_test_customer",
          type: "card",
          allow_redisplay: _init?.method === "POST" ? "always" : "unspecified",
          card: { brand: "visa", last4: "4242", exp_month: 12, exp_year: 2030 },
        });
      if (url.endsWith("/payment_methods/pm_test_saved/detach"))
        return Response.json({ id: "pm_test_saved", customer: null });
      throw new Error(`Unexpected Stripe path: ${url}`);
    });
    vi.stubGlobal("fetch", fetcher);

    const setup = await createStripeCardSetup(env, {
      id: "account-card-test",
      email: "test@example.test",
      customerId: String(customer.id),
    });
    expect(setup.url).toBe("https://checkout.stripe.com/c/pay/cs_test_saved");
    const sessionRequest = fetcher.mock.calls.find(([url]) => url.endsWith("/checkout/sessions"));
    expect(String(sessionRequest?.[1]?.body)).toContain("mode=setup");
    expect(String(sessionRequest?.[1]?.body)).toContain("customer=cus_test_customer");
    await completeStripeCardSetup(env, {
      id: "cs_test_saved",
      mode: "setup",
      customer: "cus_test_customer",
      setup_intent: "seti_test_saved",
    });
    const redisplayRequest = fetcher.mock.calls.find(
      ([url, init]) => url.endsWith("/payment_methods/pm_test_saved") && init?.method === "POST",
    );
    expect(String(redisplayRequest?.[1]?.body)).toContain("allow_redisplay=always");
    const method = sqlite
      .prepare(
        "SELECT id,last4,external_payment_method_id AS token,status FROM customer_payment_methods",
      )
      .get()!;
    expect(method).toMatchObject({ last4: "4242", token: "pm_test_saved", status: "active" });
    expect(JSON.stringify(method)).not.toContain("1234567890124242");
    await removeStripeCard(env, String(customer.id), String(method.id));
    expect(
      sqlite.prepare("SELECT status FROM customer_payment_methods WHERE id=?").get(method.id),
    ).toMatchObject({ status: "deleted" });
  });
});

describe("delivery threshold for registered customers", () => {
  function register() {
    sqlite.exec(
      "INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt,status,auth_mode) VALUES('shipping-account','test@example.test','Test','unused','unused','active','password')",
    );
    return { customerAccountId: "shipping-account" };
  }

  function configureThreshold(merchandiseBani: number) {
    sqlite.exec("UPDATE shipping_policy_configs SET free_over_bani=30000 WHERE code='RO_STANDARD'");
    sqlite
      .prepare(
        "UPDATE price_list_items SET price_bani=?1, compare_at_bani=NULL WHERE variant_id IN (SELECT id FROM product_variants WHERE product_id='product_hp_keeper')",
      )
      .run(merchandiseBani);
  }

  it.each([
    [29999, 19],
    [30000, 0],
  ])(
    "charges the same shipping for accounts as guests at %i bani",
    async (merchandiseBani, shippingAmount) => {
      configureThreshold(merchandiseBani);
      const context = register();
      const body = input();
      const first = await createWebsiteOrder(env.DB, body, undefined, context);
      expect(first.subtotal - first.discount).toBe(merchandiseBani / 100);
      expect(first.shipping).toBe(shippingAmount);
      const replay = await createWebsiteOrder(env.DB, body, undefined, context);
      expect(replay).toMatchObject({
        orderId: first.orderId,
        shipping: shippingAmount,
        replayed: true,
      });
      const guestOrder = await createWebsiteOrder(env.DB, input());
      expect(guestOrder.shipping).toBe(shippingAmount);
      expect(
        sqlite.prepare("SELECT COUNT(*) n FROM first_order_shipping_redemptions").get()!.n,
      ).toBe(0);
    },
  );

  it("rejects a stale checkout total that assumed free shipping below the threshold", async () => {
    configureThreshold(29999);
    const context = register();
    const body = { ...input(), expectedTotalBani: 29999 };
    await expect(createWebsiteOrder(env.DB, body, undefined, context)).rejects.toThrow(
      "livrarea s-au actualizat",
    );
    expect(sqlite.prepare("SELECT COUNT(*) n FROM orders").get()!.n).toBe(0);
  });

  it("still requires a real Easybox selection and quote for orders at the threshold", async () => {
    configureThreshold(30000);
    const context = register();
    const body = { ...input(), shippingOption: "easybox" as const };
    await expect(createWebsiteOrder(env.DB, body, undefined, context)).rejects.toThrow("easybox");
  });
});

describe("audit: delayed and concurrent checkout events", () => {
  async function typedEvent(type: string, id: string) {
    const payload = JSON.stringify({
      id,
      type,
      livemode: false,
      data: { object: { id: "cs_test_local", payment_status: "unpaid" } },
    });
    const t = String(Math.floor(Date.now() / 1000));
    const signature = await hmacHex(env.STRIPE_WEBHOOK_SECRET!, `${t}.${payload}`);
    return handlePayments(
      new Request("https://shop.test/api/v1/webhooks/stripe", {
        method: "POST",
        headers: { "stripe-signature": `t=${t},v1=${signature}` },
        body: payload,
      }),
      env,
    );
  }
  it("does not downgrade a captured payment for late expiry or failed events", async () => {
    const created = await start();
    expect((await event(created))?.status).toBe(200);
    expect((await typedEvent("checkout.session.expired", "evt_late_expiry"))?.status).toBe(200);
    expect(
      (await typedEvent("checkout.session.async_payment_failed", "evt_late_failed"))?.status,
    ).toBe(200);
    expect(storedPayment(created.orderId)).toBe("paid");
    expect(
      sqlite.prepare("SELECT order_status FROM orders WHERE id=?").get(created.orderId)
        ?.order_status,
    ).toBe("pending");
  });
  it("records distinct success events once financially, including concurrent delivery", async () => {
    const created = await start();
    const responses = await Promise.all([
      event(created, {}, "evt_success_a"),
      event(created, {}, "evt_success_b"),
    ]);
    expect(responses.map((r) => r?.status)).toEqual([200, 200]);
    expect(
      sqlite
        .prepare(
          "SELECT order_count FROM customers WHERE id=(SELECT customer_id FROM orders WHERE id=?)",
        )
        .get(created.orderId)?.order_count,
    ).toBe(1);
    expect(
      sqlite
        .prepare("SELECT COUNT(*) n FROM order_events WHERE event_type='payment.captured'")
        .get()?.n,
    ).toBe(1);
  });
  it("creates one order for concurrent identical requests and rejects reuse with a different basket", async () => {
    const body = input();
    const [first, second] = await Promise.all([
      createWebsiteOrder(env.DB, body),
      createWebsiteOrder(env.DB, body),
    ]);
    expect(first.orderId).toBe(second.orderId);
    expect(sqlite.prepare("SELECT COUNT(*) n FROM orders").get()?.n).toBe(1);
    await expect(
      createWebsiteOrder(env.DB, { ...body, items: [{ productId: "hp-keeper", quantity: 2 }] }),
    ).rejects.toThrow();
    expect(sqlite.prepare("SELECT COUNT(*) n FROM orders").get()?.n).toBe(1);
  });
});

describe("audit: refund reconciliation visibility", () => {
  it("raises one internal review alert for signed refund replay without inventing a refund", async () => {
    const created = await start();
    await event(created);
    const payload = JSON.stringify({
      id: "evt_refund_audit",
      type: "charge.refunded",
      livemode: false,
      data: { object: { id: "ch_synthetic", amount_refunded: 1000 } },
    });
    const t = String(Math.floor(Date.now() / 1000));
    const signature = await hmacHex(env.STRIPE_WEBHOOK_SECRET!, `${t}.${payload}`);
    for (let i = 0; i < 2; i++)
      expect(
        (
          await handlePayments(
            new Request("https://shop.test/api/v1/webhooks/stripe", {
              method: "POST",
              headers: { "stripe-signature": `t=${t},v1=${signature}` },
              body: payload,
            }),
            env,
          )
        )?.status,
      ).toBe(200);
    expect(
      sqlite
        .prepare("SELECT COUNT(*) n FROM admin_notifications WHERE notification_type='payment'")
        .get()?.n,
    ).toBe(1);
    expect(
      sqlite
        .prepare("SELECT payment_status,refunded_bani FROM orders WHERE id=?")
        .get(created.orderId),
    ).toMatchObject({ payment_status: "paid", refunded_bani: 0 });
    expect(sqlite.prepare("SELECT COUNT(*) n FROM refunds").get()?.n).toBe(0);
  });
});

it("keeps payment signature checks on compatible historical callbacks", async () => {
  for (const provider of ["stripe", "revolut"]) {
    const req = new Request(
      `https://cutiuta-magica-store.avyrontech.workers.dev/api/v1/webhooks/${provider}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      },
    );
    expect(await guardSecurityEdge(req, { APP_ENV: "production" })).toBeNull();
    expect((await handlePayments(req, env))?.status).toBe(401);
    expect(sqlite.prepare("SELECT COUNT(*) n FROM orders").get()?.n).toBe(0);
  }
});

describe("atelierul comercial", () => {
  it("keeps a saved workshop project private and converts it to a single priced configuration", async () => {
    const { handleWorkshopFiles } = await import("./api/workshop-configurations");
    const accounts = ["workshop-cart-owner", "workshop-cart-other"];
    const tokens = ["3".repeat(64), "7".repeat(64)];
    for (const [index, account] of accounts.entries()) {
      sqlite
        .prepare(
          "INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt) VALUES(?,?,'Client QA','test','test')",
        )
        .run(account, account + "@example.test");
      sqlite
        .prepare("INSERT INTO review_sessions VALUES(?,?,?)")
        .run(await digest(tokens[index]), account, Math.floor(Date.now() / 1000) + 3600);
    }
    sqlite.exec(`UPDATE product_variants SET inventory_policy='deny' WHERE id='variant_kitten_standard';
      UPDATE inventory_levels SET on_hand_quantity=4,reserved_quantity=0,safety_stock_quantity=0 WHERE variant_id='variant_kitten_standard';`);
    const draftPath = "/api/v1/workshop/draft";
    const configPath = "/api/v1/workshop/configurations";
    const origin = "https://cutiutamagica.eu";
    const call = (path: string, method: string, body?: object, other = false, sameOrigin = true) =>
      handleWorkshopFiles(
        new Request(origin + path, {
          method,
          headers: {
            cookie: "cm_reviewer=" + tokens[other ? 1 : 0],
            "content-type": "application/json",
            origin: sameOrigin ? origin : "https://example.test",
          },
          body: body && JSON.stringify(body),
        }),
        env as Env,
      );
    const unfinished = {
      body: "kitten",
      version: 2,
      melody: "kitten",
      inside: null,
      outside: null,
      original: null,
      insideBrief: "",
      outsideBrief: "",
      extras: [],
    };
    expect(
      (await call(draftPath, "POST", { ...unfinished, revision: 0, cartPending: true }))?.status,
    ).toBe(200);
    expect(await (await call(draftPath, "GET", undefined, true))?.json()).toEqual({ data: null });
    expect((await call(draftPath, "PATCH", { revision: 1 }, false, false))?.status).toBe(403);
    expect((await call(draftPath, "PATCH", { revision: 1 }, true))?.status).toBe(409);
    expect(
      (await call(configPath, "POST", { ...unfinished, confirmed: true, draftRevision: 1 }))
        ?.status,
    ).toBe(422);
    const complete = { ...unfinished, insideDesign: "catalog-kitten" };
    expect((await call(draftPath, "POST", { ...complete, revision: 1 }))?.status).toBe(200);
    expect(await (await call(draftPath, "GET"))?.json()).toMatchObject({
      data: { cartPending: true, revision: 2 },
    });
    const data = { ...complete, confirmed: true, draftRevision: 2 };
    expect(
      (await call(configPath, "POST", { ...data, insideBrief: "Altă compoziție" }))?.status,
    ).toBe(409);
    expect((await call(configPath, "POST", data))?.status).toBe(201);
    expect((await call(configPath, "POST", data))?.status).toBe(409);
    expect(await (await call(draftPath, "GET"))?.json()).toMatchObject({
      data: { cartPending: false },
    });
    expect(
      sqlite
        .prepare("SELECT count(*) n FROM studio_configurations WHERE account_id=?")
        .get(accounts[0])?.n,
    ).toBe(1);
    expect(sqlite.prepare("SELECT count(*) n FROM orders").get()?.n).toBe(0);
    expect(
      (await call(draftPath, "POST", { ...unfinished, revision: 2, cartPending: true }))?.status,
    ).toBe(200);
    expect((await call(draftPath, "PATCH", { revision: 3 }))?.status).toBe(200);
    expect(await (await call(draftPath, "GET"))?.json()).toMatchObject({
      data: { cartPending: false, revision: 3 },
    });
  });

  it("distinguishes real stock from stale personalisation and recovers only the owner's immutable choices", async () => {
    const { handleWorkshopFiles } = await import("./api/workshop-configurations");
    const uid = "recovery-owner",
      token = "b".repeat(64),
      otherToken = "c".repeat(64);
    sqlite.exec(`INSERT INTO customers(id,email,email_normalized,full_name,customer_type,account_subject) VALUES('recovery-customer','test@example.test','test@example.test','Client QA','registered','recovery-owner');
      INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt,customer_id) VALUES('recovery-owner','test@example.test','Client QA','test','test','recovery-customer');
      INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt) VALUES('recovery-other','other@example.test','Alt QA','test','test');
      UPDATE product_variants SET inventory_policy='deny' WHERE id='variant_kitten_standard';
      UPDATE inventory_levels SET on_hand_quantity=4,reserved_quantity=0,safety_stock_quantity=0 WHERE variant_id='variant_kitten_standard';
      UPDATE service_offerings SET status='active' WHERE id='studio-wrap'; UPDATE billing_prices SET status='active' WHERE service_offering_id='studio-wrap';`);
    for (const [user, key] of [
      [uid, token],
      ["recovery-other", otherToken],
    ])
      sqlite
        .prepare("INSERT INTO review_sessions VALUES(?,?,?)")
        .run(await digest(key), user, Math.floor(Date.now() / 1000) + 3600);
    const inside = crypto.randomUUID();
    sqlite
      .prepare(
        "INSERT INTO studio_images(id,account_id,storage_key,width,height,bytes,state) VALUES(?,?,?,?,?,500,'ready')",
      )
      .run(inside, uid, inside, 550, 410);
    env.MEDIA.head = vi.fn(async () => ({ size: 500 }) as R2Object);
    const framing = { sourceWidth: 410, sourceHeight: 550, x: 0.75, y: -0.5, zoom: 1, angle: 90 };
    const configInput = {
      body: "kitten",
      version: 2,
      melody: "kitten",
      inside,
      outside: null,
      original: null,
      insideCrop: framing,
      insideBrief: "",
      outsideBrief: "",
      extras: ["studio-wrap"],
      confirmed: true,
    };
    const call = async (path: string, method: string, body?: object, key = token) =>
      handleWorkshopFiles(
        new Request("https://shop.test" + path, {
          method,
          headers: {
            origin: "https://shop.test",
            cookie: "cm_reviewer=" + key,
            "content-type": "application/json",
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        }),
        env as Env,
      );
    const created = await call("/api/v1/workshop/configurations", "POST", configInput);
    expect(created?.status).toBe(201);
    const { data: config } = (await created!.json()) as { data: { id: string; total: number } };
    const original = sqlite
      .prepare("SELECT snapshot_json FROM studio_configurations WHERE id=?")
      .get(config.id)?.snapshot_json;
    const checkout = async () => {
      const attempt = request("/api/v1/orders", {
        ...input(),
        items: [{ productId: `studio-${config.id}`, quantity: 1 }],
      });
      attempt.headers.set("cookie", "cm_reviewer=" + token);
      return handleApiRequest(attempt, env, { waitUntil: vi.fn() } as unknown as ExecutionContext);
    };
    sqlite.exec(
      "UPDATE inventory_levels SET on_hand_quantity=0 WHERE variant_id='variant_kitten_standard'",
    );
    const stock = await checkout();
    expect(stock?.status).toBe(409);
    expect(await stock!.json()).toMatchObject({ error: { code: "ORDER_REJECTED" } });
    sqlite.exec(
      "UPDATE inventory_levels SET on_hand_quantity=4 WHERE variant_id='variant_kitten_standard'; UPDATE service_offerings SET status='retired' WHERE id='studio-wrap'",
    );
    const stale = await checkout();
    expect(stale?.status).toBe(409);
    expect(await stale!.json()).toMatchObject({ error: { code: "STUDIO_CONFIGURATION_STALE" } });
    const path = `/api/v1/workshop/configurations/${config.id}/recovery`;
    expect((await call(path, "GET", undefined, otherToken))?.status).toBe(404);
    const recovery = await call(path, "GET");
    expect(recovery?.status).toBe(200);
    expect(await recovery!.json()).toMatchObject({
      data: { draft: { inside, insideCrop: framing, melody: "kitten", extras: ["studio-wrap"] } },
    });
    const updated = await call("/api/v1/workshop/configurations", "POST", {
      ...configInput,
      extras: [],
      recoveryConfigurationId: config.id,
    });
    expect(updated?.status).toBe(201);
    expect(await updated!.json()).toMatchObject({ data: { replacedId: config.id } });
    expect(
      sqlite.prepare("SELECT snapshot_json FROM studio_configurations WHERE id=?").get(config.id)
        ?.snapshot_json,
    ).toBe(original);
    expect(sqlite.prepare("SELECT count(*) n FROM orders").get()?.n).toBe(0);
  });

  it("takes a direct workshop order to Stripe while preserving the buyer’s separate cart", async () => {
    const uid = "workshop-direct-buyer";
    const token = "d".repeat(64);
    const accountCookie = `cm_reviewer=${token}`;
    env.INTEGRATION_ENCRYPTION_KEY = btoa("1".repeat(32));
    sqlite.exec(`INSERT INTO customers(id,email,email_normalized,full_name,customer_type,account_subject)
      VALUES('workshop-direct-customer','test@example.test','test@example.test','Client local','registered','workshop-direct-buyer');
      INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt,customer_id)
      VALUES('workshop-direct-buyer','test@example.test','Client local','test','test','workshop-direct-customer');
      UPDATE product_variants SET inventory_policy='deny' WHERE id='variant_kitten_standard';
      UPDATE inventory_levels SET on_hand_quantity=4,reserved_quantity=0,safety_stock_quantity=0 WHERE variant_id='variant_kitten_standard';`);
    sqlite
      .prepare("INSERT INTO review_sessions VALUES(?,?,?)")
      .run(await digest(token), uid, Math.floor(Date.now() / 1000) + 3600);
    const cartRequest = request(
      "/api/v1/cart/session",
      {
        clientId: crypto.randomUUID(),
        sequence: 1,
        cart: [{ productId: "hp-keeper", quantity: 1 }],
        checkout: { customer: { city: "Cluj-Napoca" } },
      },
      "PUT",
    );
    cartRequest.headers.set("cookie", accountCookie);
    const cartSession = await handleCartSession(cartRequest, env);
    expect(cartSession?.status).toBe(200);
    const cartCookie = cartSession!.headers.get("set-cookie")!.split(";")[0];
    const configRequest = request("/api/v1/workshop/configurations", {
      body: "kitten",
      version: 2,
      melody: "kitten",
      insideDesign: "catalog-kitten",
      inside: null,
      outside: null,
      original: null,
      insideBrief: "",
      outsideBrief: "",
      extras: [],
      confirmed: true,
    });
    configRequest.headers.set("cookie", accountCookie);
    const { handleWorkshopFiles } = await import("./api/workshop-configurations");
    const configured = await handleWorkshopFiles(configRequest, env as Env);
    expect(configured?.status).toBe(201);
    const { data: config } = (await configured!.json()) as { data: { id: string; total: number } };
    const orderInput = {
      ...input(),
      purchaseSource: "workshop_direct",
      items: [{ productId: `studio-${config.id}`, quantity: 1 }],
      expectedTotalBani: config.total + 1900,
    };
    expect(websiteOrderInputSchema.safeParse({ ...orderInput, items: input().items }).success).toBe(
      false,
    );
    const renderOrder = () => {
      const attempt = request("/api/v1/orders", orderInput);
      attempt.headers.set("cookie", `${accountCookie}; ${cartCookie}`);
      return handleApiRequest(attempt, env, { waitUntil: vi.fn() } as unknown as ExecutionContext);
    };
    const response = await renderOrder();
    expect(response?.status).toBe(201);
    const { data: created } = (await response!.json()) as {
      data: Awaited<ReturnType<typeof order>>;
    };
    const retry = await renderOrder();
    expect(retry?.status).toBe(200);
    expect(await retry!.json()).toMatchObject({
      data: { orderId: created.orderId, analyticsItems: created.analyticsItems },
    });
    expect(created.analyticsItems).toEqual([
      {
        item_id: "personalizat",
        item_name: "Cutiuță muzicală personalizată",
        price: config.total / 100,
        quantity: 1,
      },
    ]);
    expect(JSON.stringify(created.analyticsItems)).not.toContain(config.id);
    expect(storedPayment(created.orderId)).toBe("unpaid");
    expect(
      sqlite.prepare("SELECT status,converted_order_id,checkout_ciphertext FROM carts").get(),
    ).toMatchObject({
      status: "active",
      converted_order_id: null,
      checkout_ciphertext: expect.any(String),
    });
    const provider = stripeFetch();
    const paymentRequest = request("/api/v1/payments/checkout", {
      orderId: created.orderId,
      publicToken: created.publicToken,
    });
    paymentRequest.headers.set("cookie", accountCookie);
    const hosted = await handlePayments(paymentRequest, env);
    expect(hosted?.status).toBe(200);
    expect(await hosted!.json()).toEqual({
      data: { checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_local" },
    });
    const [, options] = provider.mock.calls[0]!;
    expect(
      new URLSearchParams(String(options?.body)).get("line_items[0][price_data][unit_amount]"),
    ).toBe(String(config.total + 1900));
    expect(storedPayment(created.orderId)).toBe("unpaid");
  });
  it("keeps a mixed personalised gift snapshot immutable while pricing and preparing the added fragrance", async () => {
    const uid = "gift-workshop-buyer",
      token = "a".repeat(64);
    env.INTEGRATION_ENCRYPTION_KEY = btoa("g".repeat(32));
    sqlite.exec(
      `INSERT INTO customers(id,email,email_normalized,full_name,customer_type,account_subject) VALUES('gift-workshop-customer','test@example.test','test@example.test','Client local','registered','gift-workshop-buyer');INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt,customer_id) VALUES('gift-workshop-buyer','test@example.test','Client local','test','test','gift-workshop-customer');UPDATE product_variants SET inventory_policy='deny' WHERE id='variant_kitten_standard';UPDATE inventory_levels SET on_hand_quantity=4,reserved_quantity=0,safety_stock_quantity=0 WHERE variant_id='variant_kitten_standard';`,
    );
    sqlite
      .prepare("INSERT INTO review_sessions VALUES(?,?,?)")
      .run(await digest(token), uid, Math.floor(Date.now() / 1000) + 3600);
    const configRequest = request("/api/v1/workshop/configurations", {
      body: "kitten",
      version: 2,
      melody: "kitten",
      insideDesign: "catalog-kitten",
      inside: null,
      outside: null,
      original: null,
      insideBrief: "",
      outsideBrief: "",
      extras: [],
      confirmed: true,
    });
    configRequest.headers.set("cookie", `cm_reviewer=${token}`);
    const { handleWorkshopFiles } = await import("./api/workshop-configurations");
    const response = await handleWorkshopFiles(configRequest, env as Env);
    expect(response?.status).toBe(201);
    const { data: config } = (await response!.json()) as { data: { id: string; total: number } };
    const { emptyGift } = await import("@/lib/gift-mode");
    const data = websiteOrderInputSchema.parse({
      ...input(),
      purchaseSource: "gift_direct",
      billingCountry: "RO",
      gift: {
        ...emptyGift(),
        enabled: true,
        directDelivery: true,
        recipient: {
          name: "Destinatar Test",
          phone: "0722334455",
          address: "Strada Test 20",
          city: "Iași",
          county: "Iași",
          postalCode: "700001",
          sector: 0,
        },
        cards: [{ templateId: "stars", message: "Cu drag" }],
      },
      items: [
        { productId: "studio-" + config.id, quantity: 1, fragranceUnits: [0] },
        { productId: "sunshine", quantity: 1 },
      ],
    });
    const created = await createWebsiteOrder(env.DB, data, undefined, {
      customerAccountId: uid,
      giftEnv: env,
    });
    const snapshot = sqlite
      .prepare("SELECT snapshot_json FROM studio_configurations WHERE id=?")
      .get(config.id)?.snapshot_json;
    const { workshopCartSelectionsSql } = await import("./services/cart-fragrance");
    const line = sqlite
      .prepare(
        `SELECT oi.personalization_json snapshot,${workshopCartSelectionsSql} cartSelections FROM order_items oi WHERE oi.order_id=? AND oi.studio_configuration_id=?`,
      )
      .get(created.orderId, config.id) as { snapshot: string; cartSelections: string };
    expect(line.snapshot).toBe(snapshot);
    expect(JSON.parse(withCartFragrance({ ...line, unit: 1 }).snapshot).extras).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: "studio-fragrance", price: 1500 })]),
    );
    expect(
      sqlite
        .prepare("SELECT SUM(line_total_bani) sum FROM order_items WHERE order_id=?")
        .get(created.orderId)?.sum,
    ).toBe(Math.round((created.total - created.shipping) * 100));
    const send = vi.fn(async (_m: EmailMessageBuilder) => ({ messageId: crypto.randomUUID() }));
    env.EMAIL = { send } as unknown as SendEmail;
    sqlite
      .prepare("UPDATE orders SET payment_status='paid',paid_bani=total_bani WHERE id=?")
      .run(created.orderId);
    await deliverOrderEmail(env, created.orderId, "customer.confirmation");
    expect(send.mock.calls[0][0].text).toContain("Cutiuța ta personalizată");
    expect(send.mock.calls[0][0].text).toContain("destinatarul a primit cadoul");
    expect(send.mock.calls[0][0].html).not.toContain(config.id);
    const stage = sqlite.prepare(
      "INSERT INTO studio_operations(serial_id,stage,author,note) SELECT s.id,?,'test-admin','private-note' FROM product_serials s JOIN order_items i ON i.id=s.order_item_id WHERE i.order_id=?",
    );
    stage.run("validation", created.orderId);
    await deliverOrderEmail(env, created.orderId, "customer.atelier");
    expect(send).toHaveBeenCalledTimes(1);
    stage.run("graphics", created.orderId);
    await deliverOrderEmail(env, created.orderId, "customer.atelier");
    stage.run("assembly", created.orderId);
    await deliverOrderEmail(env, created.orderId, "customer.atelier");
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1][0].text).toContain("Am început personalizarea");
    expect(send.mock.calls[1][0].text).not.toContain("private-note");
  });
  it("rejects a personalised cart line without a confirmed configuration", async () => {
    await expect(
      checkoutSubtotal(env.DB, [{ productId: "studio-" + crypto.randomUUID(), quantity: 1 }]),
    ).rejects.toThrow("Un produs nu mai este disponibil.");
    expect(sqlite.prepare("SELECT count(*) n FROM orders").get()?.n).toBe(0);
  });
  it("înregistrează individual și cutiuțele standard după acceptare", async () => {
    const cart = { ...input(), items: [{ productId: "kitten", quantity: 2 }] };
    const result = await createWebsiteOrder(env.DB, cart);
    const count = () =>
      sqlite.prepare("SELECT count(*) n FROM product_serials WHERE public_token IS NOT NULL").get()
        ?.n;
    expect(count()).toBe(0);
    sqlite.prepare("UPDATE orders SET payment_status='paid' WHERE id=?").run(result.orderId);
    sqlite.prepare("UPDATE orders SET payment_status='paid' WHERE id=?").run(result.orderId);
    expect(count()).toBe(2);
    const row = sqlite
      .prepare("SELECT workshop_standard_json snapshot FROM order_items WHERE order_id=?")
      .get(result.orderId);
    expect(JSON.parse(String(row?.snapshot))).toMatchObject({
      body: "kitten",
      standard: 1,
      extras: [],
    });
    expect(() =>
      sqlite
        .prepare("UPDATE order_items SET workshop_standard_json='{}' WHERE order_id=?")
        .run(result.orderId),
    ).toThrow("IMMUTABLE");
  });
  it("uses the same Atelier-only La Vie en Rose stock for both finishes", async () => {
    const { workshopRoseMechanismSlug } = await import("@/lib/melody-title");
    const { handleWorkshopFiles } = await import("./api/workshop-configurations");
    const account = "workshop-rose-buyer";
    const token = "e".repeat(64);
    sqlite
      .prepare(
        "INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt) VALUES(?,'rose@example.test','Client local','test','test')",
      )
      .run(account);
    sqlite
      .prepare("INSERT INTO review_sessions VALUES(?,?,?)")
      .run(await digest(token), account, Math.floor(Date.now() / 1000) + 3600);
    sqlite.exec(`
      UPDATE product_variants SET inventory_policy='deny'
      WHERE id IN ('variant_kitten_standard','variant_sunshine_standard');
      UPDATE inventory_levels SET on_hand_quantity=8,reserved_quantity=0,safety_stock_quantity=0
      WHERE variant_id IN ('variant_kitten_standard','variant_sunshine_standard');
    `);

    const configure = async (body: string) => {
      const row = sqlite
        .prepare(
          "SELECT max(sp.version) AS version FROM studio_profile_versions sp JOIN products p ON p.id=sp.product_id WHERE p.slug=?",
        )
        .get(body);
      const submission = request("/api/v1/workshop/configurations", {
        body,
        version: row?.version,
        melody: workshopRoseMechanismSlug,
        inside: null,
        outside: null,
        original: null,
        insideBrief: "Mesaj fictiv pentru verificarea Atelierului.",
        outsideBrief: "",
        extras: [],
        confirmed: true,
      });
      submission.headers.set("cookie", "cm_reviewer=" + token);
      return (await handleWorkshopFiles(submission, env as Env))!;
    };

    for (const body of ["kitten", "sunshine"]) {
      expect((await configure(body)).status).toBe(201);
    }
    const saved = sqlite
      .prepare(
        "SELECT mechanism_id, json_extract(snapshot_json,'$.melody') AS melody FROM studio_configurations WHERE account_id=?",
      )
      .all(account);
    expect(saved).toEqual(
      Array.from({ length: 2 }, () => ({
        mechanism_id: "variant_atelier_la_vie_en_rose",
        melody: "La Vie en Rose",
      })),
    );
    expect(
      sqlite
        .prepare("SELECT on_hand_quantity,location_id FROM inventory_levels WHERE variant_id=?")
        .all("variant_atelier_la_vie_en_rose"),
    ).toEqual([{ on_hand_quantity: 3, location_id: "location_main" }]);

    sqlite.exec(
      "UPDATE inventory_levels SET on_hand_quantity=0 WHERE variant_id='variant_atelier_la_vie_en_rose'",
    );
    for (const body of ["kitten", "sunshine"]) {
      expect((await configure(body)).status).toBe(409);
    }
  });
  it("only offers workshop extras that can be purchased at an active price", async () => {
    const { handleWorkshop } = await import("./api/workshop");
    const catalog = async () => {
      const response = await handleWorkshop(
        new Request("https://cutiutamagica.eu/api/v1/workshop"),
        env as Env,
      );
      const { data } = (await response!.json()) as { data: { extras: { id: string }[] } };
      return data.extras.map((e) => e.id);
    };
    expect(await catalog()).toEqual(["studio-fragrance"]);
    sqlite.exec(
      "UPDATE service_offerings SET metadata_json=json_set(metadata_json,'$.safetyVerified',0) WHERE id='studio-fragrance'",
    );
    sqlite.exec(
      "UPDATE service_offerings SET status='active' WHERE id LIKE 'studio-%'; UPDATE billing_prices SET status='active' WHERE service_offering_id IN ('studio-wrap','studio-fragrance'); UPDATE billing_prices SET status='draft' WHERE service_offering_id IN ('studio-restore','studio-exterior');",
    );
    expect(await catalog()).toEqual(["studio-wrap"]);
    sqlite.exec(
      "UPDATE service_offerings SET metadata_json=json_set(metadata_json,'$.safetyVerified',1) WHERE id='studio-fragrance'",
    );
    expect(await catalog()).toEqual(expect.arrayContaining(["studio-wrap", "studio-fragrance"]));
  });
  it.each([0, 1])(
    "înregistrează configurația la prețul de server, inclusiv cu profil din catalog (măsurat=%i)",
    async (measured) => {
      const uid = "workshop-buyer",
        token = "f".repeat(64),
        customer = crypto.randomUUID();
      sqlite
        .prepare(
          "INSERT INTO customers(id,email,email_normalized,full_name,customer_type,account_subject) VALUES(?,'test@example.test','test@example.test','Client local','registered',?)",
        )
        .run(customer, uid);
      sqlite
        .prepare(
          "INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt,customer_id) VALUES(?,'test@example.test','Client local','test','test',?)",
        )
        .run(uid, customer);
      sqlite
        .prepare("INSERT INTO review_sessions VALUES(?,?,?)")
        .run(await digest(token), uid, Math.floor(Date.now() / 1000) + 3600);
      sqlite.exec(`INSERT INTO studio_profile_versions SELECT product_id,version+1,json_set(profile_json,'$.labelWidth',48,'$.labelHeight',24),${measured},'test',CURRENT_TIMESTAMP FROM studio_profile_versions WHERE product_id='product_kitten' ORDER BY version DESC LIMIT 1;
   INSERT INTO studio_materials(id,code,name,unit,on_hand) VALUES('mat','QA-UNIT','Suport de test','buc',4);
   INSERT INTO studio_recipes VALUES('mat','body:kitten',1),('mat','studio-wrap',1);
   UPDATE studio_compatibility SET verified=1 WHERE body_product_id='product_kitten' AND mechanism_variant_id='variant_sunshine_standard';
   UPDATE product_variants SET inventory_policy='deny' WHERE product_id IN ('product_kitten','product_sunshine');
   UPDATE inventory_levels SET on_hand_quantity=2,reserved_quantity=0,safety_stock_quantity=0 WHERE variant_id IN ('variant_kitten_standard','variant_sunshine_standard');
   UPDATE service_offerings SET status='active',metadata_json='{"safetyVerified":true}' WHERE id LIKE 'studio-%';
   UPDATE billing_prices SET status='active' WHERE service_offering_id LIKE 'studio-%';`);
      const original = crypto.randomUUID(),
        inside = crypto.randomUUID(),
        outside = crypto.randomUUID();
      for (const [id, width, height] of [
        [original, 1200, 1000],
        [inside, 550, 410],
        [outside, 580, 440],
      ])
        sqlite
          .prepare(
            "INSERT INTO studio_images(id,account_id,storage_key,width,height,bytes,state) VALUES(?,?,?,?,?,500,'ready')",
          )
          .run(id, uid, id, width, height);
      const storedPhoto = vi.fn(async (): Promise<R2Object | null> => ({ size: 500 }) as R2Object);
      env.MEDIA.head = storedPhoto;
      const framing = { sourceWidth: 410, sourceHeight: 550, x: 0.75, y: -0.5, zoom: 1, angle: 90 };
      const post = async (extra: Record<string, unknown>) => {
        const r = request("/api/v1/workshop/configurations", {
          body: "kitten",
          version: 3,
          melody: "sunshine",
          inside,
          outside,
          original,
          insideBrief: "",
          outsideBrief: "",
          extras: ["studio-fragrance", "studio-restore", "studio-exterior", "studio-wrap"],
          confirmed: true,
          ...extra,
        });
        r.headers.set("cookie", "cm_reviewer=" + token);
        const { handleWorkshopFiles } = await import("./api/workshop-configurations");
        return (await handleWorkshopFiles(r, env as Env))!;
      };
      expect((await post({ total: 1 })).status).toBe(422);
      expect((await post({ melody: "got-winter" })).status).toBe(409);
      expect((await post({ inside: crypto.randomUUID() })).status).toBe(422);
      storedPhoto.mockResolvedValueOnce(null);
      expect((await post({})).status).toBe(422);
      expect((await post({ insideCrop: { ...framing, zoom: 3 } })).status).toBe(422);
      const saved = await post({ insideCrop: framing });
      expect(saved.status).toBe(201);
      const firstConfig = ((await saved.json()) as { data: { id: string; total: number } }).data;
      const finalCrop = { ...framing, zoom: 1.2, angle: 270 as const, x: -0.4 };
      const { workshopCropSize } = await import("@/lib/workshop");
      const profile = JSON.parse(
        String(
          sqlite
            .prepare(
              "SELECT profile_json FROM studio_profile_versions WHERE product_id='product_kitten' AND version=3",
            )
            .get()?.profile_json,
        ),
      );
      const finalSize = workshopCropSize(finalCrop, profile.innerWidth, profile.innerDepth);
      const finalInside = crypto.randomUUID();
      sqlite
        .prepare(
          "INSERT INTO studio_images(id,account_id,storage_key,width,height,bytes,state) VALUES(?,?,?,?,?,500,'ready')",
        )
        .run(
          finalInside,
          uid,
          "private/personalizations/workshop/" + finalInside + ".png",
          finalSize.width,
          finalSize.height,
        );
      const finalResponse = await post({ inside: finalInside, insideCrop: finalCrop });
      expect(finalResponse.status).toBe(201);
      const conf = ((await finalResponse.json()) as { data: { id: string; total: number } }).data;
      expect(conf.id).not.toBe(firstConfig.id);
      const { workshopProjectImage } = await import("./db/workshop-admin.repository");
      const thumbnail = () => workshopProjectImage(env.DB, "configuration", conf.id, 0);
      expect(await thumbnail()).toMatchObject({
        storage_key: "private/personalizations/workshop/" + finalInside + ".png",
      });
      const { handleWorkshopFiles } = await import("./api/workshop-configurations");
      const summary = await handleWorkshopFiles(
        new Request(`https://shop.test/api/v1/workshop/configurations/${conf.id}/summary`, {
          headers: { cookie: "cm_reviewer=" + token },
        }),
        env as Env,
      );
      expect(summary?.status).toBe(200);
      expect(await summary!.json()).toMatchObject({
        data: {
          id: conf.id,
          inside: finalInside,
          insideCrop: finalCrop,
          profileVersion: 3,
          total: 25900,
        },
      });
      expect(conf.total).toBe(25900);
      const row = sqlite
        .prepare("SELECT snapshot_json FROM studio_configurations WHERE id=?")
        .get(conf.id);
      expect(JSON.parse(String(row?.snapshot_json)).insideCrop).toEqual(finalCrop);
      sqlite.exec(
        "UPDATE studio_designs SET tier='limited' WHERE id='atelier-universe'; INSERT INTO studio_editions VALUES('limited-qa','Lunar QA','Colecție locală de verificare','product_kitten','atelier-universe',2,'2000-01-01','2099-12-31',1)",
      );
      const editionResponse = await post({
        inside: null,
        insideDesign: "atelier-universe",
        edition: "limited-qa",
        extras: ["studio-exterior", "studio-wrap"],
        original: null,
      });
      expect(editionResponse.status).toBe(201);
      const limited = ((await editionResponse.json()) as { data: { id: string } }).data.id;
      const cart = { ...input(), items: [{ productId: "studio-" + conf.id, quantity: 2 }] };
      expect(await checkoutSubtotal(env.DB, cart.items)).toBe(51800);
      await expect(createWebsiteOrder(env.DB, cart)).rejects.toThrow("contul");
      const order = await createWebsiteOrder(
        env.DB,
        { ...cart, customer: { ...cart.customer, email: "facturi@example.test" } },
        undefined,
        { customerAccountId: uid },
      );
      expect(await thumbnail()).toBeNull();
      expect(
        sqlite
          .prepare("SELECT customer_id,customer_email FROM orders WHERE id=?")
          .get(order.orderId),
      ).toMatchObject({ customer_id: customer, customer_email: "facturi@example.test" });
      expect(sqlite.prepare("SELECT email FROM customers WHERE id=?").get(customer)).toMatchObject({
        email: "test@example.test",
      });
      expect(
        sqlite
          .prepare(
            "SELECT count(*) n,sum(line_subtotal_bani) total FROM order_items WHERE order_id=?",
          )
          .get(order.orderId),
      ).toMatchObject({ n: 5, total: 51800 });
      expect(
        sqlite
          .prepare("SELECT count(*) n,sum(quantity) q FROM inventory_reservations WHERE order_id=?")
          .get(order.orderId),
      ).toMatchObject({ n: 2, q: 4 });
      expect(
        sqlite
          .prepare("SELECT count(*) n FROM product_serials WHERE public_token IS NOT NULL")
          .get()?.n,
      ).toBe(0);
      sqlite.prepare("UPDATE orders SET payment_status='paid' WHERE id=?").run(order.orderId);
      sqlite.prepare("UPDATE orders SET payment_status='paid' WHERE id=?").run(order.orderId);
      expect(
        sqlite
          .prepare(
            "SELECT count(DISTINCT public_token) n,count(DISTINCT serial_code) serials FROM product_serials WHERE public_token IS NOT NULL",
          )
          .get(),
      ).toMatchObject({ n: 2, serials: 2 });
      expect(
        sqlite.prepare("SELECT on_hand,reserved FROM studio_materials WHERE id='mat'").get(),
      ).toMatchObject({ on_hand: 4, reserved: 4 });
      const sample = sqlite
        .prepare(
          "SELECT public_snapshot FROM product_serials WHERE public_token IS NOT NULL LIMIT 1",
        )
        .get();
      expect(Object.keys(JSON.parse(String(sample?.public_snapshot))).sort()).toEqual([
        "finish",
        "melody",
        "model",
        "slug",
        "story",
      ]);
      expect(() =>
        sqlite.exec(
          "UPDATE order_items SET personalization_json='{}' WHERE studio_configuration_id IS NOT NULL",
        ),
      ).toThrow("IMMUTABLE");
      await expect(
        createWebsiteOrder(env.DB, { ...cart, idempotencyKey: crypto.randomUUID() }, undefined, {
          customerAccountId: uid,
        }),
      ).rejects.toThrow();
      sqlite.prepare("UPDATE orders SET order_status='cancelled' WHERE id=?").run(order.orderId);
      expect(
        sqlite.prepare("SELECT on_hand,reserved FROM studio_materials WHERE id='mat'").get(),
      ).toMatchObject({ on_hand: 4, reserved: 0 });
      const limitedCart = {
        ...cart,
        idempotencyKey: crypto.randomUUID(),
        items: [{ productId: "studio-" + limited, quantity: 2 }],
      };
      const allocated = await createWebsiteOrder(env.DB, limitedCart, undefined, {
        customerAccountId: uid,
      });
      expect(
        sqlite.prepare("SELECT number,total FROM studio_edition_units ORDER BY number").all(),
      ).toMatchObject([
        { number: 1, total: 2 },
        { number: 2, total: 2 },
      ]);
      sqlite
        .prepare("UPDATE orders SET order_status='cancelled' WHERE id=?")
        .run(allocated.orderId);
      await expect(
        createWebsiteOrder(
          env.DB,
          { ...limitedCart, idempotencyKey: crypto.randomUUID() },
          undefined,
          { customerAccountId: uid },
        ),
      ).rejects.toThrow();
      expect(() => sqlite.exec("DELETE FROM studio_edition_units")).toThrow("EDITION_IMMUTABLE");
      sqlite.exec(
        "INSERT INTO studio_profile_versions SELECT product_id,version+1,json_set(profile_json,'$.finish','Profil ulterior'),measured,'test',CURRENT_TIMESTAMP FROM studio_profile_versions WHERE product_id='product_kitten' AND version=3",
      );
      const frozen = sqlite
        .prepare(
          "SELECT personalization_json FROM order_items WHERE order_id=? AND studio_configuration_id=?",
        )
        .get(order.orderId, conf.id);
      expect(JSON.parse(String(frozen?.personalization_json))).toMatchObject({
        inside: finalInside,
        insideCrop: finalCrop,
        version: 3,
        approvalId: conf.id,
      });
      const { handleWorkshopProduction } = await import("./api/workshop-production");
      const production = await handleWorkshopProduction(
        new Request(`https://shop.test/api/v1/admin/workshop/production?orderId=${order.orderId}`),
        env as Env,
      );
      expect(production?.status).toBe(200);
      const units = ((await production!.json()) as { data: { snapshot: string }[] }).data;
      expect(units).toHaveLength(2);
      const { createReturnRequest, listAdminReturns } =
        await import("./db/commerce-operations.repository");
      const { returnRequestInputSchema } = await import("@/lib/commerce-operations-contracts");
      const item = sqlite
        .prepare("SELECT id FROM order_items WHERE studio_configuration_id=? LIMIT 1")
        .get(conf.id);
      sqlite
        .prepare(
          "INSERT INTO shipments(id,order_id,provider,status,delivered_at) VALUES('qa-workshop-delivery',?,'smartship','delivered','2026-03-26T23:10:00Z')",
        )
        .run(order.orderId);
      const declaration = returnRequestInputSchema.parse({
        orderNumber: order.orderNumber,
        email: "facturi@example.test",
        customerName: "Client Test",
        preferredResolution: "refund",
        policyAccepted: true,
        requestType: "withdrawal",
        itemIds: [item?.id],
      });
      await createReturnRequest(env.DB, declaration);
      expect((await listAdminReturns(env.DB)).requests[0].workshopDeadline).toBe(
        "2026-03-30T20:59:59.999Z",
      );
      const defect = await createReturnRequest(env.DB, {
        ...declaration,
        requestType: "nonconformity",
        reason: "Defect de mecanism",
      });
      expect(
        sqlite
          .prepare("SELECT withdrawal_deadline FROM return_requests WHERE id=?")
          .get(defect.returnId)?.withdrawal_deadline,
      ).toBeNull();
      for (const unit of units)
        expect(JSON.parse(unit.snapshot)).toMatchObject({
          inside: finalInside,
          insideCrop: finalCrop,
          version: 3,
          approvalId: conf.id,
        });
    },
  );
});

describe("Magic Cart orders and private progress", () => {
  function commercialFixture() {
    sqlite.exec(
      "UPDATE promotions SET status='ended' WHERE id='promotion_website_volume_2'; UPDATE price_list_items SET price_bani=11900 WHERE variant_id IN (SELECT id FROM product_variants WHERE product_id IN ('product_hp_keeper','product_sunshine')); UPDATE product_variants SET inventory_policy='deny'; UPDATE inventory_levels SET on_hand_quantity=50,reserved_quantity=0,safety_stock_quantity=0; UPDATE shipping_policy_configs SET free_over_bani=30000 WHERE code='RO_STANDARD'",
    );
  }
  it.each([1, 2, 3, 4, 5])(
    "keeps order, quote, service rows and idempotency exact at quantity %i",
    async (quantity) => {
      commercialFixture();
      const form = input();
      form.items = [
        {
          productId: "hp-keeper",
          quantity,
          fragranceUnits: Array.from({ length: quantity }, (_, i) => i).filter((i) => i % 2 === 0),
        },
      ];
      const merchandise = (quantity === 1 ? 11900 : quantity === 2 ? 10710 : 10115) * quantity;
      const scent = Math.ceil(quantity / 2) * 1500;
      const created = await createWebsiteOrder(env.DB, form);
      expect(created.subtotal).toBe((11900 * quantity + scent) / 100);
      expect(await checkoutSubtotal(env.DB, form.items)).toBe(merchandise);
      expect(created.total).toBe((merchandise + scent + (merchandise >= 30000 ? 0 : 1900)) / 100);
      const rows = sqlite
        .prepare(
          "SELECT item_type,quantity,line_total_bani,sku,personalization_json FROM order_items WHERE order_id=?",
        )
        .all(created.orderId);
      expect(rows.reduce((n, r) => n + Number(r.line_total_bani), 0) + created.shipping * 100).toBe(
        Math.round(created.total * 100),
      );
      expect(rows.find((r) => r.item_type === "service")).toMatchObject({
        quantity: Math.ceil(quantity / 2),
        line_total_bani: scent,
      });
      expect(rows.find((r) => r.item_type === "product")?.quantity).toBe(quantity);
      const productSku = rows.find((r) => r.item_type === "product")?.sku;
      expect(created.analyticsItems).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            item_id: productSku,
            quantity,
            price: merchandise / quantity / 100,
          }),
          expect.objectContaining({
            item_id: rows.find((r) => r.item_type === "service")?.sku,
            quantity: Math.ceil(quantity / 2),
            price: 15,
          }),
        ]),
      );
      expect(
        created.analyticsItems?.reduce(
          (sum, item) => sum + Math.round(item.price * 100) * item.quantity,
          0,
        ),
      ).toBe(merchandise + scent);
      expect(() =>
        sqlite
          .prepare("UPDATE order_items SET personalization_json='{}' WHERE order_id=?")
          .run(created.orderId),
      ).toThrow("IMMUTABLE_MAGIC_CART_SELECTION");
      expect(await createWebsiteOrder(env.DB, form)).toEqual({ ...created, replayed: true });
      expect(sqlite.prepare("SELECT count(*) n FROM orders").get()?.n).toBe(1);
      expect(
        sqlite
          .prepare("SELECT sum(quantity) n FROM inventory_reservations WHERE order_id=?")
          .get(created.orderId)?.n,
      ).toBe(quantity);
    },
  );
  it("checks every scent selection for quantities one through five against persisted totals", async () => {
    commercialFixture();
    sqlite.exec("UPDATE inventory_levels SET on_hand_quantity=10000");
    let checked = 0;
    for (let quantity = 1; quantity <= 5; quantity++)
      for (let mask = 0; mask < 2 ** quantity; mask++) {
        const units = Array.from({ length: quantity }, (_, i) => i).filter(
          (i) => (mask & (1 << i)) !== 0,
        );
        const form = {
          ...input(),
          items: [{ productId: "hp-keeper", quantity, fragranceUnits: units }],
        };
        const merchandise = (quantity === 1 ? 11900 : quantity === 2 ? 10710 : 10115) * quantity;
        const created = await createWebsiteOrder(env.DB, form);
        const expected = merchandise + units.length * 1500 + (merchandise >= 30000 ? 0 : 1900);
        expect(Math.round(created.total * 100)).toBe(expected);
        const lines = sqlite
          .prepare("SELECT item_type,quantity,line_total_bani FROM order_items WHERE order_id=?")
          .all(created.orderId);
        expect(
          lines
            .filter((r) => r.item_type === "service")
            .reduce((n, r) => n + Number(r.quantity), 0),
        ).toBe(units.length);
        expect(
          lines.reduce((n, r) => n + Number(r.line_total_bani), 0) + created.shipping * 100,
        ).toBe(expected);
        checked++;
      }
    expect(checked).toBe(62);
  });
  it("does not grant free delivery for perfume or mix different model quantities into Duo", async () => {
    commercialFixture();
    const form = input();
    form.items = [
      { productId: "hp-keeper", quantity: 1, fragranceUnits: [0] },
      { productId: "sunshine", quantity: 1, fragranceUnits: [0] },
    ];
    const created = await createWebsiteOrder(env.DB, form);
    expect(created.discount).toBe(0);
    expect(created.shipping).toBe(19);
    expect(created.total).toBe(287);
    form.items = [{ productId: "hp-keeper", quantity: 2, fragranceUnits: [0, 1] }];
    const two = await createWebsiteOrder(env.DB, { ...form, idempotencyKey: crypto.randomUUID() });
    expect(two.shipping).toBe(19);
    expect(two.total).toBe(263.2);
  });
  it("rejects unsafe/disabled scent, stale manipulated totals and aggregate quantities", async () => {
    commercialFixture();
    const form = input();
    form.items = [{ productId: "hp-keeper", quantity: 2, fragranceUnits: [1] }];
    expect((await readCartFragrance(env.DB))?.available).toBe(true);
    await expect(createWebsiteOrder(env.DB, { ...form, expectedTotalBani: 1 })).rejects.toThrow();
    sqlite.exec(
      "UPDATE service_offerings SET metadata_json=json_set(metadata_json,'$.safetyVerified',json('false')) WHERE id='studio-fragrance'",
    );
    await expect(createWebsiteOrder(env.DB, form)).rejects.toThrow(/Parfumarea/);
    expect(
      websiteOrderInputSchema.safeParse({
        ...form,
        items: [
          { productId: "hp-keeper", quantity: 3 },
          { productId: "hp-keeper", quantity: 3 },
        ],
      }).success,
    ).toBe(false);
    expect(sqlite.prepare("SELECT count(*) n FROM orders").get()?.n).toBe(0);
  });
  function sessionRequest(
    method: string,
    body?: unknown,
    cookieValue?: string,
    origin = "https://shop.test",
  ) {
    return new Request("https://shop.test/api/v1/cart/session", {
      method,
      headers: {
        origin,
        "content-type": "application/json",
        ...(cookieValue ? { cookie: cookieValue } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  }
  it("saves encrypted private data in one cart, rejects CSRF and replay, expires and converts safely", async () => {
    env.INTEGRATION_ENCRYPTION_KEY = btoa("1".repeat(32));
    const clientId = crypto.randomUUID();
    const first = await handleCartSession(
      sessionRequest("PUT", {
        clientId,
        sequence: 1,
        cart: [{ productId: "hp-keeper", quantity: 2, fragranceUnits: [1] }],
        checkout: {
          customer: {
            name: "PRIVATE-NAME",
            email: "private@example.test",
            address: "PRIVATE-ADDRESS",
          },
        },
      }),
      env,
    );
    expect(first?.status).toBe(200);
    const cookieValue = first!.headers.get("set-cookie")!.split(";")[0];
    expect(first!.headers.get("set-cookie")).toContain("HttpOnly");
    expect(first!.headers.get("set-cookie")).toContain("Secure");
    expect(first!.headers.get("cache-control")).toContain("no-store");
    const stored = sqlite.prepare("SELECT * FROM carts").get()!;
    expect(JSON.stringify(stored)).not.toContain("PRIVATE");
    expect(JSON.stringify(stored)).not.toContain("private@example.test");
    expect(JSON.stringify(stored)).not.toContain(cookieValue.split("=")[1]);
    const next = await handleCartSession(
      sessionRequest(
        "PUT",
        { clientId, sequence: 2, checkout: { customer: { city: "Cluj" } } },
        cookieValue,
      ),
      env,
    );
    expect(next?.status).toBe(200);
    expect(sqlite.prepare("SELECT count(*) n FROM carts").get()?.n).toBe(1);
    const replay = await handleCartSession(
      sessionRequest(
        "PUT",
        { clientId, sequence: 1, checkout: { customer: { name: "STALE" } } },
        cookieValue,
      ),
      env,
    );
    expect(
      (
        (await replay!.json()) as {
          data: { checkout: { customer: { name: string; city: string } } };
        }
      ).data.checkout.customer,
    ).toMatchObject({ name: "PRIVATE-NAME", city: "Cluj" });
    const csrf = await handleCartSession(
      sessionRequest("PUT", { clientId, sequence: 3 }, cookieValue, "https://evil.test"),
      env,
    );
    expect(csrf?.status).toBe(403);
    sqlite.prepare("UPDATE carts SET updated_at='2020-01-01T00:00:00.000Z'").run();
    await expireCartSessions(env);
    expect(sqlite.prepare("SELECT status FROM carts").get()?.status).toBe("abandoned");
    const created = await order();
    await convertCartSession(sessionRequest("GET", undefined, cookieValue), env, created.orderId);
    expect(
      sqlite.prepare("SELECT status,checkout_ciphertext,has_email FROM carts").get(),
    ).toMatchObject({ status: "converted", checkout_ciphertext: null, has_email: 0 });
    const late = await handleCartSession(
      sessionRequest(
        "PUT",
        { clientId, sequence: 4, checkout: { customer: { name: "LATE" } } },
        cookieValue,
      ),
      env,
    );
    expect(late?.status).toBe(200);
    expect(sqlite.prepare("SELECT count(*) n FROM carts").get()?.n).toBe(1);
    expect(
      sqlite.prepare("SELECT checkout_ciphertext FROM carts").get()?.checkout_ciphertext,
    ).toBeNull();
    sqlite.prepare("UPDATE carts SET expires_at='2020-01-01'").run();
    await expireCartSessions(env);
    expect(sqlite.prepare("SELECT count(*) n FROM carts").get()?.n).toBe(0);
    expect(sqlite.prepare("SELECT count(*) n FROM cart_items").get()?.n).toBe(0);
  });
  it("rejects financial/card data in progress and creates no anonymous GET sessions", async () => {
    env.INTEGRATION_ENCRYPTION_KEY = btoa("1".repeat(32));
    const fresh = await handleCartSession(sessionRequest("GET"), env);
    expect(fresh?.status).toBe(200);
    expect(sqlite.prepare("SELECT count(*) n FROM carts").get()?.n).toBe(0);
    const bad = await handleCartSession(
      sessionRequest("PUT", {
        clientId: crypto.randomUUID(),
        sequence: 1,
        checkout: { cardNumber: "4111111111111111" },
      }),
      env,
    );
    expect(bad?.status).toBe(400);
    expect(sqlite.prepare("SELECT count(*) n FROM carts").get()?.n).toBe(0);
  });
});

it("Magic Cart preserves Rewards rules and allocates its discount only to merchandise", async () => {
  sqlite.exec(
    "UPDATE promotions SET status='ended' WHERE id='promotion_website_volume_2'; UPDATE price_list_items SET price_bani=11900; UPDATE shipping_policy_configs SET free_over_bani=30000 WHERE code='RO_STANDARD'; INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt,status,auth_mode) VALUES('cart-rewards','test@example.test','Client Magic','unused','unused','active','oauth')",
  );
  await saveGiftProfile(env.DB, "cart-rewards", {
    recipients: ["mama"],
    occasions: ["aniversare"],
    themes: ["muzică"],
  });
  await magicRewardsDashboard(env.DB, { id: "cart-rewards", email: "test@example.test" });
  const [reward, repeated] = await Promise.all([
    redeemMagicStars(env.DB, "cart-rewards", true),
    redeemMagicStars(env.DB, "cart-rewards", true),
  ]);
  expect(repeated).toEqual(reward);
  expect(
    sqlite
      .prepare(
        "SELECT redeemed_stars FROM magic_star_accounts WHERE review_account_id='cart-rewards'",
      )
      .get()?.redeemed_stars,
  ).toBe(5);
  const form = {
    ...input(),
    promotionCode: reward.code,
    items: [{ productId: "hp-keeper", quantity: 3, fragranceUnits: [0, 1, 2] }],
  };
  await expect(
    checkoutSubtotal(env.DB, form.items, form.promotionCode, form.customer),
  ).rejects.toThrow("contul");
  expect(
    await checkoutSubtotal(env.DB, form.items, form.promotionCode, {
      ...form.customer,
      reviewAccountId: "cart-rewards",
    }),
  ).toBe(30345 - reward.valueBani);
  const orders = await Promise.allSettled([
    createWebsiteOrder(env.DB, form, undefined, { customerAccountId: "cart-rewards" }),
    createWebsiteOrder(env.DB, { ...form, idempotencyKey: crypto.randomUUID() }, undefined, {
      customerAccountId: "cart-rewards",
    }),
  ]);
  const succeeded = orders.filter((outcome) => outcome.status === "fulfilled");
  expect(succeeded).toHaveLength(1);
  const created = succeeded[0].value;
  expect(
    sqlite.prepare("SELECT count(*) AS n FROM magic_star_rewards WHERE status='used'").get()?.n,
  ).toBe(1);
  sqlite
    .prepare("UPDATE promotion_codes SET status='active', used_count=0 WHERE code=?")
    .run(reward.code);
  expect(await redeemMagicStars(env.DB, "cart-rewards", true)).toEqual(reward);
  expect(created.shipping).toBe(19);
  expect(created.total).toBe((30345 - reward.valueBani + 4500 + 1900) / 100);
  const lines = sqlite
    .prepare("SELECT item_type,line_total_bani,sku FROM order_items WHERE order_id=?")
    .all(created.orderId);
  const productSku = lines.find((r) => r.item_type === "product")?.sku;
  const reportedProducts = created.analyticsItems?.filter((item) => item.item_id === productSku);
  expect(reportedProducts?.reduce((sum, item) => sum + item.quantity, 0)).toBe(3);
  expect(
    reportedProducts?.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0),
  ).toBe(30345 - reward.valueBani);
  expect(
    created.analyticsItems?.reduce(
      (sum, item) => sum + Math.round(item.price * 100) * item.quantity,
      0,
    ),
  ).toBe(30345 - reward.valueBani + 4500);
  expect(lines.find((r) => r.item_type === "service")?.line_total_bani).toBe(4500);
  expect(lines.reduce((sum, r) => sum + Number(r.line_total_bani), 0)).toBe(
    Math.round((created.total - created.shipping) * 100),
  );
});
it("Magic Cart refuses concurrent overselling and production scent applies only to selected units", async () => {
  sqlite.exec(
    "UPDATE product_variants SET inventory_policy='deny' WHERE id='variant_kitten_standard'; UPDATE inventory_levels SET on_hand_quantity=1,reserved_quantity=0,safety_stock_quantity=0 WHERE variant_id='variant_kitten_standard'",
  );
  const form = { ...input(), items: [{ productId: "kitten", quantity: 1, fragranceUnits: [0] }] };
  const results = await Promise.allSettled([
    createWebsiteOrder(env.DB, form),
    createWebsiteOrder(env.DB, { ...form, idempotencyKey: crypto.randomUUID() }),
  ]);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect(
    sqlite.prepare("SELECT sum(quantity) n FROM inventory_reservations WHERE status='active'").get()
      ?.n,
  ).toBe(1);
  const selections = JSON.stringify({
    magicCart: {
      fragranceUnits: [1],
      fragrance: { id: "studio-fragrance", name: "Parfum de atelier", price: 1500 },
    },
  });
  const standard = JSON.stringify({ extras: [] });
  expect(
    JSON.parse(
      withCartFragrance({ unit: 1, snapshot: standard, cartSelections: selections }).snapshot,
    ).extras,
  ).toEqual([]);
  expect(
    JSON.parse(
      withCartFragrance({ unit: 2, snapshot: standard, cartSelections: selections }).snapshot,
    ).extras[0].id,
  ).toBe("studio-fragrance");
});
it("Magic Cart prevents access to another account's private draft after logout or account switch", async () => {
  env.INTEGRATION_ENCRYPTION_KEY = btoa("1".repeat(32));
  const token = "c".repeat(64),
    otherToken = "d".repeat(64),
    clientId = crypto.randomUUID();
  for (const [id, email, value] of [
    ["cart-owner", "owner@example.test", token],
    ["cart-other", "other@example.test", otherToken],
  ]) {
    sqlite
      .prepare(
        "INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt) VALUES(?,?,'Client','unused','unused')",
      )
      .run(id, email);
    sqlite
      .prepare("INSERT INTO review_sessions VALUES(?,?,?)")
      .run(await digest(value), id, Math.floor(Date.now() / 1000) + 3600);
  }
  const first = new Request("https://shop.test/api/v1/cart/session", {
    method: "PUT",
    headers: {
      origin: "https://shop.test",
      "content-type": "application/json",
      cookie: "cm_reviewer=" + token,
    },
    body: JSON.stringify({
      clientId,
      sequence: 1,
      checkout: { customer: { email: "owner@example.test", address: "PRIVATE-OWNER" } },
    }),
  });
  const saved = await handleCartSession(first, env);
  expect(saved?.status).toBe(200);
  const cookie = saved!.headers.get("set-cookie")!.split(";")[0];
  for (const identity of ["", "; cm_reviewer=" + otherToken]) {
    const response = await handleCartSession(
      new Request("https://shop.test/api/v1/cart/session", {
        headers: { cookie: cookie + identity },
      }),
      env,
    );
    const text = await response!.text();
    expect(text).not.toContain("PRIVATE-OWNER");
    expect(text).not.toContain("owner@example.test");
  }
});

describe("Product Extra Magic", () => {
  function extrasFixture(stock = 20) {
    sqlite.exec(readFileSync(resolve("cloudflare/d1/seed/0004_extra_magic.sql"), "utf8"));
    sqlite.exec(
      "UPDATE promotions SET status='ended' WHERE id='promotion_website_volume_2'; UPDATE price_list_items SET price_bani=11900 WHERE variant_id IN (SELECT id FROM product_variants WHERE product_id IN ('product_hp_keeper','product_sunshine')); UPDATE product_variants SET inventory_policy='deny'; UPDATE inventory_levels SET on_hand_quantity=100,reserved_quantity=0,safety_stock_quantity=0; UPDATE shipping_policy_configs SET free_over_bani=30000 WHERE code='RO_STANDARD'",
    );
    sqlite.prepare("UPDATE studio_materials SET on_hand=? WHERE id LIKE 'extra-%'").run(stock);
  }
  const ids = ["studio-wrap", "extra-priority", "extra-body", "extra-mechanism"] as const;
  it.each([1, 2, 3, 4, 5])(
    "prices every selected unit at quantity %i, priority once and immutable snapshots",
    async (quantity) => {
      extrasFixture();
      const units = Array.from({ length: quantity }, (_, i) => i);
      const form = {
        ...input(),
        items: [
          {
            productId: "hp-keeper",
            quantity,
            fragranceUnits: units,
            extras: ids.map((id) => ({ id, units })),
          },
        ],
      };
      const created = await createWebsiteOrder(env.DB, form);
      const merchandise = (quantity === 1 ? 11900 : quantity === 2 ? 10710 : 10115) * quantity;
      const extras = 13900 * quantity + 2500;
      expect(Math.round(created.total * 100)).toBe(
        merchandise + extras + (merchandise >= 30000 ? 0 : 1900),
      );
      const rows = sqlite
        .prepare("SELECT * FROM order_items WHERE order_id=?")
        .all(created.orderId);
      expect(rows.reduce((sum, r) => sum + Number(r.line_total_bani), 0)).toBe(
        merchandise + extras,
      );
      expect(rows.find((r) => r.service_offering_id === "extra-priority")?.quantity).toBe(1);
      expect(
        rows
          .filter(
            (r) =>
              r.service_offering_id === "extra-body" || r.service_offering_id === "extra-mechanism",
          )
          .every((r) => r.quantity === quantity),
      ).toBe(true);
      expect(sqlite.prepare("SELECT sum(units) n FROM studio_material_reservations").get()?.n).toBe(
        quantity * 2,
      );
      await expect(
        createWebsiteOrder(env.DB, {
          ...form,
          expectedTotalBani: 1,
          idempotencyKey: crypto.randomUUID(),
        }),
      ).rejects.toThrow();
      expect(await createWebsiteOrder(env.DB, form)).toEqual({ ...created, replayed: true });
      expect(sqlite.prepare("SELECT count(*) n FROM studio_material_reservations").get()?.n).toBe(
        2,
      );
      expect(() =>
        sqlite
          .prepare(
            "UPDATE order_items SET personalization_json='{}' WHERE order_id=? AND item_type='product'",
          )
          .run(created.orderId),
      ).toThrow("IMMUTABLE_MAGIC_CART_SELECTION");
    },
  );
  it("registers the new love model components with zero stock and reserves separately after stock is recorded", async () => {
    extrasFixture(0);
    const form = {
      ...input(),
      items: [
        {
          productId: "falling-in-love",
          quantity: 2,
          extras: [
            { id: "extra-body" as const, units: [0] },
            { id: "extra-mechanism" as const, units: [1] },
          ],
        },
      ],
    };
    await expect(createWebsiteOrder(env.DB, form)).rejects.toThrow(/Stoc insuficient/);
    sqlite.exec(
      "UPDATE studio_materials SET on_hand=1 WHERE id IN ('extra-body-falling-in-love','extra-mechanism-falling-in-love')",
    );
    const created = await createWebsiteOrder(env.DB, form);
    const lines = sqlite
      .prepare(
        "SELECT service_offering_id,quantity,personalization_json FROM order_items WHERE order_id=? AND item_type='service' ORDER BY service_offering_id",
      )
      .all(created.orderId);
    expect(
      lines.map((line) => ({
        id: line.service_offering_id,
        quantity: line.quantity,
        units: JSON.parse(String(line.personalization_json)).extraMagic.units,
      })),
    ).toEqual([
      { id: "extra-body", quantity: 1, units: [0] },
      { id: "extra-mechanism", quantity: 1, units: [1] },
    ]);
    expect(
      sqlite
        .prepare(
          "SELECT SUM(reserved) AS total FROM studio_materials WHERE id IN ('extra-body-falling-in-love','extra-mechanism-falling-in-love')",
        )
        .get()?.total,
    ).toBe(2);
  });

  it("charges priority once across different models; quotes all extras even with fragrance", async () => {
    extrasFixture();
    const items = ["hp-keeper", "sunshine"].map((productId) => ({
      productId,
      quantity: 1,
      fragranceUnits: [0],
      extras: [
        { id: "extra-priority" as const, units: [0] },
        { id: "studio-wrap" as const, units: [0] },
      ],
    }));
    const created = await createWebsiteOrder(env.DB, { ...input(), items });
    const { checkoutFragranceTotal } = await import("./db/order.repository");
    expect(await checkoutFragranceTotal(env.DB, items)).toBe(9500);
    expect(created.shipping).toBe(19); // Services never unlock free shipping.
    expect(created.total).toBe(352);
    expect(
      created.analyticsItems?.reduce(
        (sum, item) => sum + Math.round(item.price * 100) * item.quantity,
        0,
      ),
    ).toBe(33300);
    expect(created.analyticsItems?.filter((item) => item.price === 25)).toHaveLength(1);
    expect(
      sqlite
        .prepare(
          "SELECT sum(quantity) n FROM order_items WHERE service_offering_id='extra-priority'",
        )
        .get()?.n,
    ).toBe(1);
    expect(await shippingFingerprint({ ...input(), items }, 33300)).not.toBe(
      await shippingFingerprint(
        { ...input(), items: items.map((i) => ({ ...i, extras: [] })) },
        33300,
      ),
    );
  });
  it("preserves extra metadata when editing and enforces model compatibility", async () => {
    extrasFixture();
    const { handleWorkshopProduction } = await import("./api/workshop-production");
    const result = await handleWorkshopProduction(
      request(
        "/api/v1/admin/workshop/settings",
        {
          action: "service",
          id: "extra-body",
          name: "Cutiuță din lemn fără mecanism",
          description: "Corp separat",
          price: 4500,
          active: true,
          instruction: "Adaugă separat",
          safetyVerified: false,
          bodies: ["sunshine"],
        },
        "PUT",
      ),
      env,
    );
    expect(result!.status).toBe(200);
    expect(
      JSON.parse(
        String(
          sqlite.prepare("SELECT metadata_json FROM service_offerings WHERE id='extra-body'").get()
            ?.metadata_json,
        ),
      ).extraMagic.physical,
    ).toBe(true);
    await expect(
      createWebsiteOrder(env.DB, {
        ...input(),
        items: [
          { productId: "hp-keeper", quantity: 1, extras: [{ id: "extra-body", units: [0] }] },
        ],
      }),
    ).rejects.toThrow(/nu mai este disponibilă/);
    const recipe = await handleWorkshopProduction(
      request(
        "/api/v1/admin/workshop/settings",
        {
          action: "recipe",
          material: "extra-body-sunshine",
          subject: "extra:extra-body:sunshine",
          units: 1,
        },
        "PUT",
      ),
      env,
    );
    expect(recipe!.status).toBe(200);
  });
  it("sends component goods and services correctly to the invoice adapter with exact totals", async () => {
    extrasFixture();
    const provider = await import("./integrations/oblio");
    const emit = vi
      .spyOn(provider, "emitOblioInvoice")
      .mockResolvedValue({ series: "QA", number: "1", pdfUrl: null });
    sqlite.exec(
      "UPDATE legal_entities SET status='verified' WHERE id='legal_entity_main'; INSERT INTO invoice_series(id,code,prefix,status) VALUES('qa-series','QA','QA','active'); UPDATE operational_settings SET value_json=json_set(value_json,'$.invoiceProvider','oblio','$.oblioEmail','billing@example.test') WHERE key='commerce.checkout'",
    );
    const form = {
      ...input(),
      items: [
        {
          productId: "hp-keeper",
          quantity: 2,
          fragranceUnits: [0, 1],
          extras: ids.map((id) => ({ id, units: [0, 1] })),
        },
      ],
    };
    const created = await createWebsiteOrder(env.DB, form);
    const { issueInvoiceForOrder } = await import("./services/commerce-operations.service");
    await issueInvoiceForOrder(env, created.orderId, {
      id: "test-admin",
      email: "test@example.test",
    });
    const lines = emit.mock.calls[0][1].lines;
    expect(
      lines
        .filter((l) => l.sku.startsWith("CM-EX-BODY") || l.sku.startsWith("CM-EX-MECH"))
        .every((l) => l.itemType === "product"),
    ).toBe(true);
    expect(lines.find((l) => l.sku === "CM-EX-PRIORITY")).toMatchObject({
      quantity: 1,
      itemType: "service",
      unitPrice: 25,
    });
    expect(Math.round(lines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0) * 100)).toBe(
      Math.round(created.total * 100),
    );
    const stored = sqlite
      .prepare(
        "SELECT l.unit,oi.service_offering_id FROM invoice_lines l JOIN order_items oi ON oi.id=l.order_item_id",
      )
      .all();
    expect(stored.find((l) => l.service_offering_id === "extra-body")?.unit).toBe("buc");
    expect(stored.find((l) => l.service_offering_id === "studio-wrap")?.unit).toBe("serv");
    await issueInvoiceForOrder(env, created.orderId, {
      id: "test-admin",
      email: "test@example.test",
    });
    expect(emit).toHaveBeenCalledTimes(1);
  });
  it("rolls back the order if a component recipe disappears after the quote", async () => {
    extrasFixture();
    const original = env.DB.batch.bind(env.DB);
    vi.spyOn(env.DB, "batch").mockImplementationOnce(async (statements) => {
      sqlite.exec("DELETE FROM studio_recipes WHERE subject='extra:extra-body:hp-keeper'");
      return original(statements);
    });
    await expect(
      createWebsiteOrder(env.DB, {
        ...input(),
        items: [
          { productId: "hp-keeper", quantity: 1, extras: [{ id: "extra-body", units: [0] }] },
        ],
      }),
    ).rejects.toThrow(/Stocul s-a schimbat/);
    expect(sqlite.prepare("SELECT count(*) n FROM orders").get()?.n).toBe(0);
  });
  it("preserves Extra Magic in recovery totals and rendered reminders", async () => {
    extrasFixture();
    env.INTEGRATION_ENCRYPTION_KEY = btoa("1".repeat(32));
    const cart = [
      {
        productId: "hp-keeper",
        quantity: 2,
        fragranceUnits: [0],
        extras: [
          { id: "studio-wrap", units: [0, 1] },
          { id: "extra-priority", units: [0] },
        ],
      },
    ];
    const saved = await handleCartSession(
      request("/api/v1/cart/session", { clientId: crypto.randomUUID(), sequence: 1, cart }, "PUT"),
      env,
    );
    expect(saved?.status).toBe(200);
    const recovery = await import("./services/cart-recovery");
    const row = sqlite
      .prepare("SELECT * FROM carts LIMIT 1")
      .get() as unknown as import("./services/cart-recovery").RecoveryCart;
    const selection = await recovery.recoverySelection(env, row);
    expect(selection.items).toMatchObject(cart);
    expect(selection.total).toBe(29420);
    const { recoverySettingsSchema } = await import("@/lib/cart-recovery-contracts");
    const mail = recovery.renderRecoveryEmail(
      1,
      recoverySettingsSchema.parse({}),
      selection,
      "https://shop.test/cos#recuperare=test",
      "https://shop.test/unsubscribe",
    );
    expect(mail.html).toContain("Ambalaj Cutie Premium");
    expect(mail.html).toContain("Procesare Prioritară");
    expect(mail.html).toMatch(/294[,.]20/);
  });
  it("rejects zero component stock and disabled offerings without creating orders", async () => {
    extrasFixture(0);
    const form = {
      ...input(),
      items: [
        {
          productId: "hp-keeper",
          quantity: 1,
          extras: [{ id: "extra-body" as const, units: [0] }],
        },
      ],
    };
    await expect(createWebsiteOrder(env.DB, form)).rejects.toThrow(/Stoc insuficient/);
    sqlite.exec("UPDATE service_offerings SET status='draft' WHERE id='extra-priority'");
    await expect(
      createWebsiteOrder(env.DB, {
        ...form,
        items: [
          { productId: "hp-keeper", quantity: 1, extras: [{ id: "extra-priority", units: [0] }] },
        ],
      }),
    ).rejects.toThrow(/nu mai este disponibilă/);
    expect(sqlite.prepare("SELECT count(*) n FROM orders").get()?.n).toBe(0);
  });
  it("atomically reserves the last component; cancellation releases and shipping consumes", async () => {
    extrasFixture(1);
    const form = {
      ...input(),
      items: [
        {
          productId: "hp-keeper",
          quantity: 1,
          extras: [{ id: "extra-mechanism" as const, units: [0] }],
        },
      ],
    };
    const outcomes = await Promise.allSettled([
      createWebsiteOrder(env.DB, form),
      createWebsiteOrder(env.DB, { ...form, idempotencyKey: crypto.randomUUID() }),
    ]);
    expect(outcomes.filter((o) => o.status === "fulfilled")).toHaveLength(1);
    const created = outcomes.find((o) => o.status === "fulfilled")!;
    if (created.status !== "fulfilled") throw Error("missing order");
    expect(
      sqlite
        .prepare(
          "SELECT on_hand,reserved FROM studio_materials WHERE id='extra-mechanism-hp-keeper'",
        )
        .get(),
    ).toMatchObject({ on_hand: 1, reserved: 1 });
    sqlite
      .prepare("UPDATE orders SET order_status='cancelled' WHERE id=?")
      .run(created.value.orderId);
    expect(
      sqlite
        .prepare(
          "SELECT on_hand,reserved FROM studio_materials WHERE id='extra-mechanism-hp-keeper'",
        )
        .get(),
    ).toMatchObject({ on_hand: 1, reserved: 0 });
    const next = await createWebsiteOrder(env.DB, { ...form, idempotencyKey: crypto.randomUUID() });
    sqlite.prepare("UPDATE orders SET fulfillment_status='shipped' WHERE id=?").run(next.orderId);
    expect(
      sqlite
        .prepare(
          "SELECT on_hand,reserved FROM studio_materials WHERE id='extra-mechanism-hp-keeper'",
        )
        .get(),
    ).toMatchObject({ on_hand: 0, reserved: 0 });
  });
  it("restores selections from the existing private cart session", async () => {
    extrasFixture();
    env.INTEGRATION_ENCRYPTION_KEY = btoa("1".repeat(32));
    const cart = [
      {
        productId: "hp-keeper",
        quantity: 2,
        extras: [
          { id: "studio-wrap", units: [1] },
          { id: "extra-priority", units: [0] },
        ],
      },
    ];
    const saved = await handleCartSession(
      request("/api/v1/cart/session", { cart, clientId: crypto.randomUUID(), sequence: 1 }, "PUT"),
      env,
    );
    expect(saved?.status).toBe(200);
    const cookie = saved!.headers.get("set-cookie")!.split(";")[0];
    const restored = await handleCartSession(
      new Request("https://shop.test/api/v1/cart/session", { headers: { cookie } }),
      env,
    );
    const payload = (await restored!.json()) as { data: { cart: unknown[] } };
    expect(payload.data.cart).toMatchObject(cart);
  });
  it("rejects manipulated extra ids, price injection, duplicate and out-of-range units", () => {
    for (const extras of [
      [{ id: "bogus", units: [0] }],
      [{ id: "studio-wrap", units: [0], price: 1 }],
      [{ id: "studio-wrap", units: [1] }],
      [{ id: "studio-wrap", units: [0, 0] }],
      [
        { id: "studio-wrap", units: [0] },
        { id: "studio-wrap", units: [0] },
      ],
    ])
      expect(
        websiteOrderInputSchema.safeParse({
          ...input(),
          items: [{ productId: "hp-keeper", quantity: 1, extras }],
        }).success,
      ).toBe(false);
  });
});
describe("Magic Cart Recovery", () => {
  async function setupRecovery(options: Record<string, unknown> = {}) {
    const { recoverySettingsSchema } = await import("@/lib/cart-recovery-contracts");
    const settings = recoverySettingsSchema.parse({
      enabled: true,
      legalAcknowledged: true,
      ...options,
    });
    sqlite
      .prepare(
        "INSERT INTO operational_settings(key,value_json,updated_at) VALUES('commerce.cart-recovery',?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))",
      )
      .run(JSON.stringify(settings));
    sqlite.exec(
      "UPDATE promotions SET status='ended' WHERE id='promotion_website_volume_2'; UPDATE price_list_items SET price_bani=11900; UPDATE product_variants SET cost_bani=3000; UPDATE inventory_levels SET on_hand_quantity=1000,reserved_quantity=0,safety_stock_quantity=0",
    );
    env.APP_ENV = "production";
    env.RESEND_API_KEY = "re_local";
    env.RESEND_WEBHOOK_SECRET = "whsec_" + btoa("w".repeat(32));
    env.INTEGRATION_ENCRYPTION_KEY = btoa("1".repeat(32));
    const response = await handleCartSession(
      new Request("https://shop.test/api/v1/cart/session", {
        method: "PUT",
        headers: { origin: "https://shop.test", "content-type": "application/json" },
        body: JSON.stringify({
          clientId: crypto.randomUUID(),
          sequence: 1,
          cart: [{ productId: "kitten", quantity: 2, fragranceUnits: [1] }],
          checkout: {
            customer: {
              name: "Prieten Local",
              email: "recover@example.test",
              address: "PRIVATE-ADDRESS",
            },
            recoveryConsent: true,
          },
        }),
      }),
      env,
    );
    expect(response?.status).toBe(200);
    const cart = sqlite.prepare("SELECT * FROM carts ORDER BY rowid DESC LIMIT 1").get()!;
    sqlite
      .prepare("UPDATE carts SET updated_at=? WHERE id=?")
      .run(new Date(Date.now() - 80 * 3600_000).toISOString(), cart.id);
    sqlite
      .prepare("UPDATE cart_recovery_deliveries SET due_at=? WHERE cart_id=?")
      .run(new Date(Date.now() - 1000).toISOString(), cart.id);
    const deliveries = sqlite
      .prepare("SELECT * FROM cart_recovery_deliveries WHERE cart_id=? ORDER BY stage")
      .all(cart.id);
    return {
      settings,
      cart,
      deliveries,
      cookie: response!.headers.get("set-cookie")!.split(";")[0],
    };
  }
  it("separates optional traffic from cart activity and gates draft contacts by role, origin, revision and expiry", async () => {
    const { cart, cookie } = await setupRecovery();
    const { handleCartRecovery } = await import("./api/cart-recovery");
    const { observeAbandonedCarts } = await import("./services/cart-recovery");
    const { authenticateAdminRequest } = await import("@/lib/admin-auth");
    const base = "https://shop.test/api/v1/admin/cart-recovery?view=";
    const sample = { views: 4, productViews: 2, plays: 1, adds: 1, seconds: 96 };
    const visit = async (value: unknown) =>
      handleCartSession(
        new Request("https://shop.test/api/v1/cart/session?visit=1", {
          method: "PUT",
          headers: { origin: "https://shop.test", cookie, "content-type": "application/json" },
          body: JSON.stringify({ revision: cart.draft_revision, visit: value }),
        }),
        env,
      );
    expect((await visit({ ...sample, path: "/cont" }))?.status).toBe(400);
    const priorUpdated = sqlite.prepare("SELECT updated_at FROM carts").get()?.updated_at;
    expect((await visit(sample))?.status).toBe(200);
    expect(sqlite.prepare("SELECT updated_at,draft_revision FROM carts").get()).toMatchObject({
      draft_revision: cart.draft_revision,
      updated_at: priorUpdated,
    });
    await observeAbandonedCarts(env);
    const get = async (query: string) => {
      const response = await handleCartRecovery(new Request(base + query), env);
      expect(response?.status).toBe(200);
      const text = await response!.text();
      expect(text).not.toMatch(
        /PRIVATE-ADDRESS|recover@example|Prieten Local|ciphertext|email_hash|signed_token/,
      );
      return JSON.parse(text).data;
    };
    const listing = await get("carts&filter=abandoned");
    expect(listing.count).toBe(1);
    expect(listing.rows[0].visit).toMatchObject(sample);
    expect(listing.rows[0].items[0].quantity).toBe(2);
    const details = await get("detail&id=" + cart.id);
    expect(details.progress.estimate).toBe(22920);
    expect(details.history).toHaveLength(3);
    const read = (revision = cart.draft_revision, origin = "https://shop.test") =>
      handleCartRecovery(
        new Request(base + "contact", {
          method: "POST",
          headers: { origin, "content-type": "application/json" },
          body: JSON.stringify({ id: cart.id, revision }),
        }),
        env,
      );
    expect((await read())?.status).toBe(403);
    const allow = () =>
      vi.mocked(authenticateAdminRequest).mockResolvedValueOnce({
        id: "test-admin",
        permissions: ["customers.read", "integrations.read"],
      } as Awaited<ReturnType<typeof authenticateAdminRequest>>);
    allow();
    expect((await read(cart.draft_revision, "https://other.test"))?.status).toBe(403);
    allow();
    expect(await (await read(0))!.json()).toEqual({ data: null });
    allow();
    const contact = await read();
    expect(contact?.headers.get("cache-control")).toContain("no-store");
    expect(await contact!.json()).toEqual({
      data: { name: "Prieten Local", email: "recover@example.test", phone: null },
    });
    expect(
      sqlite
        .prepare(
          "SELECT count(*) n FROM business_activity WHERE action='cart_recovery.contact.viewed'",
        )
        .get()?.n,
    ).toBe(1);
    await visit(null);
    expect((await get("carts")).rows[0].visit).toBeNull();
    sqlite.exec("UPDATE carts SET expires_at='2000-01-01'");
    allow();
    expect(await (await read())!.json()).toEqual({ data: null });
    expect((await get("carts")).rows[0]).toMatchObject({
      state: "archive",
      hasEmail: 0,
      visit: null,
    });
  });
  function mailFetcher() {
    const bodies: Record<string, unknown>[] = [];
    const fetcher = vi.fn(async (_url: unknown, options?: RequestInit) => {
      bodies.push(JSON.parse(String(options?.body)));
      return Response.json({ id: crypto.randomUUID() });
    });
    vi.stubGlobal("fetch", fetcher);
    return { bodies, fetcher };
  }
  it("requires fresh explicit consent, binds the email and retains recovery progress for the configured period", async () => {
    const { cart, deliveries, cookie } = await setupRecovery();
    expect(cart.recovery_consent_version).toBe("magic-cart-recovery-v1");
    expect(cart.recovery_consent_at).not.toBeNull();
    expect(deliveries).toHaveLength(3);
    expect(Date.parse(String(cart.expires_at)) - Date.now()).toBeGreaterThan(13 * 86400_000);
    expect(sqlite.prepare("SELECT count(*) n FROM newsletter_subscribers").get()?.n).toBe(0);
    const response = await handleCartSession(
      new Request("https://shop.test/api/v1/cart/session", {
        method: "PUT",
        headers: { origin: "https://shop.test", "content-type": "application/json", cookie },
        body: JSON.stringify({
          clientId: crypto.randomUUID(),
          sequence: 1,
          checkout: { customer: { email: "other@example.test" } },
        }),
      }),
      env,
    );
    expect(response?.status).toBe(200);
    expect(
      sqlite.prepare("SELECT recovery_consent_at FROM carts").get()?.recovery_consent_at,
    ).toBeNull();
    expect(
      sqlite.prepare("SELECT count(*) n FROM cart_recovery_deliveries WHERE status='pending'").get()
        ?.n,
    ).toBe(0);
  });
  it("caps recovery retention at thirty days from consent even when checkout is edited", async () => {
    const { cart, cookie } = await setupRecovery({ retentionDays: 30 });
    const consent = new Date(Date.now() - 10 * 86400_000).toISOString();
    sqlite.prepare("UPDATE carts SET recovery_consent_at=? WHERE id=?").run(consent, cart.id);
    const response = await handleCartSession(
      new Request("https://shop.test/api/v1/cart/session", {
        method: "PUT",
        headers: { origin: "https://shop.test", "content-type": "application/json", cookie },
        body: JSON.stringify({
          clientId: crypto.randomUUID(),
          sequence: 1,
          checkout: { customer: { name: "Client QA" } },
        }),
      }),
      env,
    );
    expect(response?.status).toBe(200);
    const row = sqlite.prepare("SELECT expires_at FROM carts WHERE id=?").get(cart.id)!;
    expect(Date.parse(String(row.expires_at))).toBeLessThanOrEqual(
      Date.parse(consent) + 30 * 86400_000,
    );
    expect(Date.parse(String(row.expires_at)) - Date.now()).toBeGreaterThan(19 * 86400_000);
  });
  it("sends a warm first reminder with real images and totals, never catches up all stages in one burst", async () => {
    const { cart, deliveries } = await setupRecovery(),
      { bodies, fetcher } = mailFetcher();
    const { processCartRecovery } = await import("./services/cart-recovery");
    await processCartRecovery(env, String(deliveries[0].id));
    await processCartRecovery(env, String(deliveries[0].id));
    await processCartRecovery(env, String(deliveries[1].id));
    expect(fetcher).toHaveBeenCalledTimes(1);
    const mail = bodies[0];
    expect(mail.subject).toBe("Povestea ta muzicală te așteaptă.");
    expect(String(mail.html)).toContain("<img");
    expect(String(mail.text)).toContain("229,20");
    expect(String(mail.html)).not.toContain("PRIVATE-ADDRESS");
    expect(mail.headers).toHaveProperty("List-Unsubscribe-Post", "List-Unsubscribe=One-Click");
    expect(
      sqlite.prepare("SELECT status FROM cart_recovery_deliveries WHERE id=?").get(deliveries[0].id)
        ?.status,
    ).toBe("sent");
    expect(
      sqlite.prepare("SELECT count(*) n FROM cart_abandonments WHERE cart_id=?").get(cart.id)?.n,
    ).toBe(1);
  });
  it("honours an existing eligible promotion in the reminder and omits an expired code", async () => {
    const { cart } = await setupRecovery();
    const { recoverySelection } = await import("./services/cart-recovery");
    const { decryptSecretValue, encryptSecretValue } = await import("./services/growth-settings");
    const draft = JSON.parse(
      await decryptSecretValue(
        env,
        { ciphertext: String(cart.checkout_ciphertext), iv: String(cart.checkout_iv) },
        "cart-session:" + cart.id,
      ),
    );
    sqlite.exec(
      "INSERT INTO promotions(id,name,promotion_type,value,status) VALUES('qa-existing','QA existing','fixed',1000,'active'); INSERT INTO promotion_codes(id,promotion_id,code) VALUES('qa-existing','qa-existing','EXISTING-10')",
    );
    draft.promotionCode = "EXISTING-10";
    const encrypted = await encryptSecretValue(
      env,
      JSON.stringify(draft),
      "cart-session:" + cart.id,
    );
    const updated = {
      ...cart,
      checkout_ciphertext: encrypted.ciphertext,
      checkout_iv: encrypted.iv,
    };
    const selection = await recoverySelection(env, updated as never);
    expect(selection.total).toBe(21920);
    expect(selection.draft.promotionCode).toBe("EXISTING-10");
    sqlite.exec("UPDATE promotion_codes SET status='disabled' WHERE id='qa-existing'");
    const expired = await recoverySelection(env, updated as never);
    expect(expired.total).toBe(22920);
    expect(expired.draft.promotionCode).toBeUndefined();
  });
  it("suppresses a known bounced delivery and cancels its remaining stages", async () => {
    const { cart, deliveries } = await setupRecovery();
    sqlite
      .prepare(
        "UPDATE cart_recovery_deliveries SET status='sent',sent_at=?,provider_id='known-bounce' WHERE id=?",
      )
      .run(new Date().toISOString(), deliveries[0].id);
    const { handleRecoveryWebhook } = await import("./services/cart-recovery-webhook");
    const body = JSON.stringify({ type: "email.bounced", data: { email_id: "known-bounce" } });
    const timestamp = String(Math.floor(Date.now() / 1000)),
      eventId = "evt_known_bounce";
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode("w".repeat(32)),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const signature = btoa(
      String.fromCharCode(
        ...new Uint8Array(
          await crypto.subtle.sign(
            "HMAC",
            key,
            new TextEncoder().encode(eventId + "." + timestamp + "." + body),
          ),
        ),
      ),
    );
    const response = await handleRecoveryWebhook(
      new Request("https://shop.test/api/v1/webhooks/resend", {
        method: "POST",
        body,
        headers: {
          "svix-id": eventId,
          "svix-timestamp": timestamp,
          "svix-signature": "v1," + signature,
        },
      }),
      env,
    );
    expect(response?.status).toBe(200);
    expect(
      sqlite.prepare("SELECT status FROM cart_recovery_deliveries WHERE id=?").get(deliveries[0].id)
        ?.status,
    ).toBe("bounced");
    expect(
      sqlite
        .prepare(
          "SELECT count(*) n FROM cart_recovery_deliveries WHERE cart_id=? AND status='pending'",
        )
        .get(cart.id)?.n,
    ).toBe(0);
    expect(sqlite.prepare("SELECT reason FROM cart_recovery_suppressions").get()?.reason).toBe(
      "bounced",
    );
    const expiredAt = sqlite
      .prepare("SELECT expires_at FROM carts WHERE id=?")
      .get(cart.id)?.expires_at;
    expect(Date.parse(String(expiredAt)) - Date.now()).toBeLessThanOrEqual(72 * 3600_000);

    expect(
      sqlite.prepare("SELECT recovery_consent_at FROM carts WHERE id=?").get(cart.id)
        ?.recovery_consent_at,
    ).toBeNull();
  });
  it("stops after an order even when placed through another device and never enrols historical email addresses", async () => {
    const { deliveries } = await setupRecovery(),
      { fetcher } = mailFetcher();
    const { processCartRecovery } = await import("./services/cart-recovery");
    await createWebsiteOrder(env.DB, {
      ...input(),
      customer: { ...input().customer, email: "recover@example.test" },
      items: [{ productId: "kitten", quantity: 1 }],
    });
    await processCartRecovery(env, String(deliveries[0].id));
    expect(fetcher).not.toHaveBeenCalled();
    expect(
      sqlite.prepare("SELECT status FROM cart_recovery_deliveries WHERE id=?").get(deliveries[0].id)
        ?.status,
    ).toBe("cancelled");
  });
  it("keeps GET unsubscribe safe for scanners and stops immediately on the signed POST", async () => {
    const { deliveries, cart } = await setupRecovery();
    const { recoveryToken } = await import("./services/cart-recovery");
    const { handleCartRecovery } = await import("./api/cart-recovery");
    const token = await recoveryToken(
        env,
        String(deliveries[0].id),
        "unsubscribe",
        Date.parse(String(cart.expires_at)),
      ),
      url = "https://shop.test/api/v1/cart/recovery/unsubscribe?token=" + token;
    expect((await handleCartRecovery(new Request(url), env))?.status).toBe(200);
    expect(
      sqlite.prepare("SELECT recovery_unsubscribed_at FROM carts").get()?.recovery_unsubscribed_at,
    ).toBeNull();
    expect(
      (
        await handleCartRecovery(
          new Request(url, { method: "POST", body: "List-Unsubscribe=One-Click" }),
          env,
        )
      )?.status,
    ).toBe(200);
    expect(
      sqlite.prepare("SELECT recovery_unsubscribed_at FROM carts").get()?.recovery_unsubscribed_at,
    ).not.toBeNull();
    expect(
      sqlite.prepare("SELECT count(*) n FROM cart_recovery_deliveries WHERE status='pending'").get()
        ?.n,
    ).toBe(0);
  });
  it("restores merchandise without exposing private checkout data, rejects forged and expired capabilities", async () => {
    const { deliveries, cart } = await setupRecovery();
    const { processCartRecovery, recoveryToken } = await import("./services/cart-recovery");
    mailFetcher();
    await processCartRecovery(env, String(deliveries[0].id));
    const { handleCartRecovery } = await import("./api/cart-recovery"),
      token = await recoveryToken(
        env,
        String(deliveries[0].id),
        "resume",
        Date.parse(String(cart.expires_at)),
      );
    const req = (value: string) =>
      new Request("https://shop.test/api/v1/cart/recovery/resume", {
        method: "POST",
        headers: { origin: "https://shop.test", "content-type": "application/json" },
        body: JSON.stringify({ token: value }),
      });
    const response = await handleCartRecovery(req(token), env);
    expect(response?.status).toBe(200);
    const payload = await response!.text();
    expect(payload).not.toContain("recover@example.test");
    expect(payload).not.toContain("PRIVATE-ADDRESS");
    expect(JSON.parse(payload).data.cart[0].quantity).toBe(2);
    expect((await handleCartRecovery(req(token.slice(0, -1) + "z"), env))?.status).toBe(410);
    const expired = await recoveryToken(env, String(deliveries[0].id), "resume", Date.now() - 1);
    expect((await handleCartRecovery(req(expired), env))?.status).toBe(410);
  });
  it("issues a private benefit only with known margins and revalidates the recipient, selection and costs at checkout", async () => {
    const { recoverySettingsSchema } = await import("@/lib/cart-recovery-contracts");
    const defaults = recoverySettingsSchema.parse({});
    const stages = defaults.stages.map((s) => ({ ...s, enabled: true }));
    const { cart, deliveries } = await setupRecovery({
      stages,
      incentiveBani: 1000,
      incentiveCostsVerified: true,
    });
    const { processCartRecovery } = await import("./services/cart-recovery");
    mailFetcher();
    sqlite
      .prepare("UPDATE cart_recovery_deliveries SET status='skipped' WHERE cart_id=? AND stage<3")
      .run(cart.id);
    await processCartRecovery(env, String(deliveries[2].id));
    const code = sqlite
      .prepare(
        "SELECT pc.code FROM cart_recovery_deliveries d JOIN promotion_codes pc ON pc.id=d.promotion_code_id WHERE d.id=?",
      )
      .get(deliveries[2].id)?.code;
    expect(code).toBeTruthy();
    const items = [{ productId: "kitten", quantity: 2, fragranceUnits: [1] }];
    const { handlePromotionCodes } = await import("./api/promotions");
    expect(
      (
        await handlePromotionCodes(
          request("/api/v1/promotions/validate", {
            code: String(code),
            email: "recover@example.test",
            items,
          }),
          env,
        )
      )?.status,
    ).toBe(200);
    await expect(
      evaluateCheckoutCode(env.DB, String(code), 21420, {
        email: "recover@example.test",
        cartItems: [{ productId: "kitten", quantity: 2 }],
      }),
    ).rejects.toThrow("rezervat");
    expect(
      (
        await evaluateCheckoutCode(env.DB, String(code), 21420, {
          email: "recover@example.test",
          cartItems: items,
        })
      )?.discountBani,
    ).toBe(1000);
    await expect(
      evaluateCheckoutCode(env.DB, String(code), 21420, {
        email: "other@example.test",
        cartItems: items,
      }),
    ).rejects.toThrow("rezervat");
    await expect(
      evaluateCheckoutCode(env.DB, String(code), 11900, {
        email: "recover@example.test",
        cartItems: [{ productId: "kitten", quantity: 1 }],
      }),
    ).rejects.toThrow("rezervat");
    sqlite.exec("UPDATE product_variants SET cost_bani=11800");
    await expect(
      evaluateCheckoutCode(env.DB, String(code), 21420, {
        email: "recover@example.test",
        cartItems: items,
      }),
    ).rejects.toThrow("nu mai poate");
  });
});

it("Recovery dashboard contains only real observations, counts unavailable selections and protects admin writes", async () => {
  env.INTEGRATION_ENCRYPTION_KEY = btoa("1".repeat(32));
  const { observeAbandonedCarts } = await import("./services/cart-recovery"),
    { handleCartRecovery } = await import("./api/cart-recovery");
  const r = await handleCartSession(
    new Request("https://shop.test/api/v1/cart/session", {
      method: "PUT",
      headers: { origin: "https://shop.test", "content-type": "application/json" },
      body: JSON.stringify({
        clientId: crypto.randomUUID(),
        sequence: 1,
        cart: [{ productId: "kitten", quantity: 1 }],
        checkout: { customer: { email: "not-enrolled@example.test" } },
      }),
    }),
    env,
  );
  expect(r?.status).toBe(200);
  sqlite
    .prepare("UPDATE carts SET updated_at=?")
    .run(new Date(Date.now() - 2 * 3600_000).toISOString());
  sqlite.exec("UPDATE products SET status='archived' WHERE slug='kitten'");
  await observeAbandonedCarts(env);
  const response = await handleCartRecovery(
    new Request("https://shop.test/api/v1/admin/cart-recovery?days=30"),
    env,
  );
  expect(response?.status).toBe(200);
  const payload = (await response!.json()) as {
    data: {
      totals: { carts: number; unvalued: number; abandonedValue: number };
      mail: { sent: number; recovered: number };
    };
  };
  expect(payload.data.totals.carts).toBe(1);
  expect(payload.data.totals.unvalued).toBe(1);
  expect(payload.data.totals.abandonedValue).toBe(0);
  expect(payload.data.mail.sent ?? 0).toBe(0);
  expect(payload.data.mail.recovered).toBe(0);
  expect(sqlite.prepare("SELECT count(*) n FROM cart_recovery_deliveries").get()?.n).toBe(0);
  const bad = await handleCartRecovery(
    new Request("https://shop.test/api/v1/admin/cart-recovery", {
      method: "PUT",
      headers: { origin: "https://evil.test", "content-type": "application/json" },
      body: "{}",
    }),
    env,
  );
  expect(bad?.status).toBe(403);

  const { recoverySettingsSchema } = await import("@/lib/cart-recovery-contracts");
  const settings = recoverySettingsSchema.parse({ retentionDays: 12 });
  const putSettings = (expectedVersion: number) =>
    handleCartRecovery(
      new Request("https://shop.test/api/v1/admin/cart-recovery", {
        method: "PUT",
        headers: { origin: "https://shop.test", "content-type": "application/json" },
        body: JSON.stringify({ settings, expectedVersion }),
      }),
      env,
    );
  expect((await putSettings(0))?.status).toBe(200);
  expect((await putSettings(0))?.status).toBe(409);
  expect(
    sqlite
      .prepare(
        "SELECT json_extract(value_json,'$.retentionDays') AS retention, version FROM operational_settings WHERE key='commerce.cart-recovery'",
      )
      .get(),
  ).toMatchObject({ retention: 12, version: 1 });
  const audit = sqlite
    .prepare(
      "SELECT actor_id,created_at FROM business_activity WHERE action='cart_recovery.settings.saved'",
    )
    .all();
  expect(audit).toHaveLength(1);
  expect(audit[0]).toMatchObject({
    actor_id: "test-admin",
    created_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
  });
});
it("Recovery webhook requires a valid Svix signature and maintains terminal bounce suppression", async () => {
  const { verifyRecoveryWebhook, handleRecoveryWebhook } =
    await import("./services/cart-recovery-webhook");
  env.RESEND_WEBHOOK_SECRET = "whsec_" + btoa("w".repeat(32));
  sqlite.exec(`INSERT INTO provider_operations
    (id,provider,operation_type,entity_type,idempotency_key,environment,status,external_id)
    VALUES('mail-history','resend','email.send','order','order-confirmation/mail-history','sandbox','succeeded','provider-recovery-test');`);
  const body = JSON.stringify({
      type: "email.bounced",
      data: { email_id: "provider-recovery-test" },
    }),
    timestamp = String(Math.floor(Date.now() / 1000)),
    id = "evt_recovery_test";
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode("w".repeat(32)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = btoa(
    String.fromCharCode(
      ...new Uint8Array(
        await crypto.subtle.sign(
          "HMAC",
          key,
          new TextEncoder().encode(id + "." + timestamp + "." + body),
        ),
      ),
    ),
  );
  const headers = new Headers({
    "svix-id": id,
    "svix-timestamp": timestamp,
    "svix-signature": "v1," + signature,
  });
  expect(await verifyRecoveryWebhook(body, headers, env.RESEND_WEBHOOK_SECRET)).toBe(true);
  expect(await verifyRecoveryWebhook(body + " ", headers, env.RESEND_WEBHOOK_SECRET)).toBe(false);
  expect(
    await verifyRecoveryWebhook(body, headers, env.RESEND_WEBHOOK_SECRET, Date.now() + 301000),
  ).toBe(false);
  const response = await handleRecoveryWebhook(
    new Request("https://shop.test/api/v1/webhooks/resend", { method: "POST", headers, body }),
    env,
  );
  expect(response?.status).toBe(200);
  expect(
    sqlite
      .prepare(
        "SELECT status,email_delivery_status FROM provider_operations WHERE id='mail-history'",
      )
      .get(),
  ).toEqual({
    status: "succeeded",
    email_delivery_status: "bounced",
  });
  const bad = await handleRecoveryWebhook(
    new Request("https://shop.test/api/v1/webhooks/resend", { method: "POST", body }),
    env,
  );
  expect(bad?.status).toBe(401);
});

describe("Magic Gift Mode and anonymous Magic Vote", () => {
  async function giftInput() {
    const { emptyGift } = await import("@/lib/gift-mode");
    const gift = {
      ...emptyGift(),
      enabled: true,
      directDelivery: true,
      dedication: "Pentru tine, cu drag. <script>niciodată executat</script>",
      recipient: {
        name: "Destinatar Local",
        phone: "0722334455",
        address: "Strada Destinatar 20",
        city: "Iași",
        county: "Iași",
        postalCode: "700001",
        sector: 0,
      },
    };
    env.INTEGRATION_ENCRYPTION_KEY = btoa("g".repeat(32));
    return websiteOrderInputSchema.parse({ ...input(), gift });
  }
  it("creates a card-only gift from abroad with real service lines, separate billing and recipient, and idempotent Stripe return", async () => {
    const fixture = await giftInput();
    const data = websiteOrderInputSchema.parse({
      ...fixture,
      purchaseSource: "gift_direct",
      billingCountry: "FR",
      customer: {
        ...fixture.customer,
        phone: "+33612345678",
        address: "12 Rue de Test",
        city: "Paris",
        county: "Île-de-France",
        postalCode: "75001",
      },
      gift: {
        ...fixture.gift,
        language: "en",
        cards: [
          { templateId: "dor", message: "Miss you", language: "en" },
          { templateId: "love", message: "With love" },
        ],
      },
      items: [
        { productId: "sunshine", quantity: 1, fragranceUnits: [0] },
        { productId: "kitten", quantity: 1 },
      ],
    });
    const created = await createWebsiteOrder(env.DB, data, undefined, { giftEnv: env });
    const replay = await createWebsiteOrder(env.DB, data, undefined, { giftEnv: env });
    expect(replay.orderId).toBe(created.orderId);
    expect(replay.replayed).toBe(true);
    const address = sqlite
      .prepare(
        "SELECT country_code,city FROM order_addresses WHERE order_id=? AND address_type='billing'",
      )
      .get(created.orderId);
    expect(address).toMatchObject({ country_code: "FR", city: "Paris" });
    expect(
      sqlite
        .prepare(
          "SELECT country_code,city FROM order_addresses WHERE order_id=? AND address_type='shipping'",
        )
        .get(created.orderId),
    ).toMatchObject({ country_code: "RO", city: "Iași" });
    expect(
      sqlite
        .prepare(
          "SELECT quantity,unit_price_bani,line_total_bani FROM order_items WHERE order_id=? AND sku='CM-GIFT-CARD'",
        )
        .get(created.orderId),
    ).toMatchObject({ quantity: 2, unit_price_bani: 2500, line_total_bani: 5000 });
    expect(
      sqlite
        .prepare("SELECT SUM(line_total_bani) sum FROM order_items WHERE order_id=?")
        .get(created.orderId)?.sum,
    ).toBe(Math.round((created.total - created.shipping) * 100));
    const { orderGift } = await import("./services/gift-mode");
    expect((await orderGift(env, created.orderId))?.cards).toEqual(data.gift?.cards);
    const fetcher = stripeFetch();
    const payment = await handlePayments(request("/api/v1/payments/checkout", created), env);
    expect(payment?.status).toBe(200);
    const params = (fetcher.mock.calls[0][1] as RequestInit).body as URLSearchParams;
    expect(params.get("success_url")).toContain("/en/send-a-gift-to-romania?payment=return");
    expect(params.get("locale")).toBe("en");
    expect(params.get("payment_method_types[0]")).toBe("card");
    expect(params.get("adaptive_pricing[enabled]")).toBe("false");
    expect(params.get("line_items[0][price_data][unit_amount]")).toBe(
      String(Math.round(created.total * 100)),
    );
    expect(sqlite.prepare("SELECT COUNT(*) n FROM orders").get()?.n).toBe(1);
    expect(
      websiteOrderInputSchema.safeParse({ ...data, paymentMethod: "cash_on_delivery" }).success,
    ).toBe(false);
    expect(websiteOrderInputSchema.safeParse({ ...data, paymentProvider: "netopia" }).success).toBe(
      false,
    );
    expect(
      websiteOrderInputSchema.safeParse({
        ...data,
        items: [{ productId: "halloween", quantity: 1 }],
      }).success,
    ).toBe(false);
    expect(
      websiteOrderInputSchema.safeParse({
        ...data,
        gift: { ...data.gift, cards: [{ templateId: "unknown", message: "" }] },
      }).success,
    ).toBe(false);
    await expect(
      createWebsiteOrder(
        env.DB,
        { ...data, idempotencyKey: crypto.randomUUID(), expectedTotalBani: 1 },
        undefined,
        { giftEnv: env },
      ),
    ).rejects.toThrow("Prețul");
    const send = vi.fn(async (_m: EmailMessageBuilder) => ({ messageId: crypto.randomUUID() }));
    env.EMAIL = { send } as unknown as SendEmail;
    sqlite
      .prepare("UPDATE orders SET payment_status='paid',paid_bani=total_bani WHERE id=?")
      .run(created.orderId);
    await deliverOrderEmail(env, created.orderId, "customer.confirmation");
    expect(send.mock.calls[0][0].html).toContain('lang="en"');
    expect(send.mock.calls[0][0].text).toContain("Only the buyer receives the invoice");
    expect(send.mock.calls[0][0].text).not.toContain("Miss you");
  });
  async function giftOrder() {
    return createWebsiteOrder(env.DB, await giftInput(), undefined, { giftEnv: env });
  }
  async function voteSession(ip = "192.0.2.1") {
    env.INTEGRATION_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
    const { handleMagicVote } = await import("./api/magic-vote");
    const r = await handleMagicVote(
      new Request("https://shop.test/api/v1/magic-vote/session", {
        method: "POST",
        headers: { origin: "https://shop.test", "cf-connecting-ip": ip },
      }),
      env,
    );
    expect(r!.status).toBe(200);
    return r!.headers.get("set-cookie")!.split(";")[0];
  }
  async function cast(
    cookie: string,
    ip = "192.0.2.1",
    body: unknown = { candidateId: "magic-vote-1", website: "" },
  ) {
    const { handleMagicVote } = await import("./api/magic-vote");
    return (await handleMagicVote(
      new Request("https://shop.test/api/v1/magic-vote", {
        method: "POST",
        headers: {
          origin: "https://shop.test",
          cookie,
          "cf-connecting-ip": ip,
          "content-type": "application/json",
        },
        body: JSON.stringify(body),
      }),
      env,
    ))!;
  }
  it("sends the gift confirmation only to the buyer after payment, with a private invoice notice", async () => {
    const send = vi.fn(async (_m: EmailMessageBuilder) => ({ messageId: crypto.randomUUID() }));
    env.EMAIL = { send } as unknown as SendEmail;
    const created = await giftOrder();
    await sendOrderConfirmation(env, created.orderId);
    expect(send).not.toHaveBeenCalled();
    sqlite
      .prepare("UPDATE orders SET payment_status='paid',paid_bani=total_bani WHERE id=?")
      .run(created.orderId);
    await deliverOrderEmail(env, created.orderId, "customer.confirmation");
    expect(send).toHaveBeenCalledTimes(1);
    const m = send.mock.calls[0][0];
    expect(m.to).toBe("test@example.test");
    expect(m.text).toContain("destinatarul a primit cadoul");
    expect(m.html).toContain("Factura este destinată doar cumpărătorului");
  });

  it("keeps buyer billing and recipient shipping separate, with no gift surcharge and one immutable gift per order", async () => {
    const data = await giftInput();
    const baseline = await createWebsiteOrder(env.DB, input());
    const created = await createWebsiteOrder(env.DB, data, undefined, { giftEnv: env });
    expect(created.total).toBe(baseline.total);
    const addresses = sqlite
      .prepare(
        "SELECT address_type,full_name,phone_e164,line1 FROM order_addresses WHERE order_id=? ORDER BY address_type",
      )
      .all(created.orderId);
    expect(addresses).toEqual([
      expect.objectContaining({
        address_type: "billing",
        full_name: "Test Local",
        phone_e164: "+40712345678",
        line1: "Strada Test 10",
      }),
      expect.objectContaining({
        address_type: "shipping",
        full_name: "Destinatar Local",
        phone_e164: "+40722334455",
        line1: "Strada Destinatar 20",
      }),
    ]);
    expect(
      sqlite
        .prepare("SELECT customer_email,customer_name FROM orders WHERE id=?")
        .get(created.orderId),
    ).toEqual({ customer_email: "test@example.test", customer_name: "Test Local" });
    const replay = await createWebsiteOrder(env.DB, data, undefined, { giftEnv: env });
    expect(replay.replayed).toBe(true);
    expect(
      sqlite.prepare("SELECT COUNT(*) n FROM order_gifts WHERE order_id=?").get(created.orderId)?.n,
    ).toBe(1);
    const changed = { ...data, gift: { ...data.gift!, dedication: "Alt mesaj" } };
    await expect(
      createWebsiteOrder(env.DB, changed, undefined, { giftEnv: env }),
    ).rejects.toThrow();
    expect(
      String(
        sqlite.prepare("SELECT ciphertext FROM order_gifts WHERE order_id=?").get(created.orderId)
          ?.ciphertext,
      ),
    ).not.toContain("Pentru tine");
  });
  it("rejects incomplete recipients and conflicting Bucharest districts, while allowing explicit recipient-paid COD", async () => {
    const data = await giftInput();
    expect(
      websiteOrderInputSchema.safeParse({
        ...data,
        gift: { ...data.gift, recipient: { ...data.gift!.recipient, name: "", phone: "abc" } },
      }).success,
    ).toBe(false);
    expect(
      websiteOrderInputSchema.safeParse({
        ...data,
        gift: {
          ...data.gift,
          recipient: {
            ...data.gift!.recipient,
            city: "București",
            county: "București",
            sector: 2,
            postalCode: "010001",
          },
        },
      }).success,
    ).toBe(false);
    expect(
      websiteOrderInputSchema.safeParse({ ...data, paymentMethod: "cash_on_delivery" }).success,
    ).toBe(true);
    expect(
      websiteOrderInputSchema.safeParse({
        ...data,
        shippingOption: "easybox",
        easyboxLockerId: 1,
        gift: {
          ...data.gift!,
          recipient: { ...data.gift!.recipient, address: "", city: "", county: "", postalCode: "" },
        },
      }).success,
    ).toBe(true);
  });
  it("fails closed without encryption before persisting a gift or any order", async () => {
    const data = await giftInput();
    delete env.INTEGRATION_ENCRYPTION_KEY;
    await expect(createWebsiteOrder(env.DB, data, undefined, { giftEnv: env })).rejects.toThrow(
      "Modul cadou",
    );
    expect(sqlite.prepare("SELECT COUNT(*) n FROM orders").get()?.n).toBe(0);
  });
  it("binds shipping quotes to the actual recipient rather than only the billing address", async () => {
    const data = await giftInput();
    const first = await shippingFingerprint(data, 10000);
    expect(
      await shippingFingerprint(
        {
          ...data,
          gift: {
            ...data.gift!,
            recipient: { ...data.gift!.recipient, address: "Strada Nouă 99" },
          },
        },
        10000,
      ),
    ).not.toBe(first);
    expect(
      await shippingFingerprint(
        { ...data, customer: { ...data.customer, address: "Strada Facturare 30" } },
        10000,
      ),
    ).toBe(first);
  });
  it("reveals only the dedication after payment and denies guessed, cancelled and expired links", async () => {
    const created = await giftOrder();
    const { orderGift } = await import("./services/gift-mode"),
      { handleGiftMode } = await import("./api/gift-mode");
    const gift = await orderGift(env, created.orderId);
    expect(gift?.token).toMatch(/^[a-f0-9]{64}$/);
    const get = () =>
      handleGiftMode(new Request("https://shop.test/api/v1/gift/" + gift!.token), env);
    expect((await get())!.status).toBe(404);
    sqlite
      .prepare("UPDATE orders SET payment_status='paid',paid_bani=total_bani WHERE id=?")
      .run(created.orderId);
    const response = (await get())!;
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("x-robots-tag")).toContain("noindex");
    const text = await response.text();
    expect(text).toContain("Pentru tine");
    expect(text).not.toContain("test@example.test");
    expect(text).not.toContain("Destinatar Local");
    expect(text).not.toContain("total_bani");
    expect(text).not.toContain(created.orderNumber);
    expect(
      (await handleGiftMode(new Request("https://shop.test/api/v1/gift/" + "0".repeat(64)), env))!
        .status,
    ).toBe(404);
    sqlite.prepare("UPDATE orders SET order_status='cancelled' WHERE id=?").run(created.orderId);
    expect((await get())!.status).toBe(404);
    sqlite
      .prepare("UPDATE order_gifts SET expires_at='2000-01-01' WHERE order_id=?")
      .run(created.orderId);
    expect((await get())!.status).toBe(404);
    await expireCartSessions(env);
    expect(sqlite.prepare("SELECT COUNT(*) n FROM order_gifts").get()?.n).toBe(0);
  });
  it("preserves recipient and dedication in the encrypted private checkout draft", async () => {
    const data = await giftInput();
    const r = (await handleCartSession(
      request(
        "/api/v1/cart/session",
        { clientId: crypto.randomUUID(), sequence: 1, checkout: { gift: data.gift } },
        "PUT",
      ),
      env,
    ))!;
    expect(r.status).toBe(200);
    const cookie = r.headers.get("set-cookie")!.split(";")[0];
    const restored = (await handleCartSession(
      new Request("https://shop.test/api/v1/cart/session", { headers: { cookie } }),
      env,
    ))!;
    expect(
      ((await restored.json()) as { data: { checkout: { gift: unknown } } }).data.checkout.gift,
    ).toEqual(data.gift);
    expect(
      JSON.stringify(sqlite.prepare("SELECT checkout_ciphertext FROM carts").get()),
    ).not.toContain("Destinatar Local");
  });
  it("enrolls a confirmed vote privately and sends one approved simulated availability alert", async () => {
    const cookie = await voteSession();
    const { handleMagicVote } = await import("./api/magic-vote");
    const {
      activateVoteNotification,
      deliverVoteNotifications,
      notificationToken,
      unsubscribeVoteNotification,
    } = await import("./services/vote-notifications");
    const notify = async (email: string, candidateId = "magic-vote-1") =>
      (await handleMagicVote(
        new Request("https://shop.test/api/v1/magic-vote/notification", {
          method: "POST",
          headers: {
            origin: "https://shop.test",
            cookie,
            "cf-connecting-ip": "192.0.2.1",
            "content-type": "application/json",
          },
          body: JSON.stringify({ candidateId, email, locale: "ro", website: "" }),
        }),
        env,
      ))!;
    expect((await notify("qa@example.test")).status).toBe(409);
    expect((await cast(cookie)).status).toBe(200);
    expect((await notify("invalid")).status).toBe(400);
    expect((await notify("QA@example.test")).status).toBe(200);
    expect((await notify("qa@example.test")).status).toBe(200);
    expect((await notify("qa@example.test", "magic-vote-2")).status).toBe(409);
    expect(sqlite.prepare("SELECT count(*) n FROM magic_vote_ballots").get()?.n).toBe(1);
    const subscriptions = sqlite
      .prepare("SELECT * FROM magic_vote_notification_subscriptions")
      .all();
    expect(subscriptions).toHaveLength(1);
    expect(JSON.stringify(subscriptions)).not.toContain("qa@example.test");
    const fake = vi.fn(async () => undefined);
    expect((await deliverVoteNotifications(env, "magic-vote-1", fake)).disabled).toBe(true);
    expect(fake).not.toHaveBeenCalled();
    sqlite.exec(
      "UPDATE products SET storefront_state='available' WHERE id='product_kitten'; UPDATE product_variants SET inventory_policy='continue' WHERE product_id='product_kitten'; UPDATE channel_listings SET status='active' WHERE product_id='product_kitten' AND channel_id='channel_website';",
    );
    expect(
      await activateVoteNotification(env, "magic-vote-1", "product_kitten", {
        id: "test-admin",
        email: "test@example.test",
      }),
    ).toBe(true);
    expect(
      await activateVoteNotification(env, "magic-vote-1", "product_kitten", {
        id: "test-admin",
        email: "test@example.test",
      }),
    ).toBe(false);
    expect((await deliverVoteNotifications(env, "magic-vote-1")).disabled).toBe(true);
    await Promise.all([
      deliverVoteNotifications(env, "magic-vote-1", fake),
      deliverVoteNotifications(env, "magic-vote-1", fake),
    ]);
    expect(fake).toHaveBeenCalledTimes(1);
    expect(fake).toHaveBeenCalledWith(
      env,
      expect.objectContaining({
        to: "qa@example.test",
        idempotencyKey: expect.stringMatching(/^vote-notification\//),
      }),
    );
    expect((await deliverVoteNotifications(env, "magic-vote-1", fake)).sent).toBe(0);
    const token = await notificationToken(env, String(subscriptions[0].id));
    expect(await unsubscribeVoteNotification(env, token, true)).toBe(true);
    expect(
      sqlite
        .prepare("SELECT state,email_ciphertext FROM magic_vote_notification_subscriptions")
        .get(),
    ).toMatchObject({ state: "unsubscribed", email_ciphertext: "" });
  });
  it("activates three distinct editorial proposals with existing local media", async () => {
    const rows = sqlite
      .prepare(
        "SELECT id,title_ro,title_en,image_url,status,archived_votes FROM magic_vote_candidates ORDER BY position",
      )
      .all();
    expect(rows.map((row) => row.title_ro)).toEqual([
      "Cutiuța Regelui Leu",
      "Jack și Pirații din Caraibe",
      "Cutiuța La Mulți Ani",
    ]);
    expect(rows.map((row) => row.title_en)).toEqual([
      "The Lion King Music Box",
      "Jack and the Pirates of the Caribbean",
      "Happy Birthday Music Box",
    ]);
    expect(rows.every((row) => row.status === "active" && row.archived_votes === 0)).toBe(true);
    expect(new Set(rows.map((row) => row.image_url)).size).toBe(3);
    for (const row of rows)
      expect(readFileSync(`public${row.image_url}`).length).toBeGreaterThan(1000);
  });
  it("renames the original proposal without changing its ballots, notification or image", () => {
    sqlite.exec(`UPDATE magic_vote_candidates SET title_ro='Zodia Leu',title_en='Leo Zodiac',archived_votes=2 WHERE id='magic-vote-1';
      INSERT INTO magic_vote_ballots(candidate_id,voter_hash,network_hash) VALUES('magic-vote-1','fixture-voter','fixture-network');
      INSERT INTO magic_vote_notification_subscriptions(id,candidate_id,email_hash,email_ciphertext,locale,voter_hash) VALUES('fixture-notification','magic-vote-1','fixture-email','cipher-fixture','ro','fixture-voter');`);
    const ballots = sqlite.prepare("SELECT * FROM magic_vote_ballots").all();
    const subscriptions = sqlite
      .prepare("SELECT * FROM magic_vote_notification_subscriptions")
      .all();
    const migration = readFileSync(
      "cloudflare/d1/migrations/0156_magic_vote_candidate_titles.sql",
      "utf8",
    );
    sqlite.exec(migration);
    expect(
      sqlite
        .prepare(
          "SELECT id,title_ro,title_en,image_url,status,archived_votes FROM magic_vote_candidates WHERE id='magic-vote-1'",
        )
        .get(),
    ).toMatchObject({
      id: "magic-vote-1",
      title_ro: "Cutiuța Regelui Leu",
      title_en: "The Lion King Music Box",
      image_url: "/produse/vot/zodia-leu.webp",
      status: "active",
      archived_votes: 2,
    });
    expect(sqlite.prepare("SELECT * FROM magic_vote_ballots").all()).toEqual(ballots);
    expect(sqlite.prepare("SELECT * FROM magic_vote_notification_subscriptions").all()).toEqual(
      subscriptions,
    );
  });
  it("requires a signed cookie, same origin and a concrete active proposal", async () => {
    sqlite.exec("UPDATE magic_vote_candidates SET status='draft' WHERE id='magic-vote-1'");
    const cookie = await voteSession();
    expect((await cast(cookie)).status).toBe(409);
    sqlite.exec(
      "UPDATE magic_vote_candidates SET status='active',image_url='/products/halloween.webp' WHERE id='magic-vote-1'",
    );
    expect((await cast("")).status).toBe(403);
    const { handleMagicVote } = await import("./api/magic-vote");
    const cross = await handleMagicVote(
      new Request("https://shop.test/api/v1/magic-vote", {
        method: "POST",
        headers: { origin: "https://evil.test", cookie },
        body: JSON.stringify({ candidateId: "magic-vote-1", website: "" }),
      }),
      env,
    );
    expect(cross!.status).toBe(403);
    expect(
      (await cast(cookie, "192.0.2.1", { candidateId: "magic-vote-1", website: "spam" })).status,
    ).toBe(400);
    expect((await cast(cookie.replace(/.$/, "x"))).status).toBe(403);
  });
  it("deduplicates replayed and concurrent votes, including a new browser on the same connection", async () => {
    sqlite.exec("UPDATE magic_vote_candidates SET status='active' WHERE id='magic-vote-1'");
    const cookie = await voteSession();
    const responses = await Promise.all([cast(cookie), cast(cookie), cast(cookie)]);
    expect(responses.every((r) => r.status === 200)).toBe(true);
    const second = await voteSession();
    expect((await cast(second)).status).toBe(200);
    expect(sqlite.prepare("SELECT COUNT(*) n FROM magic_vote_ballots").get()?.n).toBe(1);
    const other = await voteSession("192.0.2.2");
    expect((await cast(other, "192.0.2.2")).status).toBe(200);
    expect(sqlite.prepare("SELECT COUNT(*) n FROM magic_vote_ballots").get()?.n).toBe(2);
    expect(JSON.stringify(sqlite.prepare("SELECT * FROM magic_vote_ballots").all())).not.toContain(
      "192.0.2.",
    );
  });
  it("accepts one choice across proposals, restores it on reload and withdraws only the signed visitor's ballot", async () => {
    const { handleMagicVote } = await import("./api/magic-vote");
    const cookie = await voteSession();
    const otherCookie = await voteSession("192.0.2.2");
    const sharedCookie = await voteSession();
    const second = { candidateId: "magic-vote-2", website: "" };
    await cast(cookie);
    await cast(otherCookie, "192.0.2.2", second);
    const replay = await cast(cookie, "192.0.2.1", second);
    expect(await replay.json()).toMatchObject({
      data: { choices: ["magic-vote-1"], alreadyVoted: true },
    });
    const shared = await cast(sharedCookie, "192.0.2.1", second);
    expect(await shared.json()).toMatchObject({ data: { choices: [], alreadyVoted: true } });
    const read = await handleMagicVote(
      new Request("https://shop.test/api/v1/magic-vote/session", { headers: { cookie } }),
      env,
    );
    expect(await read!.json()).toEqual({ data: { voted: ["magic-vote-1"] } });
    const withdraw = (signedCookie: string, origin = "https://shop.test") =>
      handleMagicVote(
        new Request("https://shop.test/api/v1/magic-vote", {
          method: "DELETE",
          headers: { cookie: signedCookie, origin, "cf-connecting-ip": "192.0.2.1" },
        }),
        env,
      );
    expect((await withdraw(cookie, "https://evil.test"))!.status).toBe(403);
    expect((await withdraw(""))!.status).toBe(403);
    expect((await withdraw(sharedCookie))!.status).toBe(200);
    expect(sqlite.prepare("SELECT COUNT(*) n FROM magic_vote_ballots").get()?.n).toBe(2);
    expect((await withdraw(cookie))!.status).toBe(200);
    expect(sqlite.prepare("SELECT COUNT(*) n FROM magic_vote_ballots").get()?.n).toBe(1);
    const newChoice = await cast(cookie, "192.0.2.1", second);
    expect(await newChoice.json()).toMatchObject({
      data: { choices: ["magic-vote-2"], alreadyVoted: false },
    });
    const rows = await handleMagicVote(
      new Request("https://shop.test/api/v1/admin/magic-vote"),
      env,
    );
    const stats = (await rows!.json()) as {
      data: Array<{
        id: string;
        votes: number;
        votes_7d: number;
        votes_30d: number;
        last_vote_at: string | null;
      }>;
    };
    expect(stats.data.find((c) => c.id === "magic-vote-1")).toMatchObject({
      votes: 0,
      votes_7d: 0,
      votes_30d: 0,
      last_vote_at: null,
    });
    expect(stats.data.find((c) => c.id === "magic-vote-2")).toMatchObject({
      votes: 2,
      votes_7d: 2,
      votes_30d: 2,
    });
  });
  it("rate limits repeated attempts atomically", async () => {
    sqlite.exec("UPDATE magic_vote_candidates SET status='active' WHERE id='magic-vote-1'");
    const cookie = await voteSession();
    for (let i = 0; i < 12; i++) expect((await cast(cookie)).status).toBe(200);
    expect((await cast(cookie)).status).toBe(429);
    expect(sqlite.prepare("SELECT COUNT(*) n FROM magic_vote_ballots").get()?.n).toBe(1);
  });
  it("blocks activating generic images, protects admin access and freezes voted model identities", async () => {
    const { handleMagicVote } = await import("./api/magic-vote");
    const version = Number(
      sqlite.prepare("SELECT version FROM magic_vote_candidates WHERE id='magic-vote-1'").get()
        ?.version,
    );
    const candidate = {
      id: "magic-vote-1",
      title_ro: "Model nou",
      title_en: "New model",
      description_ro: "Descriere",
      description_en: "Description",
      image_url: "/brand/music-box-universal-320.webp",
      status: "active",
      position: 1,
      version,
    };
    expect(
      (await handleMagicVote(request("/api/v1/admin/magic-vote", candidate, "PATCH"), env))!.status,
    ).toBe(400);
    candidate.image_url = "/products/halloween.webp";
    expect(
      (await handleMagicVote(request("/api/v1/admin/magic-vote", candidate, "PATCH"), env))!.status,
    ).toBe(200);
    expect(
      (await handleMagicVote(request("/api/v1/admin/magic-vote", candidate, "PATCH"), env))!.status,
    ).toBe(409);
    const cookie = await voteSession();
    await cast(cookie);
    expect(
      (await handleMagicVote(
        request(
          "/api/v1/admin/magic-vote",
          { ...candidate, version: version + 1, title_ro: "Alt model" },
          "PATCH",
        ),
        env,
      ))!.status,
    ).toBe(409);
    const auth = await import("@/lib/admin-auth");
    vi.mocked(auth.authenticateAdminRequest).mockRejectedValueOnce(
      Object.assign(Error(), { statusCode: 401 }),
    );
    expect(
      (await handleMagicVote(new Request("https://shop.test/api/v1/admin/magic-vote"), env))!
        .status,
    ).toBe(401);
  });
  it("removes old voter/network hashes but retains truthful aggregate counts", async () => {
    sqlite.exec("UPDATE magic_vote_candidates SET status='active' WHERE id='magic-vote-1'");
    const cookie = await voteSession();
    await cast(cookie);
    sqlite.exec("UPDATE magic_vote_ballots SET created_at='2000-01-01'");
    await expireCartSessions(env);
    await expireCartSessions(env);
    expect(sqlite.prepare("SELECT COUNT(*) n FROM magic_vote_ballots").get()?.n).toBe(0);
    expect(
      sqlite
        .prepare("SELECT archived_votes FROM magic_vote_candidates WHERE id='magic-vote-1'")
        .get()?.archived_votes,
    ).toBe(1);
  });
  it("delivers an issued gift invoice only to its snapshotted buyer, with one atomic claim", async () => {
    const created = await giftOrder();
    const pdf = await import("./services/fiscal-pdf"),
      emails = await import("./integrations/resend");
    vi.spyOn(pdf, "invoiceForOrder").mockResolvedValue({
      id: "gift-invoice",
      order_id: created.orderId,
      invoice_number: "QA-1",
      total_bani: created.total * 100,
      currency: "RON",
      issued_at: new Date().toISOString(),
      channel_id: "channel_website",
      order_status: "pending",
      external_order_id: null,
    });
    vi.spyOn(pdf, "officialOblioLink").mockResolvedValue(
      new URL("https://www.oblio.eu/utils/show_file/?fixture=gift"),
    );
    const send = vi.spyOn(emails, "sendEmail").mockResolvedValue(undefined);
    sqlite
      .prepare(
        "INSERT INTO invoices(id,order_id,invoice_number,invoice_type,status,currency,subtotal_bani,tax_bani,total_bani,issuer_snapshot_json,customer_snapshot_json) VALUES('gift-invoice',?,'QA-1','invoice','issued','RON',100,0,100,'{}',?)",
      )
      .run(created.orderId, JSON.stringify({ email: "buyer@example.test" }));
    const { deliverGiftInvoice } = await import("./services/gift-invoice");
    await deliverGiftInvoice(env, created.orderId);
    expect(send).not.toHaveBeenCalled();
    sqlite
      .prepare(
        "UPDATE orders SET order_status='completed',fulfillment_status='delivered' WHERE id=?",
      )
      .run(created.orderId);
    await deliverGiftInvoice(env, created.orderId);
    expect(send).not.toHaveBeenCalled(); // A manual order status is not a carrier confirmation.
    sqlite
      .prepare(
        `INSERT INTO shipments(id,order_id,provider,awb,status,delivered_at,tracking_checked_at)
      VALUES('gift-carrier',?,'smartship','GIFT-AWB','delivered','2026-12-17T01:00:00Z','2026-12-17T01:01:00Z')`,
      )
      .run(created.orderId);
    await Promise.all([
      deliverGiftInvoice(env, created.orderId),
      deliverGiftInvoice(env, created.orderId),
    ]);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][1].to).toBe("buyer@example.test");
    expect(send.mock.calls[0][1].text).toContain("\n\n");
    expect(send.mock.calls[0][1].idempotencyKey).toBe("gift-invoice/gift-invoice");
  });
  it("keeps the recipient identity from delivery quotation through the actual mocked AWB payload", async () => {
    const body = await giftInput();
    env.SMARTSHIP_API_KEY = "local-provider-fixture";
    sqlite.exec(
      "UPDATE shipping_policy_configs SET use_live_quotes=1,sender_name='Atelier QA',sender_address='Strada Atelier 2',sender_phone='0712345678',sender_city_id=1",
    );
    const recipients: Array<{ name: string; phone: string; address: string }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, options?: RequestInit) => {
        if (url.includes("/counties"))
          return Response.json({ counties: [{ id: 22, county: "Iași" }] });
        if (url.includes("/cities")) return Response.json({ cities: [{ id: 100, city: "Iași" }] });
        if (url.includes("/cost") || url.includes("/awb/new")) {
          const payload = JSON.parse(String(options?.body));
          recipients.push(payload.recipient);
          return url.includes("/cost")
            ? Response.json({
                status: 200,
                costs: [{ courier_id: 1, courier_name: "Cargus", cost: 23.81 }],
              })
            : Response.json({ status: 200, awb: "QA-GIFT-ONLY" });
        }
        throw Error("Unexpected mocked provider call");
      }),
    );
    const response = (await handleShippingCheckout(request("/api/v1/shipping/quotes", body), env))!;
    expect(response.status).toBe(200);
    const offer = ((await response.json()) as { data: Array<{ id: string }> }).data[0];
    const created = await createWebsiteOrder(
      env.DB,
      { ...body, shippingQuoteId: offer.id },
      undefined,
      { giftEnv: env },
    );
    sqlite
      .prepare("UPDATE orders SET payment_status='paid',paid_bani=total_bani WHERE id=?")
      .run(created.orderId);
    await issueSmartShipAwb(env, created.orderId, "test-admin");
    expect(recipients.length).toBeGreaterThanOrEqual(2);
    for (const recipient of recipients) {
      expect(recipient.name).toBe("Destinatar Local");
      expect(recipient.phone).toBe("0722334455");
      expect(recipient.address).toBe("Strada Destinatar 20");
    }
  });
  it("sends separate buyer billing and gift recipient shipping details to NETOPIA", async () => {
    const created = await giftOrder();
    env.NETOPIA_API_KEY = "local-fixture";
    const fetcher = vi.fn(async (_url: string, _init?: RequestInit) =>
      Response.json({
        error: { code: "101" },
        payment: {
          ntpID: "gift-fixture",
          paymentURL: "https://secure-sandbox.netopia-payments.com/ui/card?p=fixture",
        },
      }),
    );
    vi.stubGlobal("fetch", fetcher);
    const { createNetopiaCheckout } = await import("./integrations/netopia");
    await createNetopiaCheckout(env, {
      orderId: created.orderId,
      orderNumber: created.orderNumber,
      customerEmail: "test@example.test",
      amountBani: Math.round(created.total * 100),
      currency: "RON",
      description: "Gift QA",
    });
    const payload = JSON.parse(String(fetcher.mock.calls[0][1]?.body));
    expect(payload.order.billing).toMatchObject({
      firstName: "Test",
      lastName: "Local",
      phone: "+40712345678",
      city: "Cluj-Napoca",
      details: "Strada Test 10",
      email: "test@example.test",
    });
    expect(payload.order.shipping).toMatchObject({
      firstName: "Destinatar",
      lastName: "Local",
      phone: "+40722334455",
      city: "Iași",
      details: "Strada Destinatar 20",
      email: "test@example.test",
    });
  });
});

describe("Magic Digital Experiences printed cards", () => {
  it("persists an individual A6 design, quotes 45 lei, invoices it once, and exposes the same design privately in the admin order", async () => {
    const { DEFAULT_CARD } = await import("@/features/magic/card-render");
    const { MAGIC_CARD_ID, MAGIC_CARD_SKU } = await import("@/lib/magic-card-order");
    const { checkoutFragranceTotal } = await import("./db/order.repository");
    env.INTEGRATION_ENCRYPTION_KEY = btoa("m".repeat(32));
    sqlite.exec(
      "UPDATE promotions SET status='ended' WHERE id='promotion_website_volume_2'; UPDATE product_variants SET inventory_policy='deny'; UPDATE inventory_levels SET on_hand_quantity=50,reserved_quantity=0,safety_stock_quantity=0;",
    );
    const card = {
      ...DEFAULT_CARD,
      format: "a6" as const,
      title: "Pentru tine",
      message: "Un gând cald",
      recipient: "Ana",
      signature: "Mihai",
      palette: 2,
    };
    const selection = { id: MAGIC_CARD_ID, units: [1], designs: [{ unit: 1, card }] };
    const items = [{ productId: "hp-keeper", quantity: 2, extras: [selection] }];
    const save = await handleCartSession(
      request(
        "/api/v1/cart/session",
        { clientId: crypto.randomUUID(), sequence: 1, cart: items },
        "PUT",
      ),
      env,
    );
    expect(save?.status).toBe(200);
    const body = (await save!.json()) as { data: { cart: unknown } };
    expect(body.data.cart).toMatchObject(items);
    expect(await checkoutFragranceTotal(env.DB, items)).toBe(4500);
    const data = websiteOrderInputSchema.parse({ ...input(), items });
    const created = await createWebsiteOrder(env.DB, data);
    expect((await createWebsiteOrder(env.DB, data)).orderId).toBe(created.orderId);
    const line = sqlite
      .prepare(
        "SELECT quantity,unit_price_bani,line_total_bani,personalization_json FROM order_items WHERE order_id=? AND sku=?",
      )
      .get(created.orderId, MAGIC_CARD_SKU);
    expect(line).toMatchObject({ quantity: 1, unit_price_bani: 4500, line_total_bani: 4500 });
    expect(JSON.parse(String(line?.personalization_json)).extraMagic.designs).toEqual(
      selection.designs,
    );
    const admin = await findAdminOrder(env.DB, created.orderId);
    expect(admin?.magicCards).toMatchObject([{ unit: 1, card }]);
    expect(
      sqlite
        .prepare("SELECT count(*) n FROM order_items WHERE order_id=? AND sku=?")
        .get(created.orderId, MAGIC_CARD_SKU)?.n,
    ).toBe(1);
    expect(
      sqlite
        .prepare("SELECT unit_amount_bani FROM billing_prices WHERE id='gift-greeting-card-ron'")
        .get()?.unit_amount_bani,
    ).toBe(2500);
  });
  it("rejects missing, invalid and mismatched designs and paused printing", async () => {
    const { DEFAULT_CARD } = await import("@/features/magic/card-render");
    const { MAGIC_CARD_ID } = await import("@/lib/magic-card-order");
    const card = { ...DEFAULT_CARD, format: "a6" as const, message: "Test" };
    const valid = {
      ...input(),
      items: [
        {
          productId: "hp-keeper",
          quantity: 1,
          extras: [{ id: MAGIC_CARD_ID, units: [0], designs: [{ unit: 0, card }] }],
        },
      ],
    };
    for (const extras of [
      [{ id: MAGIC_CARD_ID, units: [0] }],
      [{ id: MAGIC_CARD_ID, units: [0], designs: [{ unit: 1, card }] }],
      [
        {
          id: MAGIC_CARD_ID,
          units: [0],
          designs: [{ unit: 0, card: { ...card, format: "square" } }],
        },
      ],
      [{ id: MAGIC_CARD_ID, units: [0], designs: [{ unit: 0, card }], price: 1 }],
    ]) {
      expect(
        websiteOrderInputSchema.safeParse({ ...valid, items: [{ ...valid.items[0], extras }] })
          .success,
      ).toBe(false);
    }
    sqlite.exec("UPDATE service_offerings SET status='paused' WHERE id='magic-personalised-card'");
    await expect(createWebsiteOrder(env.DB, websiteOrderInputSchema.parse(valid))).rejects.toThrow(
      /Extra Magie/,
    );
    expect(sqlite.prepare("SELECT count(*) n FROM orders").get()?.n).toBe(0);
  });
});

describe("operational order margin and attention", () => {
  function order(
    id: string,
    channel = "website",
    status = "confirmed",
    fulfillment = "unfulfilled",
    paid = 0,
    shipping = 1000,
  ) {
    sqlite
      .prepare(
        `INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,external_order_id,order_status,fulfillment_status,payment_status,paid_bani,subtotal_bani,shipping_bani,total_bani,customer_name,customer_phone_e164) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'QA client','+40700000000')`,
      )
      .run(
        id,
        id,
        id,
        id,
        `channel_${channel}`,
        `${id}-external`,
        status,
        fulfillment,
        paid ? "paid" : "unpaid",
        paid,
        10000,
        shipping,
        10000 + shipping,
      );
  }
  function line(id: string, cost: number | null) {
    sqlite
      .prepare(
        "INSERT INTO order_items(id,order_id,product_id,variant_id,sku,product_name,quantity,unit_price_bani,tax_rate_bps,line_subtotal_bani,line_total_bani,unit_cost_bani) VALUES(?,?,'product_kitten','variant_kitten_standard','QA-SKU','QA box',1,10000,0,10000,10000,?)",
      )
      .run(id + "-line", id, cost);
  }
  function ledger(id: string, orderId: string, type: string, amount: number, metadata: object) {
    sqlite
      .prepare(
        "INSERT INTO financial_entries(id,order_id,entry_type,direction,amount_bani,currency,occurred_at,external_id,metadata_json) VALUES(?,?,?,'debit',?,'RON',CURRENT_TIMESTAMP,?,?)",
      )
      .run(id, orderId, type, amount, id, JSON.stringify(metadata));
  }
  it("calculates historical costs, separate shipping, marketplace fees and refused shipping without double counting", async () => {
    const { readOrderMargin, readChannelMargins } = await import("./services/order-margin");
    order("site");
    line("site", 4000);
    ledger("site-pack", "site", "cost", 500, { category: "packaging_consumables" });
    ledger("site-fee", "site", "fee", 0, {});
    ledger("site-ship", "site", "shipping", 1200, {
      leg: "outbound",
      source: "shipping_cost",
      supplier: "QA",
      documentLine: "1",
      shipmentId: "ship-site",
    });
    sqlite.exec(
      "INSERT INTO shipments(id,order_id,provider,awb,status) VALUES('ship-site','site','test','QA-AWB','label_created')",
    );
    const site = await readOrderMargin(env.DB, "site");
    expect(site).toMatchObject({ complete: true, partial: 5300 });
    expect(site?.rows[1]).toMatchObject({ amount: 1000, state: "confirmed" });
    sqlite.exec(
      `INSERT INTO financial_entries(id,order_id,entry_type,direction,amount_bani,currency,occurred_at,external_id,metadata_json) VALUES('qa-cod-variance','site','adjustment','credit',1457,'RON',CURRENT_TIMESTAMP,'QA-COD','{"source":"courier_cod_variance","status":"unreconciled"}')`,
    );
    const pending = await readOrderMargin(env.DB, "site");
    expect(pending).toMatchObject({ partial: 5300, complete: false });
    expect(pending?.rows.at(-1)).toMatchObject({ amount: 1457, state: "estimated" });
    sqlite.exec(
      "UPDATE financial_entries SET metadata_json=json_set(metadata_json,'$.status','resolved') WHERE id='qa-cod-variance'",
    );
    expect(await readOrderMargin(env.DB, "site")).toMatchObject({ partial: 5300, complete: true });
    order("market", "trendyol");
    line("market", 3000);
    ledger("market-pack", "market", "cost", 0, { category: "packaging_consumables" });
    ledger("market-fee", "market", "fee", 1200, {});
    ledger("market-ship", "market", "shipping", 500, { leg: "outbound" });
    sqlite.exec(
      "INSERT INTO marketplace_financial_entries(id,provider,external_id,transaction_type,external_order_id,occurred_at_ms,credit_bani,commission_bani,seller_revenue_bani,currency,source_json) VALUES('qa-fin','trendyol','qa-fin','Sale','market-external',1,9800,1200,9800,'RON','{}')",
    );
    expect(await readOrderMargin(env.DB, "market")).toMatchObject({
      partial: 6300,
      complete: false,
    });
    order("refused", "website", "cancelled", "returned");
    line("refused", 4000);
    sqlite.exec(
      "INSERT INTO delivery_failures(order_id,reason,status,outbound_cost_bani,return_cost_bani) VALUES('refused','refused','approved',1000,700)",
    );
    ledger("old-dus", "refused", "shipping", 1000, { leg: "outbound", source: "delivery_failure" });
    ledger("confirmed-dus", "refused", "shipping", 1000, {
      leg: "outbound",
      source: "shipping_cost",
      supplier: "QA",
      documentLine: "2",
    });
    ledger("old-retur", "refused", "shipping", 700, { leg: "return", source: "delivery_failure" });
    expect(await readOrderMargin(env.DB, "refused")).toMatchObject({ sold: false, partial: -1700 });
    order("unknown", "emag");
    line("unknown", null);
    expect(await readOrderMargin(env.DB, "unknown")).toMatchObject({
      complete: false,
      partial: 11000,
    });
    const channels = await readChannelMargins(env.DB, 30, "RON");
    expect(channels.channels.find((c) => c.channel === "website")).toMatchObject({
      orders: 2,
      sales: 1,
      incomplete: 1,
      partial: 3600,
    });
  });
  it("filters only verified overdue reasons and removes each reason when its proof appears", async () => {
    const { searchAdminOrders } = await import("./db/admin.repository");
    order("wait-dispatch", "website", "confirmed", "unfulfilled", 11000);
    sqlite.exec(
      "UPDATE orders SET payment_method_requested='card' WHERE id='wait-dispatch'; INSERT INTO payment_attempts(id,order_id,provider,payment_method,idempotency_key,status,amount_bani,updated_at) VALUES('cap','wait-dispatch','test','card','cap','captured',11000,datetime('now','-3 days'))",
    );
    order("two-reasons", "website", "completed", "delivered");
    sqlite.exec(
      "INSERT INTO shipments(id,order_id,provider,awb,status,shipped_at,delivered_at) VALUES('two-ship','two-reasons','test','TWO','delivered',datetime('now','-4 days'),datetime('now','-3 days')); INSERT INTO order_invoice_workflows(order_id,trigger_event,status) VALUES('two-reasons','delivery','processing')",
    );
    order("recent", "website", "completed", "delivered");
    sqlite.exec(
      "INSERT INTO shipments(id,order_id,provider,awb,status,shipped_at,delivered_at) VALUES('recent-ship','recent','test','RECENT','delivered',datetime('now','-1 hour'),datetime('now','-10 minutes')); INSERT INTO order_invoice_workflows(order_id,trigger_event,status) VALUES('recent','delivery','processing')",
    );
    const filters = { section: "all", search: "", status: "Toate" as const, attention: true };
    expect((await searchAdminOrders(env.DB, filters)).orders).toHaveLength(0);
    sqlite.exec(
      "UPDATE order_attention_settings SET dispatch_hours=24,invoice_hours=24,cod_hours=48 WHERE id=1",
    );
    const rows = (await searchAdminOrders(env.DB, filters)).orders;
    expect(rows.map((r) => r.id).sort()).toEqual(["two-reasons", "wait-dispatch"]);
    expect(rows.find((r) => r.id === "two-reasons")?.attention?.map((r) => r.kind)).toEqual([
      "cod",
      "invoice",
    ]);
    sqlite.exec(
      "INSERT INTO shipments(id,order_id,provider,awb,status,shipped_at) VALUES('sent','wait-dispatch','test','SENT','in_transit',CURRENT_TIMESTAMP); INSERT INTO invoices(id,order_id,invoice_number,status,issued_at) VALUES('invoice-two','two-reasons','QA-2','issued',CURRENT_TIMESTAMP); INSERT INTO payment_attempts(id,order_id,provider,payment_method,idempotency_key,status,amount_bani,provider_metadata_json) VALUES('cod-two','two-reasons','courier_cod','cash_on_delivery','cod-two','captured',11000,'{\"settlement\":\"confirmed\"}')",
    );
    expect((await searchAdminOrders(env.DB, filters)).orders).toHaveLength(0);
  });
});

describe("Dashboard offers and newsletter", () => {
  it("propagates same-model offers to quotes, placement and audit with optimistic locking", async () => {
    const { writeBundle, activeBundles } = await import("./services/bundle-offers");
    const { defaultBundles } = await import("@/lib/bundle-offers");
    const body = input();
    body.items[0].quantity = 2;
    const rule = { ...defaultBundles[0], value: 20, product: "hp-keeper", name: "Duo atelier" };
    expect(await checkoutSubtotal(env.DB, body.items)).toBe(25020);
    await expect(
      writeBundle(env.DB, "test-admin", {
        rule: { ...rule, type: "fixed", value: 13900 },
        version: 0,
      }),
    ).rejects.toThrow("preț pozitiv");
    await expect(
      writeBundle(env.DB, "test-admin", { rule: { ...rule, product: "fairy" }, version: 0 }),
    ).rejects.toThrow("model activ");
    await writeBundle(env.DB, "test-admin", { rule, version: 0 });
    await expect(writeBundle(env.DB, "test-admin", { rule, version: 0 })).rejects.toThrow(
      "modificate",
    );
    expect(await checkoutSubtotal(env.DB, body.items)).toBe(22240);
    await createWebsiteOrder(env.DB, body);
    expect(
      sqlite
        .prepare(
          "SELECT line_total_bani total,json_extract(personalization_json,'$.magicCart.bundleName') name FROM order_items LIMIT 1",
        )
        .get(),
    ).toMatchObject({ total: 22240, name: rule.name });
    await writeBundle(env.DB, "test-admin", { rule: { ...rule, enabled: false }, version: 1 });
    expect(await checkoutSubtotal(env.DB, body.items)).toBe(27800);
    await writeBundle(env.DB, "test-admin", {
      rule: { ...rule, id: crypto.randomUUID(), name: "Special", type: "fixed", value: 1234 },
      version: 2,
    });
    expect(await checkoutSubtotal(env.DB, body.items)).toBe(25332);
    expect(await activeBundles(env.DB)).toHaveLength(2);
    expect(
      sqlite.prepare("SELECT count(*) n FROM audit_log WHERE entity_type='bundle_offer'").get()?.n,
    ).toBe(3);
  });
  it("keeps authenticated decisions separate, repeat-safe, revocable and searchable", async () => {
    const { handleReviewAccount, ensureCommerceCustomer } = await import("./review-accounts");
    const { subscribers } = await import("./services/newsletter");
    const account = { id: "account-member", email: "test@example.test", displayName: "Ana Test" };
    sqlite.exec(
      "INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt) VALUES('account-member','test@example.test','Ana Test','unused','unused')",
    );
    await ensureCommerceCustomer(env as Env, account);
    const token = "a".repeat(64);
    sqlite
      .prepare(
        "INSERT INTO review_sessions(token_hash,account_id,expires_at) VALUES(?,'account-member',?)",
      )
      .run(await digest(token), Math.floor(Date.now() / 1000) + 3600);
    const path = "/api/v1/reviewer/newsletter";
    const call = async (body?: unknown) => {
      const r = request(path, body, body ? "POST" : "GET");
      r.headers.set("cookie", "cm_reviewer=" + token);
      const response = await handleReviewAccount(r, env as Env);
      return {
        code: response!.status,
        ...((await response!.json()) as { data: import("@/lib/newsletter").Preference }),
      };
    };
    const decision = (action: string, revision = "") =>
      call({ action, accountId: account.id, revision });
    expect((await handleReviewAccount(request(path, undefined, "GET"), env as Env))?.status).toBe(
      401,
    );
    expect((await call()).data.prompt).toBe(true);
    expect((await call({ action: "subscribe", accountId: "other", revision: "" })).code).toBe(400);
    const deferred = await decision("later");
    expect(deferred.data.prompt).toBe(false);
    expect(sqlite.prepare("SELECT count(*) n FROM newsletter_subscribers").get()?.n).toBe(0);
    const granted = await decision("subscribe", deferred.data.revision);
    expect(granted.data.status).toBe("active");
    await decision("subscribe", deferred.data.revision);
    const list = await subscribers(env.DB, { filter: "active", search: "TEST@", page: 1 });
    expect(list.count).toBe(1);
    expect(list.rows[0].policy).toBe("newsletter-v1");
    expect((await decision("unsubscribe", granted.data.revision)).data.status).toBe("unsubscribed");
    expect((await decision("subscribe", deferred.data.revision)).data.status).toBe("unsubscribed");
    expect(
      sqlite.prepare("SELECT count(*) n FROM consent_events WHERE purpose='newsletter'").get()?.n,
    ).toBe(2);
    const withdrawn = (await call()).data;
    expect(withdrawn.prompt).toBe(false);
    expect((await decision("subscribe", withdrawn.revision)).data.status).toBe("active");
    expect(sqlite.prepare("SELECT count(*) n FROM newsletter_subscribers").get()?.n).toBe(1);
    sqlite.exec("UPDATE newsletter_subscribers SET status='complained'");
    expect((await decision("subscribe")).code).toBe(409);
    expect((await subscribers(env.DB, { filter: "blocked", search: "", page: 1 })).count).toBe(1);
  });
  it("retains a refusal, separates pending requests and records confirmation only after opt-in", async () => {
    const { ensureCommerceCustomer } = await import("./review-accounts");
    const { subscribers, savePreference, newsletterPreference } =
      await import("./services/newsletter");
    const account = { id: "new", email: "new@example.test", displayName: "Test Client" };
    sqlite.exec(
      "INSERT INTO review_accounts(id,email,display_name,password_hash,password_salt) VALUES('new','new@example.test','Test Client','unused','unused')",
    );
    await ensureCommerceCustomer(env as Env, account);
    const hash = await digest(account.email);
    await savePreference(env.DB, account.id, "decline", "", hash);
    expect(await newsletterPreference(env.DB, account.id)).toMatchObject({
      prompt: false,
      status: "none",
    });
    expect(sqlite.prepare("SELECT count(*) n FROM newsletter_subscribers").get()?.n).toBe(0);
    sqlite.exec(
      "INSERT INTO newsletter_subscribers(id,email,email_normalized,status,source,confirmation_token_hash) VALUES ('req','new@example.test','new@example.test','pending','form','hash')",
    );
    const pending = await newsletterPreference(env.DB, account.id);
    expect(pending.status).toBe("pending");
    expect((await subscribers(env.DB, { filter: "active", search: "", page: 1 })).count).toBe(0);
    expect((await subscribers(env.DB, { filter: "pending", search: "", page: 1 })).count).toBe(1);
    await savePreference(env.DB, account.id, "subscribe", pending.revision, hash);
    expect(
      sqlite
        .prepare(
          "SELECT status,confirmation_token_hash token FROM newsletter_subscribers WHERE id='req'",
        )
        .get(),
    ).toMatchObject({ status: "active", token: null });
  });
});
