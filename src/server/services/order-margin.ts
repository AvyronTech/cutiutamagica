import { registeredOrderSql, saleOrderSql } from "./commerce-scope";
import { calculateOrderMargin, type MarginInput } from "@/lib/order-margin";
type MarginRow = Omit<
  MarginInput,
  "lines" | "ledger" | "shipments" | "failure" | "commissions" | "cancelled" | "returned"
> & {
  cancelled: number;
  returned: number;
  lines: string;
  ledger: string;
  shipments: string;
  failure: string | null;
  commissions: string;
};
const SELECT = `SELECT o.id,o.order_number AS number,c.code AS channel,o.currency,o.total_bani AS total,o.refunded_bani AS refunded,o.discount_bani AS discount,o.shipping_bani AS shipping,
(o.fulfillment_status='returned') AS returned,
(NOT (${saleOrderSql}) OR EXISTS(SELECT 1 FROM delivery_failures d WHERE d.order_id=o.id AND d.status!='resolved')) AS cancelled,
(SELECT json_group_array(json_object('sku',i.sku,'quantity',i.quantity,'cost',i.unit_cost_bani,'type',i.item_type)) FROM order_items i WHERE i.order_id=o.id) AS lines,
(SELECT json_group_array(json_object('id',f.id,'reference',f.external_id,'type',f.entry_type,'direction',f.direction,'amount',f.amount_bani,'source',json_extract(f.metadata_json,'$.source'),'leg',json_extract(f.metadata_json,'$.leg'),'shipmentId',json_extract(f.metadata_json,'$.shipmentId'),'category',json_extract(f.metadata_json,'$.category'))) FROM financial_entries f WHERE f.order_id=o.id AND f.currency=o.currency AND (f.entry_type IN ('cost','fee','shipping') OR (f.entry_type='adjustment' AND json_extract(f.metadata_json,'$.source')='courier_cod_variance' AND json_extract(f.metadata_json,'$.status')='unreconciled'))) AS ledger,
(SELECT json_group_array(json_object('id',s.id,'awb',s.awb,'estimate',COALESCE((SELECT json_extract(a.after_json,'$.portalDisplayedShippingBani') FROM audit_log a WHERE a.entity_id=s.id AND a.action='shipping.sameday_awb.record' ORDER BY a.created_at DESC LIMIT 1),(SELECT json_extract(a.metadata_json,'$.providerCostBani') FROM audit_log a WHERE a.entity_id=s.id AND a.action='shipping.awb.issue' ORDER BY a.created_at DESC LIMIT 1)))) FROM shipments s WHERE s.order_id=o.id AND s.awb IS NOT NULL AND s.status!='cancelled') AS shipments,
(SELECT json_object('outbound',d.outbound_cost_bani,'returned',d.return_cost_bani) FROM delivery_failures d WHERE d.order_id=o.id) AS failure,
(SELECT json_group_array(json_object('type',m.transaction_type,'amount',m.commission_bani)) FROM marketplace_financial_entries m WHERE c.code='trendyol' AND m.external_order_id=o.external_order_id AND m.currency=o.currency AND m.transaction_type IN ('Sale','Return')) AS commissions
FROM orders o JOIN sales_channels c ON c.id=o.channel_id`;
function map(row: MarginRow) {
  return calculateOrderMargin({
    ...row,
    cancelled: !!row.cancelled,
    returned: !!row.returned,
    lines: JSON.parse(row.lines),
    ledger: JSON.parse(row.ledger),
    shipments: JSON.parse(row.shipments),
    failure: row.failure ? JSON.parse(row.failure) : null,
    commissions: JSON.parse(row.commissions),
  });
}
export async function readOrderMargin(db: D1Database, id: string) {
  const row = await db.prepare(`${SELECT} WHERE o.id=?1`).bind(id).first<MarginRow>();
  return row ? map(row) : null;
}
export async function readChannelMargins(db: D1Database, days: number, currency: string) {
  const { results } = await db
    .prepare(
      `${SELECT} WHERE c.code IN ('website','emag','trendyol') AND (${registeredOrderSql} OR EXISTS(SELECT 1 FROM financial_entries f WHERE f.order_id=o.id AND f.entry_type IN ('cost','fee','shipping'))) AND o.currency=?1 AND julianday(o.placed_at)>=julianday(date('now'),'-'||(?2-1)||' days') ORDER BY o.placed_at DESC`,
    )
    .bind(currency, days)
    .all<MarginRow>();
  const orders = results.map(map);
  return {
    orders,
    channels: ["website", "emag", "trendyol"].map((channel) => {
      const rows = orders.filter((r) => r.channel === channel);
      const complete = rows.filter((r) => r.complete);
      return {
        channel,
        orders: rows.length,
        sales: rows.filter((r) => r.sold).length,
        incomplete: rows.length - complete.length,
        confirmed: complete.length ? complete.reduce((n, r) => n + r.partial, 0) : null,
        partial: rows.length ? rows.reduce((n, r) => n + r.partial, 0) : null,
      };
    }),
  };
}
