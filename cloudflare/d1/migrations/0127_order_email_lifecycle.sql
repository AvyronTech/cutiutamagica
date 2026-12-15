-- Record confirmation with the order, never as a side effect of account creation.
CREATE TRIGGER website_email_order_accepted AFTER INSERT ON orders
WHEN NEW.channel_id='channel_website' AND NEW.order_status!='cancelled'
  AND NEW.payment_method_requested='cash_on_delivery' AND trim(COALESCE(NEW.customer_email,''))!=''
BEGIN
  INSERT INTO outbox_events(id,aggregate_type,aggregate_id,event_type,destination,payload_json)
  VALUES('customer-email:confirmation:'||NEW.id,'order',NEW.id,'order.created','customer.confirmation','{}')
  ON CONFLICT(aggregate_type,aggregate_id,event_type,destination) DO NOTHING;
END;

CREATE TRIGGER website_email_payment_accepted AFTER UPDATE OF payment_status,paid_bani ON orders
WHEN NEW.channel_id='channel_website' AND NEW.order_status!='cancelled'
  AND NEW.payment_method_requested='card' AND NEW.payment_status='paid' AND NEW.paid_bani=NEW.total_bani
  AND (OLD.payment_status!='paid' OR OLD.paid_bani!=NEW.total_bani)
  AND trim(COALESCE(NEW.customer_email,''))!=''
BEGIN
  INSERT INTO outbox_events(id,aggregate_type,aggregate_id,event_type,destination,payload_json)
  VALUES('customer-email:confirmation:'||NEW.id,'order',NEW.id,'order.created','customer.confirmation','{}')
  ON CONFLICT(aggregate_type,aggregate_id,event_type,destination) DO NOTHING;
END;

-- Distinguish an office status or an AWB label from a carrier scan.
DROP TRIGGER customer_email_order_transition;
DROP TRIGGER customer_email_shipment_transition;
DROP TRIGGER schedule_customer_delivery_email;
DROP VIEW customer_delivery_email_event;
CREATE TRIGGER customer_email_shipment_transition AFTER UPDATE OF status ON shipments
WHEN OLD.status!=NEW.status AND NEW.provider='smartship' AND NEW.tracking_checked_at IS NOT NULL
  AND NEW.tracking_checked_at=NEW.updated_at
  AND ((NEW.status IN ('picked_up','in_transit') AND NEW.shipped_at IS NOT NULL)
    OR (NEW.status='delivered' AND NEW.delivered_at IS NOT NULL
      AND NOT EXISTS(SELECT 1 FROM shipments WHERE order_id=NEW.order_id
        AND (status NOT IN('delivered','cancelled') OR (status='delivered' AND delivered_at IS NULL)))))
BEGIN
  INSERT INTO outbox_events(id,aggregate_type,aggregate_id,event_type,destination,payload_json,available_at)
  SELECT 'customer-email:' || CASE NEW.status WHEN 'delivered' THEN 'delivered' ELSE 'shipped' END || ':' || o.id,
    'order',o.id,CASE NEW.status WHEN 'delivered' THEN 'delivered' ELSE 'shipped' END,
    CASE NEW.status WHEN 'delivered' THEN 'customer.review' ELSE 'customer.shipped' END,
    '{}',CASE WHEN NEW.status='delivered' THEN
      strftime('%Y-%m-%dT%H:%M:%fZ',(SELECT MAX(delivered_at) FROM shipments
        WHERE order_id=o.id AND status='delivered'),'+48 hours')
      ELSE strftime('%Y-%m-%dT%H:%M:%fZ','now') END
  FROM orders o WHERE o.id=NEW.order_id AND o.channel_id='channel_website' AND o.order_status!='cancelled'
    AND trim(COALESCE(o.customer_email,''))!=''
    AND NOT EXISTS(SELECT 1 FROM order_tags WHERE order_id=o.id AND
      (tag IN ('delivery_refused','customer_email_suppressed') OR (NEW.status='delivered' AND tag='review_email_declined')))
  ON CONFLICT(aggregate_type,aggregate_id,event_type,destination) DO UPDATE SET
    available_at=excluded.available_at,status='pending',last_error_code=NULL,completed_at=NULL
  WHERE outbox_events.last_error_code='EMAIL_CARRIER_NOT_CONFIRMED';
END;

-- Preserve existing administrator edits and enable switches.
UPDATE email_templates SET
  subject_template='Am primit comanda ta {{order_number}}',
  text_template='Bună, {{customer_name}}!'||char(10)||char(10)||
    'Mulțumim că ai ales Cutiuța Magică. Am înregistrat comanda {{order_number}}. {{listening_note}}'||char(10)||char(10)||
    'Mai jos găsești sumarul. Îți scriem din nou când curierul confirmă preluarea coletului.'
WHERE code='order_confirmation' AND updated_by IS NULL;
UPDATE email_templates SET
  subject_template='Curierul a preluat comanda {{order_number}}',
  text_template='Bună, {{customer_name}}!'||char(10)||char(10)||
    'Curierul a preluat coletul pentru comanda {{order_number}}. {{delivery_note}}'
WHERE code='order_shipped' AND updated_by IS NULL;
UPDATE email_templates SET
  subject_template='Cum se aude cutiuța ta? · {{order_number}}',
  text_template='Bună, {{customer_name}}!'||char(10)||char(10)||
    '{{listening_note}} Dacă ai un minut, ne-ar bucura câteva cuvinte despre cutiuța ta. Spune-ne ce ți-a plăcut sau ce am putea îmbunătăți.'||char(10)||char(10)||
    'Mulțumim că ne-ai făcut loc în povestea ta.'
WHERE code='order_review' AND updated_by IS NULL;

-- Record verified delivery events separately from API acceptance.
ALTER TABLE provider_operations ADD COLUMN email_delivery_status TEXT
  CHECK(email_delivery_status IN ('delivered','bounced','complained'));
ALTER TABLE provider_operations ADD COLUMN email_delivery_at TEXT;
CREATE INDEX provider_operations_resend_delivery_idx ON provider_operations(external_id)
  WHERE provider='resend' AND operation_type='email.send' AND external_id IS NOT NULL;

UPDATE schema_metadata SET value='127',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
