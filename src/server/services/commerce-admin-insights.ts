import { analyticsPeriod, type AnalyticsDays } from "@/lib/analytics-report";
import { SAMEDAY_EAWB_PROVIDER } from "@/lib/sameday-eawb";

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
        AND o.order_status NOT IN ('draft','cancelled')
        AND NOT (o.order_status='pending' AND COALESCE(o.payment_method_requested,'')='card' AND o.paid_bani=0)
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

export async function readCourierActivity(db: D1Database, days: AnalyticsDays, now = new Date()) {
  const period = analyticsPeriod(days, now);
  const { results } = await db
    .prepare(
      `WITH ${smartShipShipmentAudit}, candidates AS (
      SELECT s.order_id,s.awb,COALESCE(NULLIF(s.provider,''),'manual') AS service,
        CASE WHEN s.provider=?3 THEN 'SAMEDAY Easybox'
          ELSE ${smartShipCarrierName} END AS carrier,
        s.status, COALESCE((SELECT SUM(CASE f.direction WHEN 'credit' THEN -f.amount_bani ELSE f.amount_bani END) FROM financial_entries f WHERE f.entry_type='shipping' AND f.currency='RON' AND (json_extract(f.metadata_json,'$.shipmentId')=s.id OR (json_extract(f.metadata_json,'$.source')='delivery_failure' AND EXISTS(SELECT 1 FROM delivery_failures df WHERE df.shipment_id=s.id AND df.order_id=f.order_id)))),json_extract(a.metadata_json,'$.providerCostBani')) AS billed,
        json_extract(a.metadata_json,'$.quotedProviderCostBani') AS estimate,
        0 AS priority,s.created_at AS sort_at,s.id AS source_id
      FROM shipments s
      LEFT JOIN orders o ON o.id=s.order_id
      LEFT JOIN shipping_quotes q ON q.id=o.shipping_quote_id
      LEFT JOIN shipment_audit a ON a.entity_id=s.id AND a.position=1 AND s.provider='smartship'
      WHERE NULLIF(trim(s.awb),'') IS NOT NULL AND s.status<>'draft'
        AND julianday(s.created_at)>=julianday(?1) AND julianday(s.created_at)<julianday(?2)
      UNION ALL
      SELECT p.order_id,p.cargo_number,'trendyol',COALESCE(NULLIF(p.cargo_provider,''),'Curier necunoscut'),
        CASE lower(p.status) WHEN 'delivered' THEN 'delivered' WHEN 'shipped' THEN 'in_transit'
          WHEN 'returned' THEN 'returned' WHEN 'cancelled' THEN 'cancelled'
          WHEN 'canceled' THEN 'cancelled' WHEN 'undelivered' THEN 'exception' ELSE 'label_created' END,
        NULL,NULL,1,o.placed_at,p.id
      FROM marketplace_packages p JOIN orders o ON o.id=p.order_id
      WHERE NULLIF(trim(p.cargo_number),'') IS NOT NULL
        AND NOT EXISTS(SELECT 1 FROM shipments registered WHERE registered.order_id=p.order_id
          AND registered.status<>'draft' AND upper(trim(registered.awb))=upper(trim(p.cargo_number)))
        AND julianday(o.placed_at)>=julianday(?1) AND julianday(o.placed_at)<julianday(?2)
      UNION ALL
      SELECT e.order_id,e.awb_number,'emag',COALESCE(NULLIF(e.carrier,''),'Curier necunoscut'),
        CASE WHEN o.order_status='cancelled' THEN 'cancelled' WHEN o.fulfillment_status='shipped' THEN 'in_transit'
          WHEN o.fulfillment_status IN ('delivered','returned') THEN o.fulfillment_status ELSE 'label_created' END,
        NULL,NULL,1,o.placed_at,e.order_id
      FROM emag_order_sources e JOIN orders o ON o.id=e.order_id
      WHERE NULLIF(trim(e.awb_number),'') IS NOT NULL
        AND NOT EXISTS(SELECT 1 FROM shipments registered WHERE registered.order_id=e.order_id
          AND registered.status<>'draft' AND upper(trim(registered.awb))=upper(trim(e.awb_number)))
        AND julianday(o.placed_at)>=julianday(?1) AND julianday(o.placed_at)<julianday(?2)
    ), deduplicated AS (
      SELECT *, ROW_NUMBER() OVER (PARTITION BY order_id,upper(trim(awb))
        ORDER BY priority,sort_at DESC,source_id) AS position FROM candidates
    )
    SELECT service,carrier,COUNT(*) AS awbs,SUM(status IN ('picked_up','in_transit')) AS inTransit,
      SUM(status='delivered') AS delivered,SUM(status IN ('exception','returned')) AS exceptions,
      SUM(status='cancelled') AS cancelled,COUNT(billed) AS rated,
      COALESCE(SUM(billed),0) AS billedBani,
      SUM(billed IS NULL AND estimate IS NOT NULL AND status<>'cancelled') AS estimated,
      COALESCE(SUM(CASE WHEN billed IS NULL AND status<>'cancelled' THEN estimate END),0) AS estimatedBani
    FROM deduplicated WHERE position=1 GROUP BY service,carrier ORDER BY awbs DESC,carrier`,
    )
    .bind(period.from, period.until, SAMEDAY_EAWB_PROVIDER)
    .all<CourierActivity>();
  return { period, rows: results };
}
