import { analyticsPeriod, type AnalyticsDays } from "@/lib/analytics-report";
import { saleOrderSql } from "./commerce-scope";

type OrderDailyChannel = {
  day: string;
  channel: string;
  name: string;
  currency: string;
  orders: number;
  ordered: number;
  collected: number;
};

export async function readBillingOrderActivity(
  db: D1Database,
  days: AnalyticsDays,
  now = new Date(),
) {
  const period = analyticsPeriod(days, now);
  const { results } = await db
    .prepare(
      `SELECT date(o.placed_at) AS day,sc.code AS channel,sc.name,o.currency,
      COUNT(*) AS orders,SUM(o.total_bani-o.refunded_bani)/100.0 AS ordered,
      SUM(o.paid_bani-o.refunded_bani)/100.0 AS collected
      FROM orders o JOIN sales_channels sc ON sc.id=o.channel_id
      WHERE julianday(o.placed_at)>=julianday(?1) AND julianday(o.placed_at)<julianday(?2)
        AND ${saleOrderSql}
      GROUP BY day,sc.code,sc.name,o.currency ORDER BY day,sc.code,o.currency`,
    )
    .bind(period.from, period.until)
    .all<OrderDailyChannel>();
  return { period, rows: results };
}

export type CourierActivity = {
  service: string;
  carrier: string;
  awbs: number;
  inTransit: number;
  delivered: number;
  exceptions: number;
  cancelled: number;
  rated: number;
  billedBani: number;
  estimated: number;
  estimatedBani: number;
};

export const smartShipShipmentAudit = `shipment_audit AS (
      SELECT entity_id,metadata_json,
        ROW_NUMBER() OVER (PARTITION BY entity_id ORDER BY created_at DESC,id DESC) AS position
      FROM audit_log WHERE entity_type='shipment' AND action='shipping.awb.issue'
    )`;
export const smartShipCarrierName = `COALESCE(NULLIF(json_extract(a.metadata_json,'$.courier'),''),
  NULLIF(q.courier_name,''),'Curier necunoscut')`;

// One canonical shipment cohort for courier reports, overview and finance.
// A cancelled sale never erases a real carrier expense.
export const shipmentCostMatch = `(json_extract(f.metadata_json,'$.shipmentId')=s.id OR
  (json_extract(f.metadata_json,'$.source')='delivery_failure' AND EXISTS(
    SELECT 1 FROM delivery_failures df WHERE df.shipment_id=s.id AND df.order_id=f.order_id)))`;

const hasLockerAddress = `EXISTS(SELECT 1 FROM order_addresses address WHERE address.order_id=o.id AND address.address_type='shipping' AND NULLIF(trim(address.pickup_point_id),'') IS NOT NULL)`;

export const shipmentActivityCte = `WITH ${smartShipShipmentAudit}, candidates AS (
  SELECT s.order_id,o.order_number,o.order_status='cancelled' AS order_cancelled,
    s.awb,COALESCE(NULLIF(s.provider,''),'manual') AS service,
    CASE WHEN s.provider='sameday_eawb' THEN 'SAMEDAY Easybox'
      ELSE COALESCE(NULLIF(json_extract(a.metadata_json,'$.courier'),''),NULLIF(q.courier_name,''),
        NULLIF(e.carrier,''),NULLIF(sm.name,''),'Curier necunoscut') END AS carrier,
    CASE WHEN ${hasLockerAddress} THEN 'locker' ELSE COALESCE(NULLIF(sm.method_type,''),o.shipping_option_requested,'') END AS delivery_type,
    s.status,o.currency,o.shipping_bani,
    (SELECT SUM(CASE f.direction WHEN 'credit' THEN -f.amount_bani ELSE f.amount_bani END)
      FROM financial_entries f WHERE f.entry_type='shipping' AND f.currency='RON' AND ${shipmentCostMatch}) AS confirmed,
    CASE WHEN json_type(a.metadata_json,'$.providerCostBani')='integer' THEN json_extract(a.metadata_json,'$.providerCostBani') END AS issued,
    CASE WHEN json_type(a.metadata_json,'$.quotedProviderCostBani')='integer' THEN json_extract(a.metadata_json,'$.quotedProviderCostBani') END AS estimate,
    (SELECT json_extract(log.after_json,'$.portalDisplayedShippingBani') FROM audit_log log
      WHERE log.entity_id=s.id AND log.action='shipping.sameday_awb.record' ORDER BY log.created_at DESC LIMIT 1) AS portal,
    0 AS priority,s.created_at AS sort_at,s.id AS source_id
  FROM shipments s JOIN orders o ON o.id=s.order_id
  LEFT JOIN shipping_methods sm ON sm.id=s.shipping_method_id
  LEFT JOIN shipping_quotes q ON q.id=o.shipping_quote_id
  LEFT JOIN emag_order_sources e ON e.order_id=o.id
  LEFT JOIN shipment_audit a ON a.entity_id=s.id AND a.position=1 AND s.provider='smartship'
  WHERE NULLIF(trim(s.awb),'') IS NOT NULL AND s.status<>'draft'
    AND julianday(s.created_at)>=julianday(?1) AND julianday(s.created_at)<julianday(?2)
  UNION ALL
  SELECT p.order_id,o.order_number,o.order_status='cancelled',p.cargo_number,'trendyol',
    COALESCE(NULLIF(p.cargo_provider,''),'Curier necunoscut'),CASE WHEN ${hasLockerAddress} THEN 'locker' ELSE COALESCE(o.shipping_option_requested,'') END,
    CASE lower(p.status) WHEN 'delivered' THEN 'delivered' WHEN 'shipped' THEN 'in_transit'
      WHEN 'returned' THEN 'returned' WHEN 'cancelled' THEN 'cancelled'
      WHEN 'canceled' THEN 'cancelled' WHEN 'undelivered' THEN 'exception' ELSE 'label_created' END,
    o.currency,o.shipping_bani,NULL,NULL,NULL,NULL,1,o.placed_at,p.id
  FROM marketplace_packages p JOIN orders o ON o.id=p.order_id
  WHERE NULLIF(trim(p.cargo_number),'') IS NOT NULL
    AND NOT EXISTS(SELECT 1 FROM shipments registered WHERE registered.order_id=p.order_id
      AND registered.status<>'draft' AND upper(trim(registered.awb))=upper(trim(p.cargo_number)))
    AND julianday(o.placed_at)>=julianday(?1) AND julianday(o.placed_at)<julianday(?2)
  UNION ALL
  SELECT e.order_id,o.order_number,o.order_status='cancelled',e.awb_number,'emag',
    COALESCE(NULLIF(e.carrier,''),'Curier necunoscut'),CASE WHEN ${hasLockerAddress} THEN 'locker' ELSE COALESCE(e.delivery_mode,'') END,
    CASE WHEN o.order_status='cancelled' THEN 'cancelled' WHEN o.fulfillment_status='shipped' THEN 'in_transit'
      WHEN o.fulfillment_status IN ('delivered','returned') THEN o.fulfillment_status ELSE 'label_created' END,
    o.currency,o.shipping_bani,NULL,NULL,NULL,NULL,1,o.placed_at,e.order_id
  FROM emag_order_sources e JOIN orders o ON o.id=e.order_id
  WHERE NULLIF(trim(e.awb_number),'') IS NOT NULL
    AND NOT EXISTS(SELECT 1 FROM shipments registered WHERE registered.order_id=e.order_id
      AND registered.status<>'draft' AND upper(trim(registered.awb))=upper(trim(e.awb_number)))
    AND julianday(o.placed_at)>=julianday(?1) AND julianday(o.placed_at)<julianday(?2)
  ), ranked AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY order_id,upper(trim(awb))
      ORDER BY priority,sort_at DESC,source_id) AS position FROM candidates
  ), deliveries AS (
    SELECT *,COALESCE(confirmed,issued) AS billed FROM ranked WHERE position=1
  )`;

export async function readCourierActivity(db: D1Database, days: AnalyticsDays, now = new Date()) {
  const period = analyticsPeriod(days, now);
  const scope = (sql: string) => db.prepare(sql).bind(period.from, period.until);
  const [groups, details, common, pipeline] = await db.batch<
    Record<string, string | number | null>
  >([
    scope(`${shipmentActivityCte}
      SELECT service,carrier,COUNT(*) AS awbs,SUM(status IN ('picked_up','in_transit')) AS inTransit,
        SUM(status='delivered') AS delivered,SUM(status IN ('exception','returned')) AS exceptions,
        SUM(status='cancelled') AS cancelled,COUNT(billed) AS rated,COALESCE(SUM(billed),0) AS billedBani,
        SUM(billed IS NULL AND estimate IS NOT NULL AND status<>'cancelled') AS estimated,
        COALESCE(SUM(CASE WHEN billed IS NULL AND status<>'cancelled' THEN estimate END),0) AS estimatedBani,
        COUNT(confirmed) AS documented,COALESCE(SUM(confirmed),0) AS documentedBani,
        COALESCE(SUM(CASE WHEN order_cancelled THEN COALESCE(billed,CASE WHEN status<>'cancelled' THEN estimate END,0) ELSE 0 END),0) AS cancelledOrderBani,
        SUM(order_cancelled AND billed IS NULL AND (estimate IS NULL OR status='cancelled')) AS cancelledMissing,
        COALESCE(SUM(CASE WHEN order_cancelled AND confirmed IS NULL THEN COALESCE(issued,CASE WHEN status<>'cancelled' THEN estimate END,0) ELSE 0 END),0) AS cancelledUnconfirmedBani
      FROM deliveries GROUP BY service,carrier ORDER BY awbs DESC,carrier`),
    scope(`${shipmentActivityCte} SELECT source_id AS id,order_id,order_number,order_cancelled,
      awb,service,carrier,delivery_type,status,currency,shipping_bani,confirmed,issued,estimate,portal,sort_at
      FROM deliveries ORDER BY sort_at DESC,source_id LIMIT 100`),
    scope(`SELECT
      SUM(NOT EXISTS(SELECT 1 FROM shipments s WHERE ${shipmentCostMatch})) AS positions,
      COALESCE(SUM(CASE WHEN NOT EXISTS(SELECT 1 FROM shipments s WHERE ${shipmentCostMatch}) THEN CASE f.direction WHEN 'credit' THEN -f.amount_bani ELSE f.amount_bani END ELSE 0 END),0) AS amount,
      COALESCE(SUM(CASE f.direction WHEN 'credit' THEN -f.amount_bani ELSE f.amount_bani END),0) AS ledger_amount,
      COALESCE(SUM(CASE WHEN o.order_status='cancelled' THEN CASE f.direction WHEN 'credit' THEN -f.amount_bani ELSE f.amount_bani END ELSE 0 END),0) AS cancelled_ledger
      FROM financial_entries f LEFT JOIN orders o ON o.id=f.order_id WHERE f.entry_type='shipping' AND f.currency='RON'
        AND julianday(f.occurred_at)>=julianday(?1) AND julianday(f.occurred_at)<julianday(?2)`),
    db.prepare(`SELECT
      COALESCE(SUM(o.order_status IN ('pending','confirmed','processing') AND o.fulfillment_status!='shipped'),0) AS awaiting,
      COALESCE(SUM(o.fulfillment_status='shipped'),0) AS shipped
      FROM orders o WHERE ${saleOrderSql}
      AND NOT EXISTS(SELECT 1 FROM shipments s WHERE s.order_id=o.id AND NULLIF(trim(s.awb),'') IS NOT NULL AND s.status NOT IN ('draft','cancelled'))
      AND NOT EXISTS(SELECT 1 FROM marketplace_packages p WHERE p.order_id=o.id AND NULLIF(trim(p.cargo_number),'') IS NOT NULL)
      AND NOT EXISTS(SELECT 1 FROM emag_order_sources e WHERE e.order_id=o.id AND NULLIF(trim(e.awb_number),'') IS NOT NULL)`),
  ]);
  const rows = groups.results as unknown as Array<
    CourierActivity & {
      documented: number;
      documentedBani: number;
      cancelledOrderBani: number;
      cancelledMissing: number;
      cancelledUnconfirmedBani: number;
    }
  >;
  const sum = (key: keyof (typeof rows)[number]) =>
    rows.reduce((total, row) => total + Number(row[key] ?? 0), 0);
  const commonBani = Number(common.results[0]?.amount ?? 0);
  return {
    period,
    rows,
    shipments: details.results as unknown as Array<{
      id: string;
      order_id: string;
      order_number: string;
      order_cancelled: number;
      awb: string;
      service: string;
      carrier: string;
      delivery_type: string;
      status: string;
      currency: string;
      shipping_bani: number;
      confirmed: number | null;
      issued: number | null;
      estimate: number | null;
      portal: number | null;
      sort_at: string;
    }>,
    costs: {
      commonBani,
      commonPositions: Number(common.results[0]?.positions ?? 0),
      confirmedBani: Number(common.results[0]?.ledger_amount ?? 0),
      indicativeBani:
        Number(common.results[0]?.ledger_amount ?? 0) +
        sum("billedBani") -
        sum("documentedBani") +
        sum("estimatedBani"),
      cancelledOrderBani:
        Number(common.results[0]?.cancelled_ledger ?? 0) + sum("cancelledUnconfirmedBani"),
      cancelledOrderMissing: sum("cancelledMissing"),
      missing: sum("awbs") - sum("rated") - sum("estimated"),
    },
    pipeline: {
      awaitingAwb: Number(pipeline.results[0]?.awaiting ?? 0),
      shippedWithoutAwb: Number(pipeline.results[0]?.shipped ?? 0),
    },
  };
}
