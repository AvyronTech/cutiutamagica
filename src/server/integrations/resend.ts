import { orderTrackingLink } from "../services/order-tracking";
import { orderGift } from "../services/gift-mode";
import {
  STORE_CONTACT,
  customerOrderSnapshot,
  customerOrderItems,
  customerOrderContent,
} from "../services/customer-order-email";
import {
  fetchWithTimeout,
  logProviderOperation,
  type CommerceEnv,
} from "@/server/integrations/provider-runtime";
import { credential } from "@/server/services/growth-settings";
import {
  emailTextToHtml,
  escapeEmailHtml,
  fromAddress,
  getEmailSettings,
  getEmailTemplate,
  renderEmailTemplate,
} from "@/server/services/email-center";
import { resendStoreLimits, resendStoreUsage } from "../services/email-monitoring";
import type { EmailChannel } from "@/lib/email-contracts";

type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
  text: string;
  channel?: EmailChannel;
  customerCorrespondence?: boolean;
  resendOnly?: boolean;
  unsubscribeUrl?: string;
  idempotencyKey: string;
  entityType: string;
  entityId: string;
};

class SafeTransportFallback extends Error {}
export class EmailDeliveryUncertainError extends Error {
  constructor() {
    super("Starea trimiterii este incertă. Verifică furnizorul înainte de retrimitere.");
    this.name = "EmailDeliveryUncertainError";
  }
}

export class EmailQuotaDeferred extends Error {
  readonly retryAt: string;

  constructor(window: "daily" | "monthly", now = new Date()) {
    super("Plafonul de e-mail a fost atins. Trimiterea se reia după resetare.");
    this.retryAt = new Date(
      window === "monthly"
        ? Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 0, 5)
        : Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 5),
    ).toISOString();
  }
}

export function mayFallbackFromCloudflare(error: unknown): boolean {
  return (
    error instanceof SafeTransportFallback ||
    (typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "E_RECIPIENT_NOT_ALLOWED")
  );
}

function emailError(error: unknown): { code: string; message: string } {
  if (error && typeof error === "object") {
    const value = error as { code?: unknown; message?: unknown };
    return {
      code: typeof value.code === "string" ? value.code : "CLOUDFLARE_EMAIL_SEND_FAILED",
      message: typeof value.message === "string" ? value.message : "Trimiterea e-mailului a eșuat.",
    };
  }
  return { code: "CLOUDFLARE_EMAIL_SEND_FAILED", message: String(error) };
}

async function wasAlreadySent(env: CommerceEnv, idempotencyKey: string): Promise<boolean> {
  const row = await env.DB.prepare(
    `SELECT 1 AS sent FROM provider_operations
     WHERE provider IN ('cloudflare_email', 'resend')
       AND operation_type = 'email.send'
       AND idempotency_key = ?1
       AND status = 'succeeded'
     LIMIT 1`,
  )
    .bind(idempotencyKey)
    .first<{ sent: number }>();
  if (row?.sent === 1) return true;
  const uncertain = await env.DB.prepare(
    `SELECT 1 AS uncertain FROM provider_operations
     WHERE provider IN ('cloudflare_email','resend') AND operation_type='email.send'
       AND idempotency_key=?1 AND error_code='EMAIL_DELIVERY_UNCERTAIN' LIMIT 1`,
  )
    .bind(idempotencyKey)
    .first<{ uncertain: number }>();
  if (uncertain) throw new EmailDeliveryUncertainError();
  return false;
}

export async function hasEmailTransport(env: CommerceEnv): Promise<boolean> {
  if (env.EMAIL) return true;
  return Boolean(await credential(env, "resend"));
}

export async function sendEmail(env: CommerceEnv, input: SendEmailInput): Promise<void> {
  const settings = await getEmailSettings(env.DB);
  const environment = env.APP_ENV === "production" ? "production" : "sandbox";
  if (await wasAlreadySent(env, input.idempotencyKey)) return;

  const from = input.customerCorrespondence
    ? STORE_CONTACT
    : fromAddress(settings, input.channel ?? "default");
  const replyTo = input.customerCorrespondence ? STORE_CONTACT : settings.replyToEmail;
  const cloudflare = async () => {
    if (!env.EMAIL) throw new SafeTransportFallback("Cloudflare Email Sending nu este configurat.");
    try {
      const configuredSender = from;
      const sender = ["contact@cutiutamagica.eu", "comenzi@cutiutamagica.eu"].includes(
        configuredSender,
      )
        ? configuredSender
        : "contact@cutiutamagica.eu";
      const result = await env.EMAIL.send({
        from: {
          name: settings.senderName,
          email: sender,
        },
        to: input.to,
        replyTo,
        subject: input.subject,
        html: input.html,
        text: input.text,
        headers: input.customerCorrespondence
          ? {}
          : {
              "X-Cutiuta-Entity": input.entityType,
              "X-Cutiuta-Idempotency-Key": input.idempotencyKey,
            },
      });
      await logProviderOperation(env.DB, {
        provider: "cloudflare_email",
        operationType: "email.send",
        entityType: input.entityType,
        entityId: input.entityId,
        idempotencyKey: input.idempotencyKey,
        environment,
        status: "succeeded",
        externalId: result.messageId,
        responseCode: 202,
        responseSummary: { messageId: result.messageId },
      });
      return true;
    } catch (error) {
      const detail = emailError(error);
      await logProviderOperation(env.DB, {
        provider: "cloudflare_email",
        operationType: "email.send",
        entityType: input.entityType,
        entityId: input.entityId,
        idempotencyKey: input.idempotencyKey,
        environment,
        status: "failed",
        responseSummary: {},
        errorCode: mayFallbackFromCloudflare(error) ? detail.code : "EMAIL_DELIVERY_UNCERTAIN",
        errorMessage: detail.message,
      });
      // Only a definitive recipient-policy rejection permits a second provider.
      // A timeout or an unknown result could mean that the first provider accepted it.
      if (!mayFallbackFromCloudflare(error)) throw new EmailDeliveryUncertainError();
      throw error instanceof Error ? error : new Error(detail.message);
    }
  };

  const resend = async () => {
    const apiKey = await credential(env, "resend");
    if (!apiKey) throw new SafeTransportFallback("Resend nu are o cheie configurată.");
    const usage = await resendStoreUsage(env.DB);
    if (usage.monthly >= resendStoreLimits.monthly) throw new EmailQuotaDeferred("monthly");
    if (usage.daily >= resendStoreLimits.daily) throw new EmailQuotaDeferred("daily");
    let response: Response;
    try {
      response = await fetchWithTimeout("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          authorization: `Bearer ${apiKey}`,
          "content-type": "application/json",
          "idempotency-key": input.idempotencyKey,
        },
        body: JSON.stringify({
          from: `${settings.senderName} <${from}>`,
          to: [input.to],
          reply_to: replyTo,
          subject: input.subject,
          html: input.html,
          text: input.text,
          tags: [{ name: "category", value: input.entityType }],
          ...(input.unsubscribeUrl
            ? {
                headers: {
                  "List-Unsubscribe": `<${input.unsubscribeUrl}>`,
                  "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
                },
              }
            : {}),
        }),
      });
    } catch {
      await logProviderOperation(env.DB, {
        provider: "resend",
        operationType: "email.send",
        entityType: input.entityType,
        entityId: input.entityId,
        idempotencyKey: input.idempotencyKey,
        environment,
        status: "failed",
        errorCode: "EMAIL_DELIVERY_UNCERTAIN",
        errorMessage: "Răspunsul Resend nu a fost primit; reconciliere manuală necesară.",
      });
      throw new EmailDeliveryUncertainError();
    }
    const result = (await response.json().catch(() => null)) as {
      id?: string;
      message?: string;
      name?: string;
    } | null;
    await logProviderOperation(env.DB, {
      provider: "resend",
      operationType: "email.send",
      entityType: input.entityType,
      entityId: input.entityId,
      idempotencyKey: input.idempotencyKey,
      environment,
      status: response.ok && result?.id ? "succeeded" : "failed",
      externalId: result?.id ?? null,
      responseCode: response.status,
      responseSummary: result?.id ? { emailId: result.id } : {},
      errorCode: response.ok
        ? result?.id
          ? null
          : "EMAIL_DELIVERY_UNCERTAIN"
        : "RESEND_SEND_FAILED",
      errorMessage: response.ok
        ? result?.id
          ? null
          : "Resend a răspuns fără identificator de mesaj."
        : result?.message || `HTTP ${response.status}`,
    });
    if (!response.ok && result?.name === "daily_quota_exceeded")
      throw new EmailQuotaDeferred("daily");
    if (!response.ok && result?.name === "monthly_quota_exceeded")
      throw new EmailQuotaDeferred("monthly");
    if (response.ok && !result?.id) throw new EmailDeliveryUncertainError();
    if (!response.ok || !result?.id)
      throw new Error(`Resend HTTP ${response.status}: trimitere neconfirmată`);
  };

  if (input.resendOnly || settings.provider === "resend") {
    try {
      await resend();
    } catch (error) {
      if (input.resendOnly || !(error instanceof SafeTransportFallback)) throw error;
      await cloudflare();
    }
    return;
  }
  try {
    await cloudflare();
  } catch (error) {
    if (!mayFallbackFromCloudflare(error)) throw error;
    await resend();
  }
}

type CustomerEmailResult = "sent" | "skipped" | "carrier_missing" | { availableAt: string };

async function sendCustomerOrderEmail(
  env: CommerceEnv,
  orderId: string,
  kind: "order_confirmation" | "order_shipped" | "order_review",
): Promise<CustomerEmailResult> {
  const [settings, template, order] = await Promise.all([
    getEmailSettings(env.DB),
    getEmailTemplate(env.DB, kind),
    customerOrderSnapshot(env.DB, orderId),
  ]);
  if (!settings.customerEmailsEnabled || !template?.enabled || !order?.customer_email?.trim())
    return "skipped";
  if (kind === "order_shipped") {
    if (
      (order.arrived && !order.outstanding) ||
      order.returned ||
      ["returned", "delivered"].includes(order.fulfillment_status)
    )
      return "skipped";
    if (!order.in_transit) return "carrier_missing";
  }
  if (kind === "order_review") {
    if (
      order.declined ||
      order.suppressed ||
      order.return_requested ||
      order.returned ||
      order.fulfillment_status === "returned"
    )
      return "skipped";
    if (!order.arrived || order.outstanding || !order.delivered_at) return "carrier_missing";
    const due = Date.parse(order.delivered_at) + 48 * 60 * 60 * 1000;
    if (!Number.isFinite(due)) return "carrier_missing";
    if (due > Date.now()) return { availableAt: new Date(due).toISOString() };
  }
  const items = await customerOrderItems(env.DB, orderId);
  const products = items.filter((item) => item.item_type !== "service");
  const quantity = products.reduce((sum, i) => sum + i.quantity, 0);
  const melody = products.length === 1 ? products[0].melody_name?.trim() : "";
  const customerName = order.customer_name.trim().replace(/\s+/g, " ") || "dragă client";
  let listeningNote =
    kind === "order_review"
      ? "Cum a fost momentul în care ai deschis coletul?"
      : "Ne bucurăm că ai ales să duci o bucățică din atelierul nostru mai departe.";
  if (kind === "order_review") {
    listeningNote = order.is_gift
      ? "Cum a fost să trimiți un cadou prin Cutiuța Magică?"
      : order.is_corporate
        ? "Cum a decurs pregătirea cadourilor pentru echipa ta?"
        : melody
          ? `Ai apucat să asculți „${melody}”? Suntem curioși ce ai simțit la prima rotire a manivelei.`
          : products.length === 1
            ? `Cum ți s-a părut „${products[0].product_name}” când ai deschis coletul?`
            : "Sperăm că deschiderea coletului ți-a adus un moment frumos.";
  } else if (order.is_gift) listeningNote = "Pregătim cu grijă surpriza pentru persoana dragă.";
  else if (order.is_corporate) listeningNote = "Pregătim cadourile conform ofertei acceptate.";
  else if (melody)
    listeningNote = `Ai ales „${melody}”. Sperăm ca primele note să îți aducă aceeași bucurie cu care pregătim cutiuța.`;
  else if (quantity > 1)
    listeningNote = `Pregătim cu grijă cele ${quantity} produse pe care le-ai ales.`;
  else if (products.length === 1)
    listeningNote = `Ne bucurăm că ai ales „${products[0].product_name}”.`;
  const total = (order.total_bani / 100).toLocaleString("ro-RO", {
    style: "currency",
    currency: order.currency,
  });
  const rendered = order.english
    ? {
        subject:
          {
            order_confirmation: "Order received",
            order_shipped: "Your parcel is on its way",
            order_review: "How was your experience?",
          }[kind] +
          " · " +
          order.order_number,
        text:
          "Hello " +
          customerName +
          ",\n\n" +
          {
            order_confirmation:
              "Thank you for choosing Cutiuța Magică. We have received your order and will email you when the carrier collects your parcel.",
            order_shipped:
              order.locker_name || order.shipping_option_requested === "easybox"
                ? "The carrier has collected your parcel and will send pickup instructions when it reaches the locker."
                : "The carrier has collected your parcel for delivery to the selected address.",
            order_review:
              "The carrier confirmed delivery. If you have a moment, please tell us what went well and what we could improve by replying to this email.",
          }[kind],
      }
    : renderEmailTemplate(template, {
        customer_name: customerName,
        order_number: order.order_number,
        total,
        listening_note: listeningNote,
        delivery_note:
          order.shipping_option_requested === "easybox" || order.locker_name
            ? "La sosirea coletului în locker, curierul transmite instrucțiunile de ridicare la datele de contact ale destinatarului."
            : order.is_gift
              ? "Curierul va livra cadoul la adresa destinatarului."
              : "Coletul va ajunge la adresa aleasă.",
      });
  const key = {
    order_confirmation: "order-confirmation",
    order_shipped: "order-shipped",
    order_review: "order-review",
  }[kind];
  const gift = kind === "order_confirmation" ? await orderGift(env, orderId) : null;
  const content = customerOrderContent(
    kind,
    order,
    items,
    rendered.text,
    env.PUBLIC_SITE_URL,
    gift,
    kind === "order_review" ? null : await orderTrackingLink(env, orderId),
  );
  await sendEmail(env, {
    to: order.customer_email,
    channel: "orders",
    customerCorrespondence: true,
    subject: rendered.subject,
    ...content,
    idempotencyKey: `${key}/${orderId}`,
    entityType: kind === "order_confirmation" ? "order" : kind,
    entityId: orderId,
  });
  return "sent";
}

export function sendOrderConfirmation(env: CommerceEnv, orderId: string) {
  return sendCustomerOrderEmail(env, orderId, "order_confirmation");
}
export function sendOrderShippedNotification(env: CommerceEnv, orderId: string) {
  return sendCustomerOrderEmail(env, orderId, "order_shipped");
}
export function sendOrderReviewInvitation(env: CommerceEnv, orderId: string) {
  return sendCustomerOrderEmail(env, orderId, "order_review");
}

export async function sendOrderOwnerNotification(env: CommerceEnv, orderId: string): Promise<void> {
  const [settings, template, order, items] = await Promise.all([
    getEmailSettings(env.DB),
    getEmailTemplate(env.DB, "order_owner_notification"),
    env.DB.prepare(
      `SELECT o.order_number, c.code AS channel_code, c.name AS channel_name, c.channel_type, o.order_status, o.fulfillment_status, o.paid_bani, o.customer_name, o.customer_email, o.customer_phone_e164,
              o.customer_note, o.payment_method_requested, o.shipping_option_requested,
              o.payment_status, o.subtotal_bani, o.discount_bani, o.shipping_bani,
              o.total_bani, o.currency, a.line1, a.line2, a.city, a.county, a.postal_code,
              q.courier_name, q.locker_name, q.locker_id, q.delivery_estimate
       FROM orders o JOIN sales_channels c ON c.id=o.channel_id
       LEFT JOIN order_addresses a ON a.order_id = o.id AND a.address_type = 'shipping'
       LEFT JOIN shipping_quotes q ON q.id = o.shipping_quote_id
       WHERE o.id = ?1`,
    )
      .bind(orderId)
      .first<{
        order_number: string;
        channel_code: string;
        channel_name: string;
        channel_type: string;
        order_status: string;
        fulfillment_status: string;
        paid_bani: number;
        line2: string | null;
        customer_name: string;
        customer_email: string | null;
        customer_phone_e164: string | null;
        customer_note: string | null;
        payment_method_requested: string;
        shipping_option_requested: string;
        payment_status: string;
        subtotal_bani: number;
        discount_bani: number;
        shipping_bani: number;
        total_bani: number;
        currency: string;
        line1: string | null;
        city: string | null;
        county: string | null;
        postal_code: string | null;
        courier_name: string | null;
        locker_name: string | null;
        locker_id: string | null;
        delivery_estimate: string | null;
      }>(),
    env.DB.prepare(
      `SELECT product_name, variant_name, melody_name, quantity, line_total_bani
       FROM order_items WHERE order_id = ?1 ORDER BY created_at, id`,
    )
      .bind(orderId)
      .all<{
        product_name: string;
        variant_name: string | null;
        melody_name: string | null;
        quantity: number;
        line_total_bani: number;
      }>(),
  ]);
  if (!order) throw new Error("Comanda pentru notificarea internă nu a fost găsită.");
  if (!template?.enabled || order.order_status === "cancelled") return;
  const marketplace = order.channel_type === "marketplace";
  if (
    marketplace &&
    !["unfulfilled", "reserved", "picking", "packed"].includes(order.fulfillment_status)
  )
    return;
  if (
    !marketplace &&
    order.payment_method_requested === "card" &&
    (order.payment_status !== "paid" || order.paid_bani !== order.total_bani)
  )
    return;
  const source = order.channel_code === "website" ? "Magazin online" : order.channel_name;
  const money = (bani: number) =>
    (bani / 100).toLocaleString("ro-RO", { style: "currency", currency: order.currency });
  const itemLines = items.results.map(
    (item) =>
      `• ${item.quantity} × ${item.product_name}${item.variant_name ? ` — ${item.variant_name}` : ""}${item.melody_name ? ` (${item.melody_name})` : ""}: ${money(item.line_total_bani)}`,
  );
  const address = [order.line1, order.line2, order.city, order.county, order.postal_code]
    .filter(Boolean)
    .join(", ");
  const paymentLabels: Record<string, string> = {
    cash_on_delivery: "Ramburs",
    card: "Card",
    bank_transfer: "Transfer bancar",
  };
  const paymentStates: Record<string, string> = {
    unpaid: "Neachitată",
    authorized: "Autorizată",
    paid: "Achitată",
    failed: "Eșuată",
    refunded: "Rambursată",
    partially_refunded: "Rambursată parțial",
  };
  const shippingLabels: Record<string, string> = {
    home_delivery: "La adresă",
    easybox: "La locker",
    manual_confirmation: "De confirmat",
  };
  const sections = [
    { title: "Produse comandate", lines: itemLines },
    {
      title: "Sumar financiar",
      lines: [
        `Subtotal: ${money(order.subtotal_bani)}`,
        ...(order.discount_bani > 0 ? [`Reducere: −${money(order.discount_bani)}`] : []),
        `Livrare: ${money(order.shipping_bani)}`,
        `Total: ${money(order.total_bani)}`,
        `Plată: ${order.channel_code === "trendyol" ? "Gestionată de Trendyol" : (paymentLabels[order.payment_method_requested] ?? order.payment_method_requested)}`,
        `Stare plată: ${paymentStates[order.payment_status] ?? order.payment_status}`,
      ],
    },
    {
      title: "Client",
      lines: [
        order.customer_name,
        `Telefon: ${order.customer_phone_e164 || "—"}`,
        `E-mail: ${order.customer_email || "—"}`,
      ],
    },
    {
      title: "Livrare",
      lines: [
        shippingLabels[order.shipping_option_requested] ?? order.shipping_option_requested,
        `Adresă: ${address || "de confirmat"}`,
        ...(order.courier_name ? [`Curier: ${order.courier_name}`] : []),
        ...(order.locker_id
          ? [
              `Punct de ridicare: ${[order.locker_name, order.locker_id].filter(Boolean).join(" · ")}`,
            ]
          : []),
        ...(order.delivery_estimate ? [`Estimare curier: ${order.delivery_estimate}`] : []),
      ],
    },
    ...(order.customer_note ? [{ title: "Observații client", lines: [order.customer_note] }] : []),
  ];
  const url = new URL("/admin/orders", env.PUBLIC_SITE_URL);
  url.searchParams.set("orderId", orderId);
  const values = {
    order_number: order.order_number,
    total: money(order.total_bani),
    details: sections.map((section) => [section.title, ...section.lines].join("\n")).join("\n\n"),
  };
  const rendered = renderEmailTemplate(template, values);
  const sectionsHtml = sections
    .map(
      (section) =>
        `<h2 style="margin:22px 0 6px;font-size:17px;color:#684626">${escapeEmailHtml(section.title)}</h2><p style="margin:0">${section.lines.map(escapeEmailHtml).join("<br>")}</p>`,
    )
    .join("");
  const htmlBody = template.textTemplate
    .split(/({{\s*details\s*}})/)
    .map((part) =>
      /^{{\s*details\s*}}$/.test(part)
        ? sectionsHtml
        : escapeEmailHtml(
            renderEmailTemplate({ ...template, textTemplate: part }, values).text,
          ).replaceAll("\n", "<br>"),
    )
    .join("");
  await sendEmail(env, {
    to: settings.orderNotificationEmail,
    channel: "orders",
    subject: `[${source}] ${rendered.subject}`,
    idempotencyKey: `order-owner-notification/${orderId}`,
    entityType: "order_internal_notification",
    entityId: orderId,
    text: [
      source,
      `Comandă nouă ${order.order_number}`,
      rendered.text,
      `Deschide comanda în panoul intern Cutiuța Magică: ${url.href}`,
    ].join("\n\n"),
    html: `<div lang="ro" style="max-width:600px;margin:auto;font:15px/1.55 Arial,sans-serif;color:#30251e">
      <div style="background:#382a22;color:#fff4df;padding:20px 24px"><strong>${escapeEmailHtml(source)}</strong>
      <h1 style="font-size:23px;margin:6px 0">Comandă nouă ${escapeEmailHtml(order.order_number)}</h1></div>
      <div style="padding:0 24px 24px">${htmlBody}<p style="margin-top:24px"><a style="color:#604023" href="${escapeEmailHtml(url.href)}">Deschide comanda în panoul intern</a></p></div></div>`,
  });
}

export async function sendReturnOwnerNotification(
  env: CommerceEnv,
  returnId: string,
): Promise<void> {
  const [settings, template, row] = await Promise.all([
    getEmailSettings(env.DB),
    getEmailTemplate(env.DB, "return_owner_notification"),
    env.DB.prepare(
      `SELECT rr.return_number,rr.request_type,rr.customer_name,o.order_number
      FROM return_requests rr JOIN orders o ON o.id=rr.order_id WHERE rr.id=?1`,
    )
      .bind(returnId)
      .first<{
        return_number: string;
        request_type: string;
        customer_name: string;
        order_number: string;
      }>(),
  ]);
  if (!row || !template?.enabled) return;
  const rendered = renderEmailTemplate(template, {
    return_number: row.return_number,
    order_number: row.order_number,
    request_type: row.request_type,
    customer_name: row.customer_name,
  });
  await sendEmail(env, {
    to: settings.orderNotificationEmail,
    channel: "returns",
    subject: rendered.subject,
    idempotencyKey: `return-owner-notification/${returnId}`,
    entityType: "return_internal_notification",
    entityId: returnId,
    text: rendered.text,
    html: emailTextToHtml(rendered.text),
  });
}

export async function sendReferralInvitation(
  env: CommerceEnv,
  input: {
    orderId: string;
    email: string;
    code: string;
    expiresAt: string;
    friendRewardBani: number;
    advocateRewardBani: number;
    advocateRewardStars?: number;
  },
): Promise<void> {
  const settings = await getEmailSettings(env.DB);
  if (!settings.customerEmailsEnabled) return;
  const friendReward = (input.friendRewardBani / 100).toLocaleString("ro-RO", {
    style: "currency",
    currency: "RON",
  });
  const advocateReward = (input.advocateRewardBani / 100).toLocaleString("ro-RO", {
    style: "currency",
    currency: "RON",
  });
  const text = [
    "Ai făcut pe cineva fericit? ✨",
    "",
    input.advocateRewardStars
      ? `Oferă unui prieten ${friendReward}. După prima lui comandă eligibilă livrată, primești ${input.advocateRewardStars} de stele în Magic Rewards.`
      : `Oferă unui prieten ${friendReward} și primești și tu ${advocateReward} pentru următoarea poveste.`,
    "",
    `Codul tău de recomandare: ${input.code}`,
    `Valabil până la ${new Date(input.expiresAt).toLocaleDateString("ro-RO")}.`,
    "",
    "Recompensa ta se activează după ce comanda prietenului este livrată.",
    `${env.PUBLIC_SITE_URL}/produse`,
  ].join("\n");
  await sendEmail(env, {
    to: input.email,
    channel: "orders",
    subject: "Ai făcut pe cineva fericit? ✨",
    idempotencyKey: `referral-invitation/${input.orderId}`,
    entityType: "referral_invitation",
    entityId: input.orderId,
    text,
    html: emailTextToHtml(text),
  });
}

export async function sendReferralReward(
  env: CommerceEnv,
  input: { orderId: string; email: string; code: string | null; valueBani: number; stars?: number },
): Promise<void> {
  const settings = await getEmailSettings(env.DB);
  if (!settings.customerEmailsEnabled) return;
  const value = (input.valueBani / 100).toLocaleString("ro-RO", {
    style: "currency",
    currency: "RON",
  });
  const text = [
    "Povestea recomandată de tine a ajuns cu bine ✨",
    "",
    ...(input.stars
      ? [
          `Recomandarea ta a adunat ${input.stars} de stele în Magic Rewards. Îți mulțumim că ai dus povestea mai departe.`,
          "Le găsești în contul asociat acestei adrese de e-mail. Dacă nu ai încă un cont, creează-l cu aceeași adresă: recomandarea confirmată te așteaptă acolo.",
          `${env.PUBLIC_SITE_URL}/cont`,
        ]
      : [`Ai primit ${value} pentru următoarea ta cutiuță.`, `Codul tău personal: ${input.code}`]),
    "",
    `${env.PUBLIC_SITE_URL}/produse`,
  ].join("\n");
  await sendEmail(env, {
    to: input.email,
    channel: "orders",
    subject: input.stars
      ? `${input.stars} de stele pentru o poveste dusă mai departe`
      : `Cadoul tău de recomandare: ${value}`,
    idempotencyKey: `referral-reward/${input.orderId}`,
    entityType: "referral_reward",
    entityId: input.orderId,
    text,
    html: emailTextToHtml(text),
  });
}

export async function sendReturnAcknowledgement(
  env: CommerceEnv,
  input: {
    returnId: string;
    returnNumber: string;
    customerName: string;
    email: string;
    receipt: string;
  },
): Promise<void> {
  const [settings, template] = await Promise.all([
    getEmailSettings(env.DB),
    getEmailTemplate(env.DB, "return_acknowledgement"),
  ]);
  if (!settings.customerEmailsEnabled || !template?.enabled) return;
  const rendered = renderEmailTemplate(
    { ...template, textTemplate: template.textTemplate.replaceAll("\\n", "\n") },
    {
      customer_name: input.customerName,
      return_number: input.returnNumber,
    },
  );
  const text = [rendered.text, input.receipt].join("\n\n");
  await sendEmail(env, {
    to: input.email,
    channel: "returns",
    subject: rendered.subject,
    idempotencyKey: `return-ack/${input.returnId}`,
    entityType: "return",
    entityId: input.returnId,
    text,
    html: emailTextToHtml(text),
  });
}

export async function sendReturnAcknowledgementForId(
  env: CommerceEnv,
  returnId: string,
): Promise<void> {
  const row = await env.DB.prepare(
    `SELECT r.return_number,r.customer_name,r.customer_email,r.request_type,r.reason,r.details,r.submitted_at,o.order_number FROM return_requests r JOIN orders o ON o.id=r.order_id WHERE r.id=?1`,
  )
    .bind(returnId)
    .first<{
      order_number: string;
      submitted_at: string;
      request_type: string;
      reason: string;
      details: string | null;
      return_number: string;
      customer_name: string;
      customer_email: string;
    }>();
  if (!row) throw new Error("Cererea de retur nu a fost găsită.");
  await sendReturnAcknowledgement(env, {
    returnId,
    returnNumber: row.return_number,
    customerName: row.customer_name,
    email: row.customer_email,
    receipt: [
      row.request_type === "withdrawal"
        ? "Declarație de retragere din contract"
        : "Cerere de retur",
      `Comandă: ${row.order_number}`,
      `Solicitant: ${row.customer_name}`,
      `Confirmare la: ${row.customer_email}`,
      `Înregistrată la: ${new Intl.DateTimeFormat("ro-RO", { dateStyle: "long", timeStyle: "long", timeZone: "Europe/Bucharest" }).format(new Date(row.submitted_at))}`,
      row.reason,
      row.details,
    ]
      .filter(Boolean)
      .join("\n"),
  });
}
