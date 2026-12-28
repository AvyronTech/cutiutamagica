import { registeredOrderSql } from "../services/commerce-scope";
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
type CustomerRow = Identity & {
  scope: CustomerScope;
  orders: number;
  validOrders: number;
  lastOrderAt: string | null;
};
export type CustomerSegment = "all" | "both" | "guests" | "prospects";
export type DirectoryFilter = "any" | "returning" | "recent" | "blocked" | "active";
export type DirectorySort = "activity" | "orders" | "name" | "registration";
// The customer link is unique. Use the account subject only for older accounts
// without a link, never names, email addresses or shared phone numbers.
const linked = `(a.customer_id=c.id OR (a.customer_id IS NULL AND c.account_subject=a.id
  AND NOT EXISTS(SELECT 1 FROM review_accounts claimed WHERE claimed.customer_id=c.id)))`;
const scopeQuery = {
  orders: `FROM customers c LEFT JOIN review_accounts a ON ${linked}`,
  registered: `FROM review_accounts a LEFT JOIN customers c ON ${linked}`,
};
const available = {
  orders: `c.status!='anonymized' AND EXISTS(SELECT 1 FROM orders o WHERE o.customer_id=c.id AND (${registeredOrderSql}))`,
  registered: `(c.id IS NULL OR c.status!='anonymized') AND NOT EXISTS(SELECT 1 FROM customers x WHERE x.account_subject=a.id AND x.status='anonymized')`,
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
  {
    scope,
    filter = "any",
    sort = "activity",
    page,
    search,
  }: {
    scope: CustomerSegment;
    filter?: DirectoryFilter;
    sort?: DirectorySort;
    page: number;
    search: string;
  },
) {
  const pattern = "%" + search.replaceAll(/[!%_]/g, (c) => "!" + c) + "%";
  const match = `(?1='%%' OR a.display_name LIKE ?1 ESCAPE '!' OR c.full_name LIKE ?1 ESCAPE '!'
 OR a.email LIKE ?1 ESCAPE '!' OR c.email LIKE ?1 ESCAPE '!'
 OR a.phone_e164 LIKE ?1 ESCAPE '!' OR c.phone_e164 LIKE ?1 ESCAPE '!')`;
  const directory = `FROM (
   SELECT identity.*, COALESCE(history.orders,0) AS orders,COALESCE(history.validOrders,0) AS validOrders,history.lastOrderAt,
    CASE WHEN identity.accountId IS NULL THEN 'guests' WHEN history.orders IS NULL THEN 'prospects' ELSE 'both' END AS segment
   FROM (
    SELECT 'registered' AS scope,${identityFields("registered")} ${scopeQuery.registered}
      WHERE ${available.registered} AND ${match}
    UNION ALL
    SELECT 'orders' AS scope,${identityFields("orders")} ${scopeQuery.orders}
      WHERE a.id IS NULL AND c.status!='anonymized' AND ${match}
   ) identity
   LEFT JOIN (SELECT customer_id, COUNT(*) AS orders,COUNT(*) FILTER(WHERE order_status!='cancelled') AS validOrders,
     MAX(placed_at) AS lastOrderAt FROM orders o WHERE ${registeredOrderSql} GROUP BY customer_id) history
     ON history.customer_id=identity.customerId
   WHERE identity.accountId IS NOT NULL OR history.orders IS NOT NULL
 ) directory`;
  const conditions = {
    any: "1",
    returning: "validOrders>=2",
    recent: "julianday(accountCreatedAt)>=julianday('now','-30 days')",
    blocked: "accountStatus='blocked'",
    active: "accountStatus='active'",
  };
  const sorting = {
    activity:
      "MAX(COALESCE(julianday(lastOrderAt),0),COALESCE(julianday(accountCreatedAt),0)) DESC",
    orders: "validOrders DESC, lastOrderAt DESC",
    name: "name COLLATE NOCASE",
    registration: "accountCreatedAt DESC",
  };
  const where = `WHERE ${conditions[filter]}`;
  const [summary, rows] = await db.batch([
    db
      .prepare(
        `SELECT COUNT(*) AS "all",COUNT(*) FILTER(WHERE segment='guests') AS guests,
    COUNT(*) FILTER(WHERE segment='prospects') AS prospects,COUNT(*) FILTER(WHERE segment='both') AS both
    ${directory} ${where}`,
      )
      .bind(pattern),
    db
      .prepare(
        `SELECT * ${directory} ${where} AND (?2='all' OR segment=?2)
    ORDER BY ${sorting[sort]},scope,id LIMIT 41 OFFSET ?3`,
      )
      .bind(pattern, scope, page * 40),
  ]);
  return {
    summary: summary.results[0] as Record<CustomerSegment, number>,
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
      WHERE o.customer_id=?1 AND (${registeredOrderSql}) ORDER BY o.placed_at DESC LIMIT 20`,
      )
      .bind(customer.customerId),
    db
      .prepare(
        `SELECT currency,COUNT(*) AS orders,
      COUNT(*) FILTER(WHERE fulfillment_status='delivered' AND order_status!='cancelled') AS delivered,
      SUM(CASE WHEN order_status!='cancelled' THEN total_bani-refunded_bani ELSE 0 END) AS ordered,
      SUM(paid_bani-refunded_bani) AS paid
      FROM orders o WHERE customer_id=?1 AND ${registeredOrderSql} GROUP BY currency ORDER BY currency`,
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
