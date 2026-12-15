export type CustomerScope = "orders" | "registered";
export type AccountStatus = "active" | "blocked";
export type CustomerLookup = { scope: CustomerScope; id: string };
export type CustomerAccountChange = {
  id: string;
  displayName: string;
  status: AccountStatus;
  expectedName: string;
  expectedStatus: AccountStatus;
};

type Identity = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  customerId: string | null;
  accountId: string | null;
  accountName: string | null;
  accountEmail: string | null;
  accountStatus: AccountStatus | null;
  accountCreatedAt: string | null;
  customerCreatedAt: string | null;
  loginMode: string | null;
};
type CustomerRow = Identity & { orders: number; lastOrderAt: string | null };
const scopeQuery = {
  orders: `FROM customers c LEFT JOIN review_accounts a ON a.customer_id=c.id`,
  registered: `FROM review_accounts a LEFT JOIN customers c ON c.id=a.customer_id AND c.status!='anonymized'`,
};
const available = {
  orders: `c.status!='anonymized' AND EXISTS(SELECT 1 FROM orders o WHERE o.customer_id=c.id AND o.order_status!='draft')`,
  registered: `NOT EXISTS(SELECT 1 FROM customers x WHERE x.id=a.customer_id AND x.status='anonymized')`,
};
const identityFields = (scope: CustomerScope) => `
  ${scope === "registered" ? "a.id" : "c.id"} AS id,
  ${scope === "registered" ? "a.display_name" : "COALESCE(c.full_name,a.display_name)"} AS name,
  ${scope === "registered" ? "a.email" : "COALESCE(c.email,a.email)"} AS email,
  COALESCE(a.phone_e164,c.phone_e164) AS phone, c.id AS customerId,
  a.id AS accountId,a.display_name AS accountName,a.email AS accountEmail,
  a.status AS accountStatus,a.created_at AS accountCreatedAt,c.created_at AS customerCreatedAt,
  CASE WHEN a.id IS NULL THEN NULL
    WHEN EXISTS(SELECT 1 FROM review_oauth_identities x WHERE x.account_id=a.id AND x.provider='google') THEN 'Google'
    WHEN EXISTS(SELECT 1 FROM review_oauth_identities x WHERE x.account_id=a.id AND x.provider='apple') THEN 'Apple'
    ELSE CASE a.auth_mode WHEN 'oauth' THEN 'Autentificare externă' ELSE 'E-mail sau telefon' END END AS loginMode`;

export async function listAdminCustomerDirectory(
  db: D1Database,
  { scope, page, search }: { scope: CustomerScope; page: number; search: string },
) {
  const pattern = `%${search.replaceAll(/[%_]/g, "")}%`;
  const [summary, rows] = await db.batch([
    db.prepare(
      `SELECT (SELECT COUNT(*) ${scopeQuery.orders} WHERE ${available.orders}) AS orderClients,
      COUNT(*) AS registered, COUNT(*) FILTER(WHERE a.status='blocked') AS blocked,
      COUNT(*) FILTER(WHERE julianday(a.created_at)>=julianday('now','-30 days')) AS recent,
      COUNT(*) FILTER(WHERE EXISTS(SELECT 1 FROM orders o WHERE o.customer_id=c.id AND o.order_status!='draft')) AS registeredWithOrders
      ${scopeQuery.registered} WHERE ${available.registered}`,
    ),
    db
      .prepare(
        `SELECT directory.*,
        (SELECT COUNT(*) FROM orders o WHERE o.customer_id=directory.customerId AND o.order_status!='draft') AS orders
      FROM (
        SELECT ${identityFields(scope)},
          (SELECT MAX(o.placed_at) FROM orders o WHERE o.customer_id=c.id AND o.order_status!='draft') AS lastOrderAt
        ${scopeQuery[scope]} WHERE ${available[scope]}
          AND (?1='%%' OR COALESCE(a.display_name,'') LIKE ?1 OR COALESCE(c.full_name,'') LIKE ?1
          OR COALESCE(a.email,'') LIKE ?1 OR COALESCE(c.email,'') LIKE ?1
          OR COALESCE(a.phone_e164,c.phone_e164,'') LIKE ?1)
        ORDER BY ${scope === "registered" ? "accountCreatedAt" : "lastOrderAt"} DESC, id LIMIT 41 OFFSET ?2
      ) directory ORDER BY ${scope === "registered" ? "accountCreatedAt" : "lastOrderAt"} DESC, id`,
      )
      .bind(pattern, page * 40),
  ]);
  return {
    summary: summary.results[0] as {
      orderClients: number;
      registered: number;
      blocked: number;
      recent: number;
      registeredWithOrders: number;
    },
    customers: rows.results.slice(0, 40) as CustomerRow[],
    hasMore: rows.results.length > 40,
  };
}

export async function readAdminCustomerDirectoryDetail(
  db: D1Database,
  { scope, id }: CustomerLookup,
) {
  const customer = await db
    .prepare(
      `SELECT ${identityFields(scope)} ${scopeQuery[scope]}
     WHERE ${scope === "registered" ? "a.id" : "c.id"}=?1 AND ${available[scope]}`,
    )
    .bind(id)
    .first<Identity>();
  if (!customer) throw new Error("Clientul nu a fost găsit.");
  const [orders, totals, rewards, moments, activity] = await db.batch([
    db
      .prepare(
        `SELECT o.order_number AS orderNumber,sc.name AS channel,o.order_status AS orderStatus,
        o.payment_status AS paymentStatus,o.fulfillment_status AS fulfillmentStatus,
        o.total_bani AS totalBani,o.currency,o.placed_at AS placedAt
      FROM orders o JOIN sales_channels sc ON sc.id=o.channel_id
      WHERE o.customer_id=?1 AND o.order_status!='draft' ORDER BY o.placed_at DESC LIMIT 20`,
      )
      .bind(customer.customerId),
    db
      .prepare(
        `SELECT currency,COUNT(*) AS orders,
      COUNT(*) FILTER(WHERE fulfillment_status='delivered' AND order_status!='cancelled') AS delivered,
      SUM(CASE WHEN order_status!='cancelled' THEN total_bani-refunded_bani ELSE 0 END) AS ordered,
      SUM(paid_bani-refunded_bani) AS paid
      FROM orders WHERE customer_id=?1 AND order_status!='draft' GROUP BY currency ORDER BY currency`,
      )
      .bind(customer.customerId),
    db
      .prepare(
        `SELECT available_stars AS availableStars FROM magic_star_accounts WHERE review_account_id=?1`,
      )
      .bind(customer.accountId),
    db
      .prepare(
        `SELECT id,occasion,person_name AS personName,event_month AS eventMonth,
        event_day AS eventDay,email_enabled AS emailEnabled FROM gift_calendar_events
      WHERE review_account_id=?1 AND active=1 ORDER BY event_month,event_day LIMIT 20`,
      )
      .bind(customer.accountId),
    db
      .prepare(
        `SELECT id,delta,reason,created_at AS createdAt FROM magic_star_ledger
      WHERE review_account_id=?1 ORDER BY created_at DESC LIMIT 12`,
      )
      .bind(customer.accountId),
  ]);
  return {
    customer,
    orders: orders.results as Array<{
      orderNumber: string;
      channel: string;
      orderStatus: string;
      paymentStatus: string;
      fulfillmentStatus: string;
      totalBani: number;
      currency: string;
      placedAt: string;
    }>,
    totals: totals.results as Array<{
      currency: string;
      orders: number;
      delivered: number;
      ordered: number;
      paid: number;
    }>,
    availableStars: Number(
      (rewards.results[0] as { availableStars: number } | undefined)?.availableStars ?? 0,
    ),
    moments: moments.results as Array<{
      id: string;
      occasion: string;
      personName: string;
      eventMonth: number;
      eventDay: number;
      emailEnabled: number;
    }>,
    activity: activity.results as Array<{
      id: string;
      delta: number;
      reason: string;
      createdAt: string;
    }>,
  };
}

export async function saveAdminCustomerAccount(
  db: D1Database,
  actor: string,
  change: CustomerAccountChange,
) {
  const auditId = crypto.randomUUID();
  const results = await db.batch([
    db
      .prepare(
        `UPDATE review_accounts SET display_name=?2,status=?3 WHERE id=?1 AND display_name=?4 AND status=?5
      AND NOT EXISTS(SELECT 1 FROM customers c WHERE c.id=review_accounts.customer_id AND c.status='anonymized')`,
      )
      .bind(
        change.id,
        change.displayName,
        change.status,
        change.expectedName,
        change.expectedStatus,
      ),
    db
      .prepare(
        `INSERT INTO business_activity(id,actor_id,action,entity_id,created_at)
      SELECT ?1,?2,?3,?4,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE changes()=1`,
      )
      .bind(
        auditId,
        actor,
        change.status !== change.expectedStatus
          ? `customer.account.${change.status}`
          : "customer.account.profile_updated",
        change.id,
      ),
    db
      .prepare(
        `UPDATE review_sessions SET expires_at=0 WHERE account_id=?1 AND ?2='blocked'
      AND EXISTS(SELECT 1 FROM business_activity WHERE id=?3)`,
      )
      .bind(change.id, change.status, auditId),
  ]);
  if (!results[0].meta.changes)
    throw new Error("Contul s-a modificat între timp. Redeschide fișa înainte de salvare.");
}
