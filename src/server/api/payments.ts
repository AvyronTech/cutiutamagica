import { deliverOrderConfirmation } from "../queue/order-email";
import {
  createNetopiaCheckout,
  verifyNetopia,
  netopiaNotification,
  confirmedNetopiaStatus,
} from "../integrations/netopia";
import { safeErrorMetadata } from "@/server/security/logging";
import { z } from "zod";
import { boundedJson } from "./bounded-json";
import { credential } from "../services/growth-settings";
import { checkoutReadiness, paymentEnvironment } from "../services/checkout-readiness";
import {
  constantTimeEqual,
  digestHex,
  ProviderError,
  type CommerceEnv,
} from "../integrations/provider-runtime";
import {
  createStripeCheckoutSession,
  expireStripeCheckoutSession,
  readStripeCheckoutSession,
  verifyStripeWebhook,
} from "../integrations/stripe";
import { completeStripeCardSetup } from "../services/customer-stripe-cards";
import { syncPaidInvoiceCollection } from "../services/oblio-payment-sync";
import { markOrderNotificationQueued, readOrderAnalytics } from "../db/order.repository";
import { sendOrderOwnerNotification } from "../integrations/resend";
import { currentReviewer } from "../review-accounts";
import {
  createRevolutCheckout,
  getRevolutOrder,
  verifyRevolutWebhook,
} from "../integrations/revolut-merchant";
import type { PaymentProvider } from "@/lib/checkout-settings";
const capability = z.object({
  orderId: z.string().uuid(),
  publicToken: z.string().uuid(),
});
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "cache-control": "no-store", "referrer-policy": "no-referrer" },
  });
type Order = {
  id: string;
  customer_id: string | null;
  order_number: string;
  public_token: string;
  customer_email: string;
  total_bani: number;
  currency: string;
  order_status: string;
  payment_status: string;
  paid_bani: number;
  payment_provider_requested: PaymentProvider | null;
  payment_method_requested: string;
  shipping_pending: number;
  gift_path: "gift_direct" | "gift_direct_en" | null;
};
type Attempt = {
  id: string;
  order_id: string;
  provider: PaymentProvider;
  external_payment_id: string | null;
  provider_metadata_json: string;
  status: string;
  amount_bani: number;
  currency: string;
  environment: string;
  created_at: string;
};
export function safeCheckoutUrl(url: string, provider: PaymentProvider, environment: string) {
  const parsed = new URL(url);
  const host =
    provider === "stripe"
      ? "checkout.stripe.com"
      : provider === "netopia"
        ? environment === "production"
          ? "secure.netopia-payments.com"
          : "secure.sandbox.netopia-payments.com"
        : environment === "production"
          ? "checkout.revolut.com"
          : "sandbox-checkout.revolut.com";
  if (
    parsed.protocol !== "https:" ||
    (parsed.hostname !== host &&
      !(
        provider === "netopia" &&
        environment === "sandbox" &&
        parsed.hostname === "secure-sandbox.netopia-payments.com"
      )) ||
    parsed.port ||
    parsed.username ||
    parsed.password
  )
    throw new ProviderError("Adresa de plată nu este disponibilă.", "INVALID_CHECKOUT_URL", 502);
  return parsed.href;
}
function readPaymentOrder(env: CommerceEnv, orderId: string) {
  return env.DB.prepare(
    `SELECT *, EXISTS(SELECT 1 FROM order_tags t WHERE t.order_id=orders.id AND t.tag='shipping_quote_required') AS shipping_pending, (SELECT tag FROM order_tags WHERE order_id=orders.id AND tag IN ('gift_direct','gift_direct_en') LIMIT 1) AS gift_path FROM orders WHERE id=?1`,
  )
    .bind(orderId)
    .first<Order>();
}

async function orderFor(request: Request, env: CommerceEnv) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    throw new ProviderError("Cerere nepermisă.", "ORIGIN_NOT_ALLOWED", 403);
  const input = capability.parse(await boundedJson(request, 2048));
  const order = await readPaymentOrder(env, input.orderId);
  if (!order || !constantTimeEqual(order.public_token, input.publicToken))
    throw new ProviderError("Comanda nu a fost găsită.", "ORDER_NOT_FOUND", 404);
  return order;
}
async function attemptFor(env: CommerceEnv, orderId: string) {
  return env.DB.prepare("SELECT * FROM payment_attempts WHERE order_id=?1 AND idempotency_key=?2")
    .bind(orderId, `website-checkout/${orderId}`)
    .first<Attempt>();
}
async function checkout(request: Request, env: CommerceEnv) {
  const order = await orderFor(request, env);
  if (
    ["cancelled", "completed"].includes(order.order_status) ||
    ["paid", "authorized", "refunded", "partially_refunded"].includes(order.payment_status) ||
    order.paid_bani > 0 ||
    order.shipping_pending ||
    order.payment_method_requested !== "card" ||
    !order.customer_email ||
    order.total_bani <= 0
  )
    throw new ProviderError(
      "Această comandă nu poate fi plătită online acum.",
      "ORDER_NOT_PAYABLE",
      409,
    );
  const provider = order.payment_provider_requested ?? "stripe";
  const readiness = await checkoutReadiness(env);
  if (!readiness.options.some((o) => o.id === provider))
    throw new ProviderError(
      "Metoda de plată nu este disponibilă momentan. Comanda ta este păstrată.",
      "PAYMENT_UNAVAILABLE",
      409,
    );
  const reviewer =
    provider === "stripe" && order.customer_id ? await currentReviewer(request, env) : null;
  const savedCustomerAccess = reviewer
    ? await env.DB.prepare(
        "SELECT 1 AS allowed FROM review_accounts WHERE id=?1 AND customer_id=?2 AND status='active'",
      )
        .bind(reviewer.id, order.customer_id)
        .first<{ allowed: number }>()
    : null;
  const savedCustomerId = savedCustomerAccess ? order.customer_id : null;
  let attempt = await attemptFor(env, order.id);
  if (
    !attempt &&
    (await env.DB.prepare(
      "SELECT id FROM payment_attempts WHERE order_id=?1 AND status IN ('created','pending','authorized','captured') LIMIT 1",
    )
      .bind(order.id)
      .first())
  )
    throw new ProviderError(
      "Comanda are deja o plată în verificare.",
      "LEGACY_PAYMENT_REQUIRES_REVIEW",
      409,
    );
  if (
    attempt &&
    (attempt.amount_bani !== order.total_bani ||
      attempt.currency !== order.currency ||
      attempt.provider !== provider ||
      attempt.environment !== readiness.environment)
  )
    throw new ProviderError(
      "Comanda necesită verificare înainte de plată.",
      "PAYMENT_CHANGED",
      409,
    );
  if (attempt?.status === "pending") {
    const metadata = JSON.parse(attempt.provider_metadata_json) as {
      checkoutUrl?: string;
      savedCustomerId?: string;
    };
    if (metadata.savedCustomerId && metadata.savedCustomerId !== savedCustomerId)
      throw new ProviderError(
        "Intră în cont pentru a continua cu cardul salvat.",
        "CUSTOMER_LOGIN_REQUIRED",
        403,
      );
    if (metadata.checkoutUrl)
      return json({
        data: {
          checkoutUrl: safeCheckoutUrl(metadata.checkoutUrl, provider, readiness.environment),
        },
      });
  }
  if (
    attempt &&
    (provider !== "stripe" ||
      attempt.status !== "created" ||
      Date.now() - Date.parse(attempt.created_at) > 23 * 3600_000)
  )
    throw new ProviderError(
      "Verificăm starea plății. Te rugăm să revii în câteva momente sau să ne contactezi.",
      "PAYMENT_RECONCILIATION_REQUIRED",
      409,
    );
  if (!attempt) {
    const id = crypto.randomUUID();
    const claim = await env.DB.prepare(
      `INSERT OR IGNORE INTO payment_attempts(id,order_id,provider,payment_method,idempotency_key,status,amount_bani,currency,environment) VALUES(?1,?2,?3,'card',?4,'created',?5,?6,?7)`,
    )
      .bind(
        id,
        order.id,
        provider,
        `website-checkout/${order.id}`,
        order.total_bani,
        order.currency,
        readiness.environment,
      )
      .run();
    if (!claim.meta.changes)
      throw new ProviderError(
        "Plata este în curs de pregătire. Reîncearcă în câteva secunde.",
        "PAYMENT_IN_PROGRESS",
        409,
      );
    attempt = await attemptFor(env, order.id);
  }
  const input = {
    orderId: order.id,
    orderNumber: order.order_number,
    customerEmail: order.customer_email,
    customerId: savedCustomerId,
    amountBani: order.total_bani,
    currency: order.currency,
    description: `Cutiuța Magică · ${order.order_number}`,
    returnPath:
      order.gift_path === "gift_direct_en"
        ? ("/en/send-a-gift-to-romania" as const)
        : order.gift_path === "gift_direct"
          ? ("/cadouri-din-strainatate" as const)
          : undefined,
  };
  try {
    const session =
      provider === "stripe"
        ? await createStripeCheckoutSession(env, input)
        : provider === "netopia"
          ? await createNetopiaCheckout(env, input)
          : await createRevolutCheckout(env, input);
    const checkoutUrl = safeCheckoutUrl(session.url, provider, readiness.environment);
    await env.DB.prepare(
      `UPDATE payment_attempts SET external_payment_id=?1,status='pending',provider_metadata_json=?2,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?3 AND status='created'`,
    )
      .bind(
        session.id,
        JSON.stringify({ checkoutUrl, ...(savedCustomerId ? { savedCustomerId } : {}) }),
        attempt!.id,
      )
      .run();
    return json({ data: { checkoutUrl } });
  } catch (error) {
    await env.DB.prepare(
      "UPDATE payment_attempts SET failure_code=?1,failure_message='Inițierea necesită verificare sau reluare.',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?2 AND status='created'",
    )
      .bind(
        error instanceof ProviderError ? error.code : "PAYMENT_INITIALIZATION_FAILED",
        attempt!.id,
      )
      .run();
    throw error;
  }
}
/** The signed event alone is insufficient: match the exact attempt, environment, amount and currency. */
async function settle(
  env: CommerceEnv,
  provider: PaymentProvider,
  externalId: string,
  amount: unknown,
  currency: unknown,
  eventId: string,
): Promise<string | null> {
  const attempt = await env.DB.prepare(
    "SELECT * FROM payment_attempts WHERE provider=?1 AND external_payment_id=?2",
  )
    .bind(provider, externalId)
    .first<Attempt>();
  if (!attempt) throw new ProviderError("Confirmare în așteptare.", "ATTEMPT_NOT_READY", 503);
  const order = await env.DB.prepare("SELECT * FROM orders WHERE id=?1")
    .bind(attempt.order_id)
    .first<Order>();
  if (
    !order ||
    amount !== attempt.amount_bani ||
    amount !== order.total_bani ||
    typeof currency !== "string" ||
    currency.toUpperCase() !== attempt.currency ||
    attempt.currency !== order.currency ||
    attempt.environment !== paymentEnvironment(env) ||
    order.order_status === "cancelled" ||
    ["refunded", "partially_refunded"].includes(order.payment_status)
  )
    throw new ProviderError("Confirmarea necesită verificare.", "PAYMENT_MISMATCH", 409);
  const [, , orderUpdate] = await env.DB.batch([
    env.DB.prepare(
      `UPDATE payment_attempts SET status='captured',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?1 AND status IN ('created','pending','authorized','captured') AND EXISTS(SELECT 1 FROM orders WHERE id=?2 AND total_bani=?3 AND currency=?4 AND order_status!='cancelled' AND payment_status NOT IN ('refunded','partially_refunded'))`,
    ).bind(attempt.id, order.id, amount as number, attempt.currency),
    env.DB.prepare(
      `UPDATE customers SET order_count=order_count+1,
       lifetime_value_bani=lifetime_value_bani+?2,
       first_order_at=COALESCE(first_order_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')),
       last_order_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),
       updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id=?1 AND EXISTS(SELECT 1 FROM orders WHERE id=?3 AND customer_id=?1
         AND payment_status='unpaid' AND payment_method_requested='card'
         AND EXISTS(SELECT 1 FROM payment_attempts WHERE id=?4 AND status='captured'))`,
    ).bind(order.customer_id, order.total_bani, order.id, attempt.id),
    env.DB.prepare(
      `UPDATE orders SET payment_status='paid',paid_bani=total_bani,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?1 AND order_status!='cancelled' AND payment_status='unpaid' AND EXISTS(SELECT 1 FROM payment_attempts WHERE id=?2 AND status='captured')`,
    ).bind(order.id, attempt.id),
    env.DB.prepare(
      `INSERT OR IGNORE INTO order_events(id,order_id,event_type,to_status,actor_type,actor_id,message,metadata_json) SELECT ?1,?2,'payment.captured','paid','integration',?3,'Plata online a fost confirmată.',?4 WHERE EXISTS(SELECT 1 FROM orders WHERE id=?2 AND payment_status='paid' AND paid_bani=total_bani) AND EXISTS(SELECT 1 FROM payment_attempts WHERE id=?5 AND status='captured')`,
    ).bind(`payment/${attempt.id}`, order.id, provider, JSON.stringify({ eventId }), attempt.id),
    env.DB.prepare(
      `UPDATE webhook_events SET status='processed',processed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE provider=?1 AND external_event_id=?2`,
    ).bind(provider, eventId),
  ]);
  const confirmed = await env.DB.prepare(
    "SELECT 1 AS confirmed FROM orders WHERE id=?1 AND order_status!='cancelled' AND payment_status='paid' AND paid_bani=total_bani",
  )
    .bind(order.id)
    .first<{ confirmed: number }>();
  if (!confirmed)
    throw new ProviderError("Confirmarea necesită verificare.", "PAYMENT_MISMATCH", 409);
  return orderUpdate.meta.changes ? order.id : null;
}
async function expireAttempt(
  env: CommerceEnv,
  provider: PaymentProvider,
  externalId: string,
  eventId: string,
) {
  const attempt = await env.DB.prepare(
    "SELECT * FROM payment_attempts WHERE provider=?1 AND external_payment_id=?2",
  )
    .bind(provider, externalId)
    .first<Attempt>();
  if (!attempt || attempt.environment !== paymentEnvironment(env))
    throw new ProviderError("Confirmare în așteptare.", "ATTEMPT_NOT_READY", 503);
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE payment_attempts SET status='expired',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?1 AND status IN ('created','pending')",
    ).bind(attempt.id),
    env.DB.prepare(
      "UPDATE orders SET order_status='cancelled',version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?1 AND payment_status='unpaid' AND order_status='pending' AND EXISTS(SELECT 1 FROM payment_attempts WHERE id=?2 AND status='expired')",
    ).bind(attempt.order_id, attempt.id),
    env.DB.prepare(
      `UPDATE promotion_codes SET
         used_count=MAX(0,used_count-(SELECT COUNT(*) FROM promotion_redemptions
           WHERE promotion_code_id=promotion_codes.id AND order_id=?1 AND status='reserved')),
         status=CASE WHEN status='consumed' AND
           used_count-(SELECT COUNT(*) FROM promotion_redemptions
             WHERE promotion_code_id=promotion_codes.id AND order_id=?1 AND status='reserved')<usage_limit
           THEN 'active' ELSE status END
       WHERE EXISTS(SELECT 1 FROM orders WHERE id=?1 AND order_status='cancelled')
         AND EXISTS(SELECT 1 FROM promotion_redemptions WHERE promotion_code_id=promotion_codes.id
           AND order_id=?1 AND status='reserved')`,
    ).bind(attempt.order_id),
    env.DB.prepare(
      `UPDATE promotion_redemptions SET status='released',released_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE order_id=?1 AND status='reserved'
         AND EXISTS(SELECT 1 FROM orders WHERE id=?1 AND order_status='cancelled')`,
    ).bind(attempt.order_id),
    env.DB.prepare(
      `UPDATE referral_codes SET
         used_count=MAX(0,used_count-(SELECT COUNT(*) FROM referral_redemptions
           WHERE referral_code_id=referral_codes.id AND referred_order_id=?1 AND status='reserved')),
         status=CASE WHEN status='depleted' AND expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND
           used_count-(SELECT COUNT(*) FROM referral_redemptions
             WHERE referral_code_id=referral_codes.id AND referred_order_id=?1 AND status='reserved')<usage_limit
           THEN 'active' ELSE status END,
         updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS(SELECT 1 FROM orders WHERE id=?1 AND order_status='cancelled')
         AND EXISTS(SELECT 1 FROM referral_redemptions WHERE referral_code_id=referral_codes.id
           AND referred_order_id=?1 AND status='reserved')`,
    ).bind(attempt.order_id),
    env.DB.prepare(
      `UPDATE referral_redemptions SET status='released',released_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE referred_order_id=?1 AND status='reserved'
         AND EXISTS(SELECT 1 FROM orders WHERE id=?1 AND order_status='cancelled')`,
    ).bind(attempt.order_id),
    env.DB.prepare(
      "INSERT OR IGNORE INTO order_events(id,order_id,event_type,actor_type,actor_id,message) SELECT ?1,?2,'payment.expired','integration',?3,'Sesiunea de plată a expirat; comanda neplătită a fost anulată.' WHERE EXISTS(SELECT 1 FROM orders WHERE id=?2 AND order_status='cancelled')",
    ).bind(`expiry/${attempt.id}`, attempt.order_id, provider),
    env.DB.prepare(
      "UPDATE webhook_events SET status='processed',processed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE provider=?1 AND external_event_id=?2",
    ).bind(provider, eventId),
  ]);
}
async function webhook(
  request: Request,
  env: CommerceEnv,
  provider: PaymentProvider,
  ctx?: Pick<ExecutionContext, "waitUntil">,
) {
  // Keep exact bytes for signature verification, with an enforced streaming size limit.
  const reader = request.body?.getReader();
  if (!reader) return json({ error: { code: "INVALID_EVENT" } }, 400);
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      length += part.value.length;
      if (length > 131072) {
        void reader.cancel();
        return json({ error: { code: "PAYLOAD_TOO_LARGE" } }, 413);
      }
      chunks.push(part.value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  const payload = new TextDecoder().decode(bytes);
  const valid =
    provider === "stripe"
      ? await verifyStripeWebhook(
          payload,
          request.headers.get("stripe-signature"),
          (await credential(env, "stripe_webhook")) ?? undefined,
        )
      : provider === "netopia"
        ? await verifyNetopia(env, request.headers.get("verification-token"), bytes)
        : await verifyRevolutWebhook(
            payload,
            request.headers,
            await credential(env, "revolut_merchant_webhook"),
          );
  if (!valid) return json({ error: { code: "INVALID_SIGNATURE" } }, 401);
  const event = JSON.parse(payload) as Record<string, unknown>;
  const notice = provider === "netopia" ? netopiaNotification.parse(event) : null;
  const type = notice
    ? "netopia." + notice.payment.status
    : String(provider === "stripe" ? (event.type ?? "") : (event.event ?? ""));
  const eventId = notice
    ? notice.payment.ntpID + "/" + type
    : provider === "stripe"
      ? String(event.id ?? "")
      : `${String(event.order_id ?? "")}/${type}`;
  let paidOrderId: string | null = null;
  if (provider === "stripe" && event.livemode !== (paymentEnvironment(env) === "production"))
    return json({ error: { code: "ENVIRONMENT_MISMATCH" } }, 400);
  if (!eventId || !/^[a-zA-Z0-9_./-]{1,200}$/.test(eventId) || !/^[a-zA-Z0-9_.]{1,160}$/.test(type))
    return json({ error: { code: "INVALID_EVENT" } }, 400);
  const old = await env.DB.prepare(
    "SELECT status FROM webhook_events WHERE provider=?1 AND external_event_id=?2",
  )
    .bind(provider, eventId)
    .first<{ status: string }>();
  if (old?.status === "processed") return json({ received: true });
  await env.DB.prepare(
    `INSERT OR IGNORE INTO webhook_events(id,provider,external_event_id,event_type,signature_valid,payload_hash,payload_json,status) VALUES(?1,?2,?3,?4,1,?5,?6,'received')`,
  )
    .bind(
      crypto.randomUUID(),
      provider,
      eventId,
      type,
      await digestHex("SHA-256", payload),
      JSON.stringify({ eventId, type }),
    )
    .run();
  // Refunds/disputes require verified reconciliation; never infer financial changes from a redirect
  // or silently acknowledge them without an actionable internal alert.
  if (
    /^(?:charge\.refunded|charge\.refund\.updated|refund\.(?:created|updated|failed)|charge\.dispute\.[a-z_]+|ORDER_(?:PARTIALLY_)?REFUNDED|netopia\.(?:8|9|10|16|17))$/.test(
      type,
    )
  ) {
    await env.DB.prepare(
      `INSERT OR IGNORE INTO admin_notifications(
      id,notification_type,severity,title,message,entity_type,entity_id,deduplication_key,action_url)
      VALUES(?1,'payment','warning','Verificare rambursare sau dispută',?2,'webhook',?3,?1,'/admin/financiar')`,
    )
      .bind(
        `payment-review/${provider}/${eventId}`,
        `Eveniment ${provider}: ${type}. Verifică procesatorul și corelează comanda, rambursarea și documentele înainte de actualizarea contabilă. Referință: ${eventId}.`,
        eventId,
      )
      .run();
  }
  if (
    provider === "stripe" &&
    [
      "checkout.session.completed",
      "checkout.session.async_payment_succeeded",
      "checkout.session.async_payment_failed",
      "checkout.session.expired",
    ].includes(type)
  ) {
    if (event.livemode !== (paymentEnvironment(env) === "production"))
      return json({ error: { code: "ENVIRONMENT_MISMATCH" } }, 400);
    const object = (event.data as { object?: Record<string, unknown> })?.object;
    if (!object || typeof object.id !== "string")
      return json({ error: { code: "INVALID_EVENT" } }, 400);
    if (object.mode === "setup") {
      if (type === "checkout.session.completed") await completeStripeCardSetup(env, object);
      if (type === "checkout.session.expired")
        await env.DB.prepare(
          "UPDATE customer_card_setups SET status='expired' WHERE stripe_session_id=?1 AND status='pending'",
        )
          .bind(object.id)
          .run();
    } else if (
      type === "checkout.session.expired" ||
      type === "checkout.session.async_payment_failed"
    )
      await expireAttempt(env, provider, object.id, eventId);
    else if (object.payment_status === "paid")
      paidOrderId = await settle(
        env,
        provider,
        object.id,
        object.amount_total,
        object.currency,
        eventId,
      );
  } else if (notice && [3, 5, 4, 12, 23].includes(notice.payment.status)) {
    const payment = await confirmedNetopiaStatus(env, notice);
    const amount = Math.round(payment.amount * 100);
    const attempt = await attemptFor(env, notice.order.orderID);
    if (
      !attempt ||
      attempt.provider !== "netopia" ||
      attempt.environment !== paymentEnvironment(env) ||
      attempt.amount_bani !== amount ||
      attempt.currency !== payment.currency ||
      (attempt.external_payment_id && attempt.external_payment_id !== payment.ntpID)
    )
      throw new ProviderError("Referința NETOPIA nu corespunde comenzii.", "PAYMENT_MISMATCH", 409);
    if (!attempt.external_payment_id)
      await env.DB.prepare(
        "UPDATE payment_attempts SET external_payment_id=?1 WHERE id=?2 AND external_payment_id IS NULL AND status='created'",
      )
        .bind(payment.ntpID, attempt.id)
        .run();
    if ([3, 5].includes(payment.status))
      paidOrderId = await settle(env, provider, payment.ntpID, amount, payment.currency, eventId);
    else await expireAttempt(env, provider, payment.ntpID, eventId);
  } else if (
    provider === "revolut_pay" &&
    ["ORDER_COMPLETED", "ORDER_CANCELLED", "ORDER_FAILED"].includes(type)
  ) {
    const externalId = String(event.order_id ?? "");
    const result = await getRevolutOrder(env, externalId);
    if (result.id !== externalId)
      throw new ProviderError("Referință neconfirmată.", "PAYMENT_MISMATCH", 409);
    const metadata = result.metadata as { order_id?: string } | undefined;
    // Recover a successful create whose HTTP response was lost, using authenticated provider data.
    if (
      metadata?.order_id &&
      typeof result.amount === "number" &&
      typeof result.currency === "string"
    ) {
      await env.DB.prepare(
        "UPDATE payment_attempts SET external_payment_id=?1,status='pending' WHERE order_id=?2 AND provider='revolut_pay' AND status='created' AND external_payment_id IS NULL AND amount_bani=?3 AND currency=?4 AND environment=?5",
      )
        .bind(
          externalId,
          metadata.order_id,
          result.amount,
          result.currency.toUpperCase(),
          paymentEnvironment(env),
        )
        .run();
    }
    if (
      result.state === "completed" &&
      (result.outstanding_amount == null || result.outstanding_amount === 0)
    ) {
      paidOrderId = await settle(
        env,
        provider,
        externalId,
        result.amount,
        result.currency,
        eventId,
      );
    } else if (["cancelled", "failed"].includes(String(result.state))) {
      await expireAttempt(env, provider, externalId, eventId);
    } else throw new ProviderError("Plata este încă în curs.", "PAYMENT_PENDING", 503);
  }
  await env.DB.prepare(
    "UPDATE webhook_events SET status='processed',processed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE provider=?1 AND external_event_id=?2",
  )
    .bind(provider, eventId)
    .run();
  if (paidOrderId) await afterPaymentCapture(env, paidOrderId, ctx);
  return json({ received: true });
}
async function afterPaymentCapture(
  env: CommerceEnv,
  orderId: string,
  ctx?: Pick<ExecutionContext, "waitUntil">,
) {
  const outbox = await env.DB.prepare(
    `SELECT id FROM outbox_events WHERE aggregate_type='order' AND aggregate_id=?1
     AND event_type='order.created' AND destination='admin.notification' LIMIT 1`,
  )
    .bind(orderId)
    .first<{ id: string }>();
  if (outbox) {
    try {
      await env.COMMERCE_EVENTS.send({ version: 1, outboxId: outbox.id });
      await markOrderNotificationQueued(env.DB, outbox.id);
    } catch (error) {
      console.error("payment.admin_notification_queue_failed", {
        orderId,
        error: safeErrorMetadata(error),
      });
    }
  }
  try {
    await env.COMMERCE_EVENTS.send({ version: 2, type: "order.email", orderId });
  } catch (error) {
    console.error("payment.order_email_queue_failed", {
      orderId,
      error: safeErrorMetadata(error),
    });
    const fallback = Promise.all([
      deliverOrderConfirmation(env, orderId),
      sendOrderOwnerNotification(env, orderId),
    ])
      .then(() => undefined)
      .catch((sendError: unknown) => {
        console.error("payment.order_email_fallback_failed", {
          orderId,
          error: safeErrorMetadata(sendError),
        });
      });
    if (ctx) ctx.waitUntil(fallback);
    else await fallback;
  }
  // Oblio is independent of the processor response. The hourly job retries interrupted work.
  const accounting = (async () => {
    const { enqueueAutomaticInvoices } = await import("../services/order-invoice-workflow");
    await enqueueAutomaticInvoices(env, orderId).catch((error) =>
      console.error("payment.invoice_enqueue_failed", safeErrorMetadata(error)),
    );
    await syncPaidInvoiceCollection(env, orderId);
  })().catch((error: unknown) => {
    console.error("payment.oblio_sync_pending", {
      orderId,
      code: error instanceof ProviderError ? error.code : "UNKNOWN",
    });
  });
  if (ctx) ctx.waitUntil(accounting);
  else await accounting;
}

async function reconcileStripeCheckout(
  env: CommerceEnv,
  order: Order,
  attempt: Attempt,
  ctx?: Pick<ExecutionContext, "waitUntil">,
) {
  if (!attempt.external_payment_id || attempt.environment !== paymentEnvironment(env)) return;
  // The database claim also throttles concurrent polls from separate devices.
  const claim = await env.DB.prepare(
    `UPDATE payment_attempts SET updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
     WHERE id=?1 AND status='pending' AND datetime(updated_at)<=datetime('now','-10 seconds')`,
  )
    .bind(attempt.id)
    .run();
  if (!claim.meta.changes) return;
  const session = await readStripeCheckoutSession(env, attempt.external_payment_id);
  if (
    session.client_reference_id !== order.id ||
    session.amount_total !== order.total_bani ||
    session.currency?.toUpperCase() !== order.currency
  )
    throw new ProviderError("Sesiunea nu corespunde comenzii.", "PAYMENT_MISMATCH", 409);

  if (session.status === "complete" && session.payment_status === "paid") {
    const captured = await settle(
      env,
      "stripe",
      attempt.external_payment_id,
      session.amount_total,
      session.currency,
      `stripe-reconciliation/${attempt.id}`,
    );
    if (captured) await afterPaymentCapture(env, captured, ctx);
  } else if (session.status === "expired" && session.payment_status === "unpaid") {
    await expireAttempt(
      env,
      "stripe",
      attempt.external_payment_id,
      `stripe-reconciliation/${attempt.id}`,
    );
  }
}

export async function handlePayments(
  request: Request,
  env: CommerceEnv,
  ctx?: Pick<ExecutionContext, "waitUntil">,
): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  if (
    ![
      "/api/v1/payments/checkout",
      "/api/v1/payments/stripe/checkout",
      "/api/v1/payments/status",
      "/api/v1/payments/abandon",
      "/api/v1/webhooks/stripe",
      "/api/v1/webhooks/revolut",
      "/api/v1/webhooks/netopia",
    ].includes(path)
  )
    return null;
  if (request.method !== "POST") return json({ error: { code: "METHOD_NOT_ALLOWED" } }, 405);
  try {
    if (path.includes("/webhooks/"))
      return await webhook(
        request,
        env,
        path.endsWith("/stripe") ? "stripe" : path.endsWith("/netopia") ? "netopia" : "revolut_pay",
        ctx,
      );
    if (path.endsWith("/abandon")) {
      const order = await orderFor(request, env);
      const attempt = await attemptFor(env, order.id);
      if (order.order_status === "cancelled") return json({ data: { status: "cancelled" } });
      if (
        order.payment_status !== "unpaid" ||
        order.order_status !== "pending" ||
        attempt?.provider !== "stripe" ||
        attempt.status !== "pending" ||
        !attempt.external_payment_id ||
        attempt.environment !== paymentEnvironment(env)
      )
        throw new ProviderError("Verificăm încă plata.", "PAYMENT_RECONCILIATION_REQUIRED", 409);
      await expireStripeCheckoutSession(env, attempt.external_payment_id, order.id);
      await expireAttempt(env, "stripe", attempt.external_payment_id, `abandon/${attempt.id}`);
      return json({ data: { status: "cancelled" } });
    }
    if (path.endsWith("/status")) {
      let order = await orderFor(request, env);
      let attempt = await attemptFor(env, order.id);
      if (
        order.order_status === "pending" &&
        order.payment_status === "unpaid" &&
        order.payment_method_requested === "card" &&
        !order.shipping_pending &&
        attempt?.provider === "stripe" &&
        attempt.status === "pending"
      ) {
        try {
          await reconcileStripeCheckout(env, order, attempt, ctx);
          order = (await readPaymentOrder(env, order.id)) ?? order;
          attempt = await attemptFor(env, order.id);
        } catch (error) {
          // The signed webhook can still complete payment if the provider lookup is unavailable.
          console.error("payment.stripe_reconciliation_pending", safeErrorMetadata(error));
        }
      }
      const status =
        order.payment_status === "paid"
          ? "paid"
          : order.payment_status === "refunded" || order.payment_status === "partially_refunded"
            ? "refunded"
            : order.order_status === "cancelled"
              ? "cancelled"
              : "pending";
      return json({
        data: {
          orderNumber: order.order_number,
          total: order.total_bani / 100,
          currency: order.currency,
          status,
          ...(status === "paid"
            ? { analyticsItems: await readOrderAnalytics(env.DB, order.id) }
            : {}),
          canResume:
            status === "pending" &&
            !order.shipping_pending &&
            order.paid_bani === 0 &&
            order.payment_status !== "authorized" &&
            order.payment_method_requested === "card" &&
            (!attempt ||
              attempt.status === "pending" ||
              (attempt.provider === "stripe" && attempt.status === "created")),
          canChangeMethod:
            status === "pending" &&
            attempt?.provider === "stripe" &&
            attempt.status === "pending" &&
            Boolean(attempt.external_payment_id),
        },
      });
    }
    return await checkout(request, env);
  } catch (error) {
    const status =
      error instanceof ProviderError
        ? error.status
        : error instanceof z.ZodError
          ? 400
          : error && typeof error === "object" && "statusCode" in error
            ? Number(error.statusCode)
            : 500;
    const code = error instanceof ProviderError ? error.code : "PAYMENT_REQUEST_FAILED";
    // Never send raw processor errors, credentials or infrastructure details to a buyer.
    console.error("payment.operation_failed", { path, code });
    return json(
      {
        error: {
          code,
          message:
            status === 404
              ? "Comanda nu a fost găsită."
              : status === 409
                ? "Plata nu poate fi reluată momentan. Comanda este păstrată; contactează-ne dacă problema persistă."
                : "Nu am putut verifica plata acum. Comanda este păstrată. Încearcă din nou.",
        },
      },
      status,
    );
  }
}
