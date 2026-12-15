import { canOpenAdminPath } from "@/lib/admin-access-policy";
import { workshopOrderLine } from "@/server/db/workshop-admin.repository";

const sources = {
  "/admin/billing":
    "SELECT COALESCE(issued_at,created_at) AS recorded_at FROM invoices WHERE invoice_number IS NOT NULL",
  "/admin/shipping":
    "SELECT created_at AS recorded_at FROM shipments WHERE awb IS NOT NULL AND status NOT IN ('draft','cancelled')",
  "/admin/financiar": `SELECT created_at AS recorded_at FROM financial_entries
    UNION ALL SELECT updated_at AS recorded_at FROM payment_attempts WHERE status='failed'`,
  "/admin/orders": `SELECT COALESCE(confirmed_at,created_at) AS recorded_at FROM orders
    WHERE order_status<>'draft' AND NOT (order_status='pending' AND payment_status='unpaid'
      AND payment_method_requested='card')`,
  "/admin/chat": `SELECT last_visitor_message_at AS recorded_at FROM chat_conversations WHERE status<>'spam'`,
  "/admin/personalizations": `SELECT COALESCE(o.confirmed_at,o.created_at) AS recorded_at FROM orders o
    WHERE o.order_status<>'draft' AND EXISTS (
      SELECT 1 FROM order_items oi WHERE oi.order_id=o.id AND ${workshopOrderLine}
    )
    UNION ALL SELECT c.created_at FROM studio_configurations c
    WHERE NOT EXISTS (SELECT 1 FROM order_items oi WHERE oi.studio_configuration_id=c.id)
    UNION ALL SELECT updated_at FROM studio_drafts
    UNION ALL SELECT created_at FROM personalization_requests`,
  "/admin/reviews": "SELECT created_at AS recorded_at FROM product_reviews",
  "/admin/inventory": `SELECT created_at AS recorded_at FROM admin_notifications
    WHERE entity_type='inventory_stock_threshold'`,
  "/admin/customers": `SELECT created_at AS recorded_at FROM review_accounts
    UNION ALL SELECT created_at AS recorded_at FROM customers
    WHERE NOT EXISTS (SELECT 1 FROM review_accounts a WHERE a.customer_id=customers.id
      OR a.id=customers.account_subject)`,
} as const;

export async function getSectionActivity(db: D1Database, adminId: string, permissions: string[]) {
  const sections = Object.entries(sources).filter(([path]) => canOpenAdminPath(path, permissions));
  if (!sections.length) return {};
  const counts = await db.batch<{ count: number }>(
    sections.map(([path, select]) =>
      db
        .prepare(
          `SELECT count(*) AS count FROM (
        SELECT 1 FROM (${select})
        WHERE julianday(recorded_at)>julianday(COALESCE(
          (SELECT seen_at FROM admin_section_seen WHERE admin_user_id=?1 AND section=?2),
          (SELECT value FROM schema_metadata WHERE key='admin_section_activity_since')
        )) LIMIT 100
      )`,
        )
        .bind(adminId, path),
    ),
  );
  return Object.fromEntries(
    sections.map(([path], index) => [path, counts[index].results[0]?.count ?? 0]),
  );
}

export async function markSectionSeen(
  db: D1Database,
  adminId: string,
  permissions: string[],
  path: string,
) {
  if (!Object.hasOwn(sources, path) || !canOpenAdminPath(path, permissions)) return false;
  await db
    .prepare(
      `INSERT INTO admin_section_seen(admin_user_id,section,seen_at)
    VALUES(?1,?2,strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    ON CONFLICT(admin_user_id,section) DO UPDATE SET seen_at=max(seen_at,excluded.seen_at)`,
    )
    .bind(adminId, path)
    .run();
  return true;
}
