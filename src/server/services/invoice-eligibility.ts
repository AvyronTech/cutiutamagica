/** SQL fragments use only fixed aliases supplied by our repositories, never user input. */
export const invoiceOrderOpenSql = (o = "o") => `
  ${o}.order_status NOT IN ('cancelled','draft') AND ${o}.fulfillment_status!='returned'
  AND ${o}.refunded_bani=0
  AND NOT EXISTS(SELECT 1 FROM order_tags t WHERE t.order_id=${o}.id AND t.tag IN ('delivery_refused','studio_payment_unconfirmed'))
  AND NOT EXISTS(SELECT 1 FROM delivery_failures f WHERE f.order_id=${o}.id AND f.status!='resolved')
  AND NOT EXISTS(SELECT 1 FROM return_requests r WHERE r.order_id=${o}.id AND r.status NOT IN ('cancelled','rejected'))`;

// A manually selected order status, paid card, issued label or locker deposit is not
// evidence of receipt. Every active parcel must have a verified carrier delivery.
// Trendyol's imported Delivered package state is an authoritative delivery signal;
// eMAG status 4 only means finalized/shipped and must not be interpreted as received.
export const verifiedCarrierShipmentsSql = (o = "o") => `(
    EXISTS(SELECT 1 FROM shipments s WHERE s.order_id=${o}.id AND s.status!='cancelled')
    AND NOT EXISTS(SELECT 1 FROM shipments s WHERE s.order_id=${o}.id AND s.status!='cancelled' AND (
        s.status!='delivered' OR NULLIF(trim(s.awb),'') IS NULL OR julianday(s.delivered_at) IS NULL OR julianday(s.tracking_checked_at) IS NULL
        OR (COALESCE(s.provider,'') NOT IN ('smartship','sameday_eawb')
            AND NOT (COALESCE(s.provider,'')='fan_courier' AND ${o}.channel_id='channel_emag'
              AND EXISTS(SELECT 1 FROM shipment_events e WHERE e.shipment_id=s.id AND e.status='fan_delivery_verified')))
        OR (s.provider='sameday_eawb' AND NOT EXISTS(SELECT 1 FROM shipment_events e WHERE e.shipment_id=s.id AND e.status='sameday_delivery_verified')))))`;

export const carrierDeliverySql = (o = "o") => `(
  ${o}.fulfillment_status='delivered' AND (
    (${o}.channel_id!='channel_trendyol' AND ${verifiedCarrierShipmentsSql(o)})
    OR (${o}.channel_id='channel_trendyol'
      AND EXISTS(SELECT 1 FROM marketplace_packages p WHERE p.order_id=${o}.id AND p.provider='trendyol')
      AND NOT EXISTS(SELECT 1 FROM marketplace_packages p WHERE p.order_id=${o}.id AND p.provider='trendyol' AND p.status!='Delivered'))
  ))`;

export const automaticInvoiceEligibility = `SELECT o.id FROM orders o CROSS JOIN invoice_workflow_settings cfg
  WHERE ${invoiceOrderOpenSql()} AND ${carrierDeliverySql()}
    AND o.currency='RON' AND o.total_bani>0
    AND (
      (o.channel_id='channel_website'
        AND julianday(COALESCE(o.completed_at,(SELECT MAX(s.delivered_at) FROM shipments s WHERE s.order_id=o.id AND s.status='delivered')))>=julianday(cfg.enabled_at)
        AND (o.payment_method_requested='cash_on_delivery'
          OR (o.payment_method_requested='card' AND o.payment_status='paid' AND o.paid_bani=o.total_bani
            AND EXISTS(SELECT 1 FROM payment_attempts p WHERE p.order_id=o.id AND p.status='captured'
              AND p.provider IN('stripe','netopia','revolut_pay') AND p.amount_bani=o.total_bani))))
      OR (o.channel_id IN ('channel_emag','channel_trendyol') AND julianday(o.placed_at)>=julianday(cfg.enabled_at)
        AND EXISTS(SELECT 1 FROM marketplace_invoice_settings s WHERE 'channel_'||s.provider=o.channel_id AND s.enabled_at IS NOT NULL)
        AND ((o.channel_id='channel_trendyol' AND EXISTS(SELECT 1 FROM marketplace_order_sources s WHERE s.order_id=o.id AND s.review_code IS NULL)
          AND NOT EXISTS(SELECT 1 FROM marketplace_packages p WHERE p.order_id=o.id AND NULLIF(p.invoice_number,'') IS NOT NULL))
        OR (o.channel_id='channel_emag' AND EXISTS(SELECT 1 FROM emag_order_sources s WHERE s.order_id=o.id AND s.review_code IS NULL AND s.status=4 AND s.existing_invoice=0))))
    )`;
