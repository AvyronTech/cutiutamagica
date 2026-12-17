import { carrierDeliverySql, invoiceOrderOpenSql } from "./invoice-eligibility";
import { sendEmail } from "../integrations/resend";
import { invoiceForOrder, officialOblioLink } from "./fiscal-pdf";
import { PHONE_DISPLAY } from "@/lib/whatsapp";
import { getEmailSettings } from "./email-center";
import { emailTextToHtml, escapeEmailHtml } from "./email-center";
import type { CommerceEnv } from "../integrations/provider-runtime";
/** The existing invoice operation creates the document. Gift Mode only delivers it to its buyer. */
export async function deliverGiftInvoice(env: CommerceEnv, orderId: string) {
  const gift = await env.DB.prepare(
    `SELECT g.order_id FROM order_gifts g JOIN orders o ON o.id=g.order_id WHERE g.order_id=?1 AND g.invoice_delivery_status='pending' AND ${invoiceOrderOpenSql()} AND ${carrierDeliverySql()}`,
  )
    .bind(orderId)
    .first();
  if (!gift || !(await getEmailSettings(env.DB)).customerEmailsEnabled) return;
  const invoice = await invoiceForOrder(env.DB, orderId);
  if (!invoice) return;
  const claim = await env.DB.prepare(
    "UPDATE order_gifts SET invoice_delivery_status='sending',invoice_claimed_at=?2 WHERE order_id=?1 AND invoice_delivery_status='pending' RETURNING order_id",
  )
    .bind(orderId, new Date().toISOString())
    .first();
  if (!claim) return;
  try {
    const row = await env.DB.prepare(
      "SELECT i.customer_snapshot_json,o.order_number FROM invoices i JOIN orders o ON o.id=i.order_id WHERE i.id=?1 AND o.channel_id='channel_website' AND o.order_status!='cancelled'",
    )
      .bind(invoice.id)
      .first<{ customer_snapshot_json: string; order_number: string }>();
    const buyer = row ? (JSON.parse(row.customer_snapshot_json) as { email?: string }) : null;
    if (!buyer?.email) throw Error("Missing invoice buyer");
    const url = await officialOblioLink(env, invoice);
    const text = `Bună,\n\nÎți mulțumim că ai ales să dăruiești o melodie. Factura ${invoice.invoice_number}, pentru comanda ${row!.order_number}, este pregătită pentru tine:\n${url.href}\n\nDocumentul fiscal este destinat cumpărătorului și nu este introdus în coletul cadou.\n\nCu drag,\nEchipa Cutiuța Magică\ncontact@cutiutamagica.eu · ${PHONE_DISPLAY}`;
    await sendEmail(env, {
      to: buyer.email,
      subject: `Factura comenzii tale cadou · ${row!.order_number}`,
      text,
      html: emailTextToHtml(text).replace(
        escapeEmailHtml(url.href),
        `<a href="${escapeEmailHtml(url.href)}" style="display:inline-block;padding:12px 18px;border-radius:20px;background:#d3ad68;color:#31251b;text-decoration:none">Deschide factura ${escapeEmailHtml(invoice.invoice_number)}</a>`,
      ),
      channel: "orders",
      customerCorrespondence: true,
      idempotencyKey: "gift-invoice/" + invoice.id,
      entityType: "invoice",
      entityId: invoice.id,
    });
    await env.DB.prepare(
      "UPDATE order_gifts SET invoice_delivery_status='sent',invoice_sent_at=?1 WHERE order_id=?2",
    )
      .bind(new Date().toISOString(), orderId)
      .run();
  } catch {
    // Never resend an uncertain delivery automatically. Provider log and admin notification allow reconciliation.
    await env.DB.batch([
      env.DB.prepare(
        "UPDATE order_gifts SET invoice_delivery_status='needs_review' WHERE order_id=?1",
      ).bind(orderId),
      env.DB.prepare(
        "INSERT OR IGNORE INTO admin_notifications(id,notification_type,severity,title,message,deduplication_key,action_url) VALUES(?1,'order','warning','Factura cadoului necesită verificare','Verifică livrarea documentului fiscal către cumpărător înainte de retrimitere.',?1,?2)",
      ).bind("gift-invoice-" + invoice.id, "/admin/comenzi?orderId=" + orderId),
    ]);
  }
}
export async function deliverPendingGiftInvoices(env: CommerceEnv) {
  if (!(await getEmailSettings(env.DB)).customerEmailsEnabled) return;
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE order_gifts SET invoice_delivery_status='needs_review' WHERE invoice_delivery_status='sending' AND datetime(invoice_claimed_at)<datetime('now','-30 minutes')",
    ),
    env.DB.prepare(
      "INSERT OR IGNORE INTO admin_notifications(id,notification_type,severity,title,message,deduplication_key,action_url) SELECT 'gift-delivery-'||order_id,'order','warning','Verifică factura cadoului','Livrarea documentului fiscal necesită reconciliere înainte de retrimitere.','gift-delivery-'||order_id,'/admin/comenzi?orderId='||order_id FROM order_gifts WHERE invoice_delivery_status='needs_review'",
    ),
  ]);

  const rows = await env.DB.prepare(
    "SELECT g.order_id FROM order_gifts g WHERE g.invoice_delivery_status='pending' AND EXISTS(SELECT 1 FROM orders o WHERE o.id=g.order_id AND o.fulfillment_status='delivered' AND o.order_status!='cancelled') AND EXISTS(SELECT 1 FROM invoices i WHERE i.order_id=g.order_id AND i.invoice_type='invoice' AND i.status IN('issued','paid')) ORDER BY g.created_at LIMIT 20",
  ).all<{ order_id: string }>();
  for (const row of rows.results) await deliverGiftInvoice(env, row.order_id);
}
