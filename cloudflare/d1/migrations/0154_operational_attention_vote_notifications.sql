-- Administrator-defined operational thresholds. NULL deliberately means no approved threshold.
CREATE TABLE order_attention_settings (
 id INTEGER PRIMARY KEY CHECK(id=1),
 dispatch_hours INTEGER CHECK(dispatch_hours BETWEEN 1 AND 2160),
 invoice_hours INTEGER CHECK(invoice_hours BETWEEN 1 AND 2160),
 cod_hours INTEGER CHECK(cod_hours BETWEEN 1 AND 2160)
);
INSERT INTO order_attention_settings(id) VALUES(1);

CREATE VIEW v_order_attention AS
WITH evidence AS (
 SELECT o.id AS order_id,o.payment_method_requested,o.fulfillment_status,o.order_status,o.payment_status,o.channel_id,
  (SELECT MIN(COALESCE(p.updated_at,p.created_at)) FROM payment_attempts p WHERE p.order_id=o.id AND p.payment_method='card' AND p.status='captured' AND p.amount_bani=o.total_bani AND p.currency=o.currency) AS captured_at,
  (SELECT MAX(s.delivered_at) FROM shipments s WHERE s.order_id=o.id AND s.status='delivered' AND s.delivered_at IS NOT NULL AND s.awb IS NOT NULL) AS delivered_at,
  EXISTS(SELECT 1 FROM shipments s WHERE s.order_id=o.id AND s.status IN('picked_up','in_transit','delivered','returned') AND s.shipped_at IS NOT NULL) AS dispatched,
  EXISTS(SELECT 1 FROM shipments s WHERE s.order_id=o.id AND s.status!='cancelled' AND (s.status!='delivered' OR s.delivered_at IS NULL)) AS undelivered,
  EXISTS(SELECT 1 FROM invoices i WHERE i.order_id=o.id AND i.invoice_type='invoice' AND i.status IN('issued','paid') AND i.issued_at IS NOT NULL AND (i.external_id IS NOT NULL OR i.invoice_number IS NOT NULL)) AS invoice_confirmed,
  w.status AS invoice_state,w.error_code AS invoice_error,
  EXISTS(SELECT 1 FROM invoices i WHERE i.order_id=o.id AND i.invoice_type='invoice' AND i.status='error') AS invoice_failed,
  EXISTS(SELECT 1 FROM payment_attempts p WHERE p.order_id=o.id AND p.payment_method='cash_on_delivery' AND p.status='captured' AND json_extract(p.provider_metadata_json,'$.settlement')='confirmed') OR EXISTS(SELECT 1 FROM financial_entries f WHERE f.order_id=o.id AND f.entry_type='payout' AND f.currency=o.currency AND f.external_id IS NOT NULL AND json_extract(f.metadata_json,'$.settlement')='confirmed') AS cod_settled,
  EXISTS(SELECT 1 FROM payment_attempts p WHERE p.order_id=o.id AND p.payment_method='cash_on_delivery' AND p.status='captured') AS cod_collected,
  cfg.dispatch_hours,cfg.invoice_hours,cfg.cod_hours
 FROM orders o CROSS JOIN order_attention_settings cfg LEFT JOIN order_invoice_workflows w ON w.order_id=o.id
 WHERE o.order_status NOT IN('draft','cancelled') AND NOT EXISTS(SELECT 1 FROM delivery_failures d WHERE d.order_id=o.id AND d.status!='resolved')
)
SELECT order_id,'dispatch' AS kind,captured_at AS since,'unconfirmed' AS state,'Captură online confirmată; predarea către curier nu are dovadă' AS evidence
FROM evidence WHERE dispatch_hours IS NOT NULL AND payment_status IN ('paid','partially_refunded') AND captured_at IS NOT NULL AND dispatched=0 AND fulfillment_status NOT IN('shipped','delivered','returned') AND julianday('now')-julianday(captured_at)>=dispatch_hours/24.0
UNION ALL
SELECT order_id,'invoice',delivered_at,CASE WHEN invoice_failed=1 THEN 'failed' WHEN invoice_state='review' THEN 'unconfirmed' WHEN invoice_state IN('pending','processing') THEN 'processing' ELSE 'unconfirmed' END,
 CASE WHEN invoice_failed=1 THEN 'Factura are stare de eroare' WHEN invoice_state='review' THEN 'Fluxul fiscal necesită reconciliere: '||COALESCE(invoice_error,'stare neconfirmată') WHEN invoice_state IN('pending','processing') THEN 'Livrare confirmată; fluxul fiscal este în procesare' ELSE 'Livrare confirmată; factura lipsește ori nu este confirmată' END
FROM evidence WHERE delivered_at IS NOT NULL AND undelivered=0 AND invoice_confirmed=0 AND (invoice_failed=1 OR invoice_state='review' OR (invoice_hours IS NOT NULL AND julianday('now')-julianday(delivered_at)>=invoice_hours/24.0))
UNION ALL
SELECT order_id,'cod',delivered_at,CASE WHEN cod_collected=1 THEN 'processing' ELSE 'unconfirmed' END,CASE WHEN cod_collected=1 THEN 'Încasarea la curier este confirmată; viramentul nu este confirmat' ELSE 'Livrare confirmată; decontul rambursului nu are dovadă' END
FROM evidence WHERE channel_id='channel_website' AND payment_method_requested='cash_on_delivery' AND delivered_at IS NOT NULL AND undelivered=0 AND cod_settled=0 AND cod_hours IS NOT NULL AND julianday('now')-julianday(delivered_at)>=cod_hours/24.0;

-- Availability alert is a separate opt-in. No existing vote is converted into an email subscription.
CREATE TABLE magic_vote_notification_settings (
 candidate_id TEXT PRIMARY KEY REFERENCES magic_vote_candidates(id),
 product_id TEXT REFERENCES products(id),
 activated_at TEXT,
 activated_by TEXT REFERENCES admin_users(id),
 CHECK((activated_at IS NULL AND activated_by IS NULL) OR (activated_at IS NOT NULL AND activated_by IS NOT NULL AND product_id IS NOT NULL))
);
CREATE TABLE magic_vote_notification_subscriptions (
 id TEXT PRIMARY KEY,
 candidate_id TEXT NOT NULL REFERENCES magic_vote_candidates(id),
 email_hash TEXT NOT NULL,
 email_ciphertext TEXT NOT NULL,
 locale TEXT NOT NULL CHECK(locale IN('ro','en')),
 voter_hash TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN('pending','sending','sent','unsubscribed','review')),
 created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 sent_at TEXT,
 UNIQUE(candidate_id,email_hash)
);
CREATE INDEX magic_vote_notification_pending ON magic_vote_notification_subscriptions(candidate_id,state);
UPDATE schema_metadata SET value='154',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
