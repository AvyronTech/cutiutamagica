import { oblioProductIdentity } from "./oblio-product-identity";
import { checkoutSettingsSchema } from "@/lib/checkout-settings";
import {
  emitOblioNotice,
  readOblioInvoiceLink,
  type OblioNoticeInput,
} from "../integrations/oblio";
import { ProviderError, type CommerceEnv } from "../integrations/provider-runtime";
import { safeOblioPdfUrl } from "./fiscal-pdf";

// Register for a genuine dispatch label, before handover. Existing fiscal documents,
// marketplace orders and historical shipments do not create another transport document.
const candidates = `SELECT o.id FROM orders o CROSS JOIN dispatch_notice_settings cfg
  WHERE o.channel_id='channel_website' AND o.order_status IN('pending','confirmed','processing')
    AND o.fulfillment_status NOT IN('delivered','returned') AND o.currency='RON' AND o.total_bani>0
    AND o.payment_method_requested='cash_on_delivery' AND o.payment_status='unpaid' AND o.paid_bani=0
    AND NOT EXISTS(SELECT 1 FROM invoices i WHERE i.order_id=o.id AND i.invoice_type='invoice' AND i.status NOT IN('cancelled','error'))
    AND NOT EXISTS(SELECT 1 FROM delivery_failures f WHERE f.order_id=o.id AND f.status!='resolved')
    AND NOT EXISTS(SELECT 1 FROM order_tags t WHERE t.order_id=o.id AND t.tag IN('delivery_refused','studio_payment_unconfirmed','shipping_quote_required'))
    AND EXISTS(SELECT 1 FROM shipments s WHERE s.order_id=o.id AND s.awb IS NOT NULL AND s.status IN('label_created','picked_up','in_transit') AND julianday(s.created_at)>=julianday(cfg.enabled_at))`;

export async function registerDispatchNotices(db: D1Database, orderId?: string) {
  const query = `INSERT OR IGNORE INTO order_dispatch_notices(order_id) ${candidates}${orderId ? " AND o.id=?1" : ""}
    AND NOT EXISTS(SELECT 1 FROM order_dispatch_notices n WHERE n.order_id=o.id) ORDER BY o.placed_at LIMIT 8`;
  await (orderId ? db.prepare(query).bind(orderId) : db.prepare(query)).run();
}

async function providerSettings(db: D1Database) {
  const [settings, entity] = await db.batch<{
    value_json: string;
    tax_id: string;
    vat_status: string;
  }>([
    db.prepare("SELECT value_json FROM operational_settings WHERE key='commerce.checkout'"),
    db.prepare(
      "SELECT tax_id,vat_status FROM legal_entities WHERE id='legal_entity_main' AND status='verified'",
    ),
  ]);
  const config = checkoutSettingsSchema.parse(JSON.parse(settings.results[0]?.value_json || "{}"));
  const company = entity.results[0];
  if (
    config.invoiceProvider !== "oblio" ||
    !config.oblioEmail ||
    !company?.tax_id ||
    company.vat_status !== "non_vat_payer"
  )
    throw new ProviderError("Verifică firma și contul Oblio.", "OBLIO_NOTICE_SETUP", 409);
  return { accountEmail: config.oblioEmail, taxId: company.tax_id };
}

export async function processDispatchNotice(env: CommerceEnv, orderId: string) {
  if (env.APP_ENV !== "production") return;
  const claim = await env.DB.prepare(
    `UPDATE order_dispatch_notices SET status='processing',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
    WHERE order_id=?1 AND status='pending' AND NOT EXISTS(SELECT 1 FROM order_dispatch_notices WHERE status='processing') RETURNING order_id`,
  )
    .bind(orderId)
    .first();
  if (!claim) return;
  try {
    if (!(await env.DB.prepare(`${candidates} AND o.id=?1`).bind(orderId).first())) {
      await env.DB.prepare(
        "UPDATE order_dispatch_notices SET status='closed' WHERE order_id=?1 AND status='processing'",
      )
        .bind(orderId)
        .run();
      return;
    }
    const [order, items, settings] = await Promise.all([
      env.DB.prepare(
        `SELECT o.order_number,o.currency,o.total_bani,o.shipping_bani,o.customer_email,o.customer_phone_e164,
        a.full_name,a.phone_e164,s.awb,a.line1,a.line2,a.city,a.county,a.country_code,
        b.full_name AS billing_name,b.company_name,b.tax_id,b.line1 AS billing_street,b.line2 AS billing_line2,
        b.city AS billing_city,b.county AS billing_county,b.country_code AS billing_country
        FROM orders o JOIN order_addresses a ON a.order_id=o.id AND a.address_type='shipping'
        LEFT JOIN order_addresses b ON b.order_id=o.id AND b.address_type='billing'
        JOIN shipments s ON s.order_id=o.id AND s.awb IS NOT NULL AND s.status IN('label_created','picked_up','in_transit')
        WHERE o.id=?1 ORDER BY s.created_at DESC LIMIT 1`,
      )
        .bind(orderId)
        .first<Record<string, string | number | null>>(),
      env.DB.prepare(
        `SELECT product_name,sku,quantity,line_total_bani,tax_rate_bps,item_type,studio_configuration_id,personalization_json,
        (item_type='product' OR json_extract(personalization_json,'$.extraMagic.physical')=1) AS physical
        FROM order_items WHERE order_id=?1 ORDER BY created_at`,
      )
        .bind(orderId)
        .all<{
          product_name: string;
          sku: string;
          quantity: number;
          line_total_bani: number;
          tax_rate_bps: number;
          physical: number;
          item_type: string;
          studio_configuration_id: string | null;
          personalization_json: string | null;
        }>(),
      providerSettings(env.DB),
    ]);
    if (
      !order ||
      items.results.reduce(
        (total, row) => total + row.line_total_bani,
        Number(order.shipping_bani),
      ) !== Number(order.total_bani)
    )
      throw new ProviderError(
        "Verifică valoarea comenzii și adresa de livrare.",
        "NOTICE_ORDER_MISMATCH",
        409,
      );
    const val = (key: string) => String(order[key] ?? "").trim();
    const destination = [val("line1"), val("line2"), val("city"), val("county")]
      .filter(Boolean)
      .join(", ");
    if (!val("full_name") || !val("line1") || !val("city") || !val("awb"))
      throw new ProviderError(
        "Destinatarul sau AWB-ul este incomplet.",
        "NOTICE_DESTINATION_REQUIRED",
        409,
      );
    const physical = items.results.filter((line) => line.physical === 1);
    const lines: OblioNoticeInput["lines"] = physical.flatMap((line) => {
      const split = line.line_total_bani % line.quantity;
      const base = {
        ...oblioProductIdentity(line),
        vatRate: line.tax_rate_bps / 100,
        itemType: "product" as const,
      };
      const low = Math.floor(line.line_total_bani / line.quantity);
      return [
        { ...base, quantity: line.quantity - split, unitPrice: low / 100 },
        ...(split ? [{ ...base, quantity: split, unitPrice: (low + 1) / 100 }] : []),
      ];
    });
    if (!lines.length)
      throw new ProviderError("Comanda nu conține marfă.", "NOTICE_GOODS_REQUIRED", 409);
    const result = await emitOblioNotice(env, {
      ...settings,
      orderId,
      orderNumber: val("order_number"),
      series: "CMAV",
      currency: val("currency"),
      destination,
      awb: val("awb"),
      customer: {
        name: val("company_name") || val("billing_name") || val("full_name"),
        email: val("customer_email") || null,
        phone: val("customer_phone_e164") || val("phone_e164"),
        country: val("billing_country") || val("country_code"),
        county: val("billing_county") || val("county"),
        city: val("billing_city") || val("city"),
        address: val("billing_street")
          ? [val("billing_street"), val("billing_line2")].filter(Boolean).join(", ")
          : `Adresă de livrare: ${destination}`,
        companyTaxId: val("tax_id") || null,
      },
      lines,
    });
    await env.DB.batch([
      env.DB.prepare(
        `UPDATE order_dispatch_notices SET status='issued',number=?2,goods_bani=?3,issued_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE order_id=?1 AND status='processing'`,
      ).bind(
        orderId,
        result.number,
        physical.reduce((total, line) => total + line.line_total_bani, 0),
      ),
      env.DB.prepare(
        `INSERT INTO audit_log(id,actor_label,action,entity_type,entity_id,after_json) VALUES(?1,'Automatizare Oblio','notice.issue','order',?2,json_object('series','CMAV','number',?3))`,
      ).bind(crypto.randomUUID(), orderId, result.number),
    ]);
  } catch (error) {
    const code = error instanceof ProviderError ? error.code : "NOTICE_RECONCILIATION_REQUIRED";
    await env.DB.prepare(
      `UPDATE order_dispatch_notices SET status='review',error_code=?2,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE order_id=?1 AND status='processing'`,
    )
      .bind(orderId, code)
      .run();
  }
}

export async function runDispatchNotices(env: CommerceEnv, orderId?: string) {
  if (env.APP_ENV !== "production") return;
  await env.DB.prepare(
    `UPDATE order_dispatch_notices SET status='review',error_code='NOTICE_RECONCILIATION_REQUIRED' WHERE status='processing' AND datetime(updated_at)<datetime('now','-15 minutes')`,
  ).run();
  await registerDispatchNotices(env.DB, orderId);
  const query = `SELECT order_id FROM order_dispatch_notices WHERE status='pending'${orderId ? " AND order_id=?1" : ""} ORDER BY created_at LIMIT 2`;
  const tasks = await (orderId ? env.DB.prepare(query).bind(orderId) : env.DB.prepare(query)).all<{
    order_id: string;
  }>();
  for (const task of tasks.results) await processDispatchNotice(env, task.order_id);
  await env.DB.prepare(
    `INSERT OR IGNORE INTO admin_notifications(id,notification_type,severity,title,message,entity_type,entity_id,deduplication_key,action_url)
    SELECT 'notice-review/'||order_id,'integration','warning','Aviz: verificare necesară','Verifică avizul în Oblio înainte de predarea coletului și înainte de reemitere.','order',order_id,'notice-review/'||order_id,'/admin/orders?orderId='||order_id FROM order_dispatch_notices WHERE status='review' LIMIT 20`,
  ).run();
}

export async function getDispatchNoticePdf(env: CommerceEnv, orderId: string) {
  const notice = await env.DB.prepare(
    "SELECT series,number FROM order_dispatch_notices WHERE order_id=?1 AND status='issued'",
  )
    .bind(orderId)
    .first<{ series: string; number: string }>();
  if (!notice) throw new ProviderError("Avizul nu este emis.", "NOTICE_NOT_ISSUED", 404);
  const settings = await providerSettings(env.DB);
  return safeOblioPdfUrl(await readOblioInvoiceLink(env, { ...settings, ...notice }, "notice"))
    .href;
}
