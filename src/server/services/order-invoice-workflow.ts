import { checkoutSettingsSchema } from "@/lib/checkout-settings";
import { PHONE_DISPLAY } from "@/lib/whatsapp";
import { sendEmail } from "../integrations/resend";
import { readOblioSpvStatus } from "../integrations/oblio";
import { ProviderError, type CommerceEnv } from "../integrations/provider-runtime";
import { issueInvoiceForOrder } from "./commerce-operations.service";
import { emailTextToHtml, escapeEmailHtml, getEmailSettings } from "./email-center";
import { invoiceForOrder, officialOblioLink } from "./fiscal-pdf";

// A real payment or delivery is required for the website. Marketplace rules use their
// separately verified, imported order snapshot and explicit upload authorization.
const candidates = `SELECT o.id,
  CASE WHEN o.channel_id!='channel_website' THEN 'marketplace_order'
    WHEN o.payment_method_requested='card' THEN 'payment' ELSE 'delivery' END AS trigger_event
  FROM orders o CROSS JOIN invoice_workflow_settings cfg
  WHERE o.order_status NOT IN ('cancelled','draft') AND o.fulfillment_status!='returned'
    AND o.refunded_bani=0 AND o.currency='RON' AND o.total_bani>0
    AND NOT EXISTS(SELECT 1 FROM order_tags WHERE order_id=o.id AND tag IN ('delivery_refused','studio_payment_unconfirmed'))
    AND NOT EXISTS(SELECT 1 FROM delivery_failures WHERE order_id=o.id AND status!='resolved')
    AND NOT EXISTS(SELECT 1 FROM invoices WHERE order_id=o.id AND invoice_type='invoice')
    AND (
      (o.channel_id='channel_website' AND (
        (o.payment_method_requested='card' AND o.payment_status='paid' AND o.paid_bani=o.total_bani
          AND EXISTS(SELECT 1 FROM payment_attempts p WHERE p.order_id=o.id AND p.status='captured'
            AND p.provider IN('stripe','netopia','revolut_pay') AND p.amount_bani=o.total_bani
            AND julianday(p.updated_at)>=julianday(cfg.enabled_at)))
        OR (o.payment_method_requested='cash_on_delivery' AND o.fulfillment_status='delivered'
          AND julianday(o.completed_at)>=julianday(cfg.enabled_at))))
      OR (o.channel_id IN ('channel_emag','channel_trendyol') AND julianday(o.placed_at)>=julianday(cfg.enabled_at)
        AND EXISTS(SELECT 1 FROM marketplace_invoice_settings s WHERE 'channel_'||s.provider=o.channel_id AND s.enabled_at IS NOT NULL)
        AND ((o.channel_id='channel_trendyol' AND EXISTS(SELECT 1 FROM marketplace_order_sources s WHERE s.order_id=o.id AND s.review_code IS NULL)
          AND NOT EXISTS(SELECT 1 FROM marketplace_packages p WHERE p.order_id=o.id AND (p.status IN('Awaiting','Returned','UnDelivered','Cancelled','Canceled') OR NULLIF(p.invoice_number,'') IS NOT NULL)))
        OR (o.channel_id='channel_emag' AND EXISTS(SELECT 1 FROM emag_order_sources s WHERE s.order_id=o.id AND s.review_code IS NULL AND s.status IN(1,2,3,4) AND s.existing_invoice=0))))
    )`;

export async function registerInvoiceCandidates(db: D1Database, orderId?: string) {
  const query = `INSERT OR IGNORE INTO order_invoice_workflows(order_id,trigger_event)
    ${candidates} AND NOT EXISTS(SELECT 1 FROM order_invoice_workflows w WHERE w.order_id=o.id)${orderId ? " AND o.id=?1" : ""} ORDER BY o.placed_at LIMIT 12`;
  await (orderId ? db.prepare(query).bind(orderId) : db.prepare(query)).run();
  // Already-issued website invoices (e.g. migrated COD orders) are delivered electronically
  // after confirmed delivery, without issuing any second document.
  const existing = `INSERT OR IGNORE INTO order_invoice_workflows(order_id,trigger_event,status,invoice_id)
    SELECT o.id,'delivery','issued',i.id FROM orders o JOIN invoices i ON i.order_id=o.id CROSS JOIN invoice_workflow_settings cfg
    WHERE o.channel_id='channel_website' AND o.order_status='completed' AND o.fulfillment_status='delivered'
      AND o.refunded_bani=0 AND julianday(o.completed_at)>=julianday(cfg.enabled_at)
      AND i.invoice_type='invoice' AND i.external_provider='oblio' AND i.status IN('issued','paid')
      AND NOT EXISTS(SELECT 1 FROM delivery_failures f WHERE f.order_id=o.id AND f.status!='resolved')
      AND NOT EXISTS(SELECT 1 FROM order_invoice_workflows w WHERE w.order_id=o.id)${orderId ? " AND o.id=?1" : ""}
    ORDER BY o.completed_at LIMIT 12`;
  await (orderId ? db.prepare(existing).bind(orderId) : db.prepare(existing)).run();
  // This error is raised before a provider operation is claimed. Resume only once the real billing address exists.
  await db
    .prepare(
      `UPDATE order_invoice_workflows SET status='pending',error_code=NULL WHERE status='review'
    AND error_code='WORKSHOP_BILLING_ADDRESS_REQUIRED' AND EXISTS(SELECT 1 FROM order_addresses a
      WHERE a.order_id=order_invoice_workflows.order_id AND a.address_type='billing' AND trim(a.line1)!='' AND trim(a.city)!='')`,
    )
    .run();
}

export async function enqueueAutomaticInvoices(env: CommerceEnv, orderId?: string) {
  if (env.APP_ENV !== "production") return;
  await registerInvoiceCandidates(env.DB, orderId);
  const query = `SELECT order_id FROM order_invoice_workflows WHERE status='pending'${orderId ? " AND order_id=?1" : ""} ORDER BY created_at LIMIT 5`;
  const rows = await (orderId ? env.DB.prepare(query).bind(orderId) : env.DB.prepare(query)).all<{
    order_id: string;
  }>();
  if (orderId) await deliverAutomaticInvoiceEmail(env, orderId);
  if (rows.results.length)
    await env.COMMERCE_EVENTS.sendBatch(
      rows.results.map((row) => ({
        body: { version: 7, type: "invoice.automatic", orderId: row.order_id },
      })),
    );
}

async function notifyFiscalReview(db: D1Database, orderId: string, reason: string, kind = "issue") {
  const id = `invoice-workflow/${kind}/${orderId}`;
  await db
    .prepare(
      `INSERT OR IGNORE INTO admin_notifications(id,notification_type,severity,title,message,entity_type,entity_id,deduplication_key,action_url)
    VALUES(?1,'integration','warning','Facturare: verificare necesară',?2,'order',?3,?1,'/admin/orders?orderId='||?3)`,
    )
    .bind(id, reason, orderId)
    .run();
}

export async function processAutomaticInvoice(env: CommerceEnv, orderId: string) {
  if (env.APP_ENV !== "production") return;
  const job = await env.DB.prepare(
    `UPDATE order_invoice_workflows SET status='processing',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
    WHERE order_id=?1 AND status='pending' RETURNING trigger_event`,
  )
    .bind(orderId)
    .first<{ trigger_event: string }>();
  if (!job) return;
  try {
    const existing = await invoiceForOrder(env.DB, orderId);
    if (!existing && !(await env.DB.prepare(`${candidates} AND o.id=?1`).bind(orderId).first())) {
      await env.DB.prepare(
        "UPDATE order_invoice_workflows SET status='closed',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE order_id=?1",
      )
        .bind(orderId)
        .run();
      return;
    }
    const result =
      existing ??
      (await issueInvoiceForOrder(env, orderId, { id: null, email: "Facturare automată" }));
    const invoiceId = "invoiceId" in result ? result.invoiceId : result.id;
    await env.DB.prepare(
      `UPDATE order_invoice_workflows SET status='issued',invoice_id=?2,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE order_id=?1 AND status='processing'`,
    )
      .bind(orderId, invoiceId)
      .run();
    if (job.trigger_event === "marketplace_order" && existing) {
      const { queueMarketplaceInvoice } = await import("./marketplace-invoices");
      await queueMarketplaceInvoice(env, orderId);
    } else if (job.trigger_event !== "marketplace_order")
      await deliverAutomaticInvoiceEmail(env, orderId);
  } catch (error) {
    const code = error instanceof ProviderError ? error.code : "INVOICE_WORKFLOW_ERROR";
    if (code === "OBLIO_ISSUE_BUSY") {
      await env.DB.prepare(
        "UPDATE order_invoice_workflows SET status='pending' WHERE order_id=?1 AND status='processing'",
      )
        .bind(orderId)
        .run();
      return;
    }
    // Uncertain provider writes are never repeated by the scheduler. Existing invoices
    // and provider operation records are used for explicit reconciliation.
    await env.DB.prepare(
      `UPDATE order_invoice_workflows SET status='review',error_code=?2,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE order_id=?1 AND status='processing'`,
    )
      .bind(orderId, code)
      .run();
    await notifyFiscalReview(
      env.DB,
      orderId,
      `Verifică factura în Oblio și comanda înainte de reluare (${code}).`,
    );
  }
}

export async function deliverAutomaticInvoiceEmail(env: CommerceEnv, orderId: string) {
  const row = await env.DB.prepare(
    `SELECT o.order_number,o.customer_email,o.channel_id,o.order_status,o.fulfillment_status,
    EXISTS(SELECT 1 FROM order_gifts WHERE order_id=o.id) AS gift
    FROM orders o WHERE o.id=?1`,
  )
    .bind(orderId)
    .first<{
      order_number: string;
      customer_email: string | null;
      channel_id: string;
      order_status: string;
      fulfillment_status: string;
      gift: number;
    }>();
  if (!row) return;
  if (row.channel_id !== "channel_website" || row.gift || row.order_status === "cancelled") {
    await env.DB.prepare(
      "UPDATE order_invoice_workflows SET email_status='not_applicable' WHERE order_id=?1 AND email_status='pending'",
    )
      .bind(orderId)
      .run();
    return;
  }
  if (row.fulfillment_status !== "delivered") return;
  if (!row.customer_email) {
    await notifyFiscalReview(
      env.DB,
      orderId,
      "Completează e-mailul clientului pentru transmiterea facturii.",
      "email-address",
    );
    return;
  }
  if (!(await getEmailSettings(env.DB)).customerEmailsEnabled) return;
  const invoice = await invoiceForOrder(env.DB, orderId);
  if (!invoice) return;
  const claim = await env.DB.prepare(
    `UPDATE order_invoice_workflows SET email_status='sending',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE order_id=?1 AND status='issued' AND email_status='pending' RETURNING order_id`,
  )
    .bind(orderId)
    .first();
  if (!claim) return;
  try {
    const url = await officialOblioLink(env, invoice);
    const text = `Bună,\n\nÎți mulțumim pentru comanda ${row.order_number}! Factura ${invoice.invoice_number} este disponibilă aici:\n${url.href}\n\nSperăm ca melodia aleasă să îți aducă multe momente frumoase.\n\nCu drag,\nEchipa Cutiuța Magică\ncutiutamagica.eu · contact@cutiutamagica.eu · ${PHONE_DISPLAY}`;
    await sendEmail(env, {
      to: row.customer_email,
      subject: `Factura comenzii tale · ${row.order_number}`,
      text,
      html: emailTextToHtml(text).replace(
        escapeEmailHtml(url.href),
        `<a href="${escapeEmailHtml(url.href)}" style="display:inline-block;padding:12px 18px;border-radius:20px;background:#d3ad68;color:#31251b;text-decoration:none">Deschide factura ${escapeEmailHtml(invoice.invoice_number)}</a>`,
      ),
      channel: "orders",
      customerCorrespondence: true,
      idempotencyKey: `order-invoice/${invoice.id}`,
      entityType: "invoice",
      entityId: invoice.id,
    });
    await env.DB.prepare(
      "UPDATE order_invoice_workflows SET email_status='sent' WHERE order_id=?1 AND email_status='sending'",
    )
      .bind(orderId)
      .run();
  } catch {
    await env.DB.prepare(
      "UPDATE order_invoice_workflows SET email_status='review' WHERE order_id=?1 AND email_status='sending'",
    )
      .bind(orderId)
      .run();
    await notifyFiscalReview(
      env.DB,
      orderId,
      "Verifică livrarea electronică a facturii înainte de retrimitere.",
      "email",
    );
  }
}

export async function reconcileInvoiceWorkflows(env: CommerceEnv) {
  if (env.APP_ENV !== "production") return;
  // Recover an interrupted local operation only from an already persisted fiscal document.
  await env.DB.batch([
    env.DB
      .prepare(`UPDATE order_invoice_workflows SET status='issued',invoice_id=(SELECT i.id FROM invoices i WHERE i.order_id=order_invoice_workflows.order_id AND i.invoice_type='invoice' AND i.status IN('issued','paid') LIMIT 1),error_code=NULL
      WHERE status IN('processing','review') AND EXISTS(SELECT 1 FROM invoices i WHERE i.order_id=order_invoice_workflows.order_id AND i.invoice_type='invoice' AND i.status IN('issued','paid'))`),
    env.DB.prepare(
      `UPDATE order_invoice_workflows SET status='review',error_code='OBLIO_RECONCILIATION_REQUIRED' WHERE status='processing' AND datetime(updated_at)<datetime('now','-15 minutes')`,
    ),
    env.DB.prepare(
      `UPDATE order_invoice_workflows SET email_status='review' WHERE email_status='sending' AND datetime(updated_at)<datetime('now','-15 minutes')`,
    ),
  ]);
  const tasks = await env.DB.prepare(
    `SELECT w.order_id FROM order_invoice_workflows w JOIN orders o ON o.id=w.order_id WHERE w.status='issued' AND w.email_status='pending' AND (o.fulfillment_status='delivered' OR o.channel_id!='channel_website' OR o.order_status='cancelled') ORDER BY w.updated_at LIMIT 5`,
  ).all<{ order_id: string }>();
  for (const task of tasks.results) await deliverAutomaticInvoiceEmail(env, task.order_id);
  const review = await env.DB.prepare(
    `SELECT order_id,error_code FROM order_invoice_workflows WHERE status='review' AND NOT EXISTS(SELECT 1 FROM admin_notifications WHERE id='invoice-workflow/issue/'||order_id) LIMIT 5`,
  ).all<{ order_id: string; error_code: string }>();
  for (const task of review.results)
    await notifyFiscalReview(
      env.DB,
      task.order_id,
      `Verificare fiscală necesară (${task.error_code}).`,
    );
  const pending = await env.DB.prepare(
    `SELECT w.order_id,i.invoice_number,l.tax_id,s.prefix,i.issued_at
    FROM order_invoice_workflows w JOIN invoices i ON i.id=w.invoice_id JOIN invoice_series s ON s.id=i.series_id
    JOIN legal_entities l ON l.id='legal_entity_main' WHERE w.status='issued' AND w.spv_status IN('pending','processing','review')
    AND (w.spv_checked_at IS NULL OR datetime(w.spv_checked_at)<datetime('now','-24 hours'))
    ORDER BY COALESCE(w.spv_checked_at,'') LIMIT 3`,
  ).all<{
    order_id: string;
    invoice_number: string;
    tax_id: string;
    prefix: string;
    issued_at: string;
  }>();
  if (!pending.results.length) return;
  const setting = await env.DB.prepare(
    "SELECT value_json FROM operational_settings WHERE key='commerce.checkout'",
  ).first<{ value_json: string }>();
  const config = checkoutSettingsSchema.parse(setting ? JSON.parse(setting.value_json) : {});
  if (!config.oblioEmail) return;
  for (const invoice of pending.results) {
    const number = invoice.invoice_number.slice(invoice.prefix.length + 1);
    try {
      const code = await readOblioSpvStatus(env, {
        accountEmail: config.oblioEmail,
        taxId: invoice.tax_id,
        series: invoice.prefix,
        number,
      });
      const overdue = Date.now() - Date.parse(invoice.issued_at) >= 4 * 86_400_000;
      const status =
        code === 1
          ? "accepted"
          : code === 0
            ? "processing"
            : code === 2 || overdue
              ? "review"
              : "pending";
      await env.DB.prepare(
        "UPDATE order_invoice_workflows SET spv_status=?2,spv_checked_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE order_id=?1",
      )
        .bind(invoice.order_id, status)
        .run();
      if (status === "review")
        await notifyFiscalReview(
          env.DB,
          invoice.order_id,
          "Oblio nu confirmă încă transmiterea în SPV. Verifică documentul și termenul legal.",
          "spv",
        );
    } catch {
      await env.DB.prepare(
        "UPDATE order_invoice_workflows SET spv_checked_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE order_id=?1",
      )
        .bind(invoice.order_id)
        .run();
      await notifyFiscalReview(
        env.DB,
        invoice.order_id,
        "Statusul SPV nu a putut fi verificat în Oblio.",
        "spv",
      );
    }
  }
}
