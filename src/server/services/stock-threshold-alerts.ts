import {
  EmailDeliveryUncertainError,
  EmailQuotaDeferred,
  hasEmailTransport,
  sendEmail,
} from "@/server/integrations/resend";
import type { CommerceEnv } from "@/server/integrations/provider-runtime";
import { emailTextToHtml, getEmailSettings } from "./email-center";

const stock = `
  WITH quantities AS (
    SELECT v.variant_id,v.product_name,v.sku,SUM(v.available_quantity) AS available
    FROM v_inventory_available v
    JOIN stock_locations l ON l.id=v.location_id AND l.active=1
    JOIN product_variants pv ON pv.id=v.variant_id AND pv.status='active'
    JOIN products p ON p.id=v.product_id AND p.status='active' AND p.published_at IS NOT NULL
    WHERE v.inventory_policy='deny' AND p.storefront_state IN ('available','out_of_stock')
    GROUP BY v.variant_id,v.product_name,v.sku
  ), levels AS (
    SELECT *,CASE WHEN available<=3 THEN 2 WHEN available<=7 THEN 1 ELSE 0 END AS tier
    FROM quantities
  )
`;

export async function collectStockThresholdAlerts(db: D1Database) {
  await db.batch([
    db.prepare(`${stock}
      INSERT INTO admin_notifications(id,notification_type,severity,title,message,entity_type,entity_id,action_url)
      SELECT 'stock-'||lower(hex(randomblob(16))),'inventory',
        CASE WHEN l.tier=2 THEN 'critical' ELSE 'warning' END,
        CASE WHEN l.tier=2 THEN 'Stoc critic · prag 3 bucăți' ELSE 'Stoc redus · prag 7 bucăți' END,
        l.product_name||' ('||l.sku||') · '||l.available||' buc. disponibile',
        'inventory_stock_threshold',l.variant_id,'/admin/inventory'
      FROM levels l LEFT JOIN admin_stock_alert_state s ON s.variant_id=l.variant_id
      WHERE l.tier>COALESCE(s.tier,0)
    `),
    db.prepare(`INSERT OR IGNORE INTO notification_deliveries(id,notification_id,channel)
      SELECT n.id,n.id,'email' FROM admin_notifications n
      WHERE n.entity_type='inventory_stock_threshold'
        AND NOT EXISTS (SELECT 1 FROM notification_deliveries d WHERE d.id=n.id)`),
    db.prepare(`${stock}
      INSERT INTO admin_stock_alert_state(variant_id,tier) SELECT variant_id,tier FROM levels WHERE 1
      ON CONFLICT(variant_id) DO UPDATE SET tier=excluded.tier WHERE tier<>excluded.tier
    `),
  ]);
}

export async function processStockThresholdAlerts(env: CommerceEnv) {
  await collectStockThresholdAlerts(env.DB);
  const deliveries = await env.DB.prepare(
    `
    SELECT d.id,d.attempt_count AS attempts,n.title,n.message
    FROM notification_deliveries d JOIN admin_notifications n ON n.id=d.notification_id
    WHERE n.entity_type='inventory_stock_threshold' AND d.channel='email'
      AND d.status IN ('pending','queued')
      AND (d.next_attempt_at IS NULL OR d.next_attempt_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    ORDER BY n.created_at LIMIT 12
  `,
  ).all<{ id: string; attempts: number; title: string; message: string }>();
  if (!deliveries.results.length || !(await hasEmailTransport(env))) return;
  const settings = await getEmailSettings(env.DB);
  for (const delivery of deliveries.results) {
    const lease = new Date(Date.now() + 20 * 60_000).toISOString();
    const claimed = await env.DB.prepare(
      `
      UPDATE notification_deliveries SET status='queued',next_attempt_at=?2,
        updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
      WHERE id=?1 AND status IN ('pending','queued')
        AND (next_attempt_at IS NULL OR next_attempt_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    `,
    )
      .bind(delivery.id, lease)
      .run();
    if (!claimed.meta.changes) continue;

    let status: "sent" | "pending" | "failed" = "sent";
    let retryAt: string | null = null;
    let code: string | null = null;
    let attempts = delivery.attempts + 1;
    try {
      const link = new URL("/admin/inventory", env.PUBLIC_SITE_URL).href;
      const text = `${delivery.title}\n\n${delivery.message}\n\nVerifică stocurile și aprovizionarea: ${link}`;
      await sendEmail(env, {
        to: settings.orderNotificationEmail,
        subject: `[Cutiuța Magică] ${delivery.title} · ${delivery.message}`,
        html: emailTextToHtml(text),
        text,
        idempotencyKey: delivery.id,
        entityType: "inventory_stock_threshold",
        entityId: delivery.id,
      });
    } catch (error) {
      if (error instanceof EmailQuotaDeferred) {
        attempts--;
        status = "pending";
        retryAt = error.retryAt;
        code = "EMAIL_QUOTA_DEFERRED";
      } else if (error instanceof EmailDeliveryUncertainError) {
        status = "failed";
        code = "EMAIL_DELIVERY_UNCERTAIN";
      } else {
        status = attempts < 4 ? "pending" : "failed";
        retryAt = status === "pending" ? new Date(Date.now() + 60 * 60_000).toISOString() : null;
        code = "STOCK_EMAIL_FAILED";
      }
    }
    await env.DB.prepare(
      `
      UPDATE notification_deliveries SET status=?3,attempt_count=?4,next_attempt_at=?5,
        last_error_code=?6,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
      WHERE id=?1 AND next_attempt_at=?2
    `,
    )
      .bind(delivery.id, lease, status, attempts, retryAt, code)
      .run();
  }
}
