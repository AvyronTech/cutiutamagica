-- Keep editable copy, enable flags and administrator revisions when extending the allowed codes.
CREATE TABLE customer_email_templates_next (
  code TEXT PRIMARY KEY CHECK(code IN ('order_confirmation','order_shipped','order_review',
    'order_owner_notification','return_acknowledgement','return_owner_notification')),
  name TEXT NOT NULL, audience TEXT NOT NULL CHECK(audience IN ('customer','partner','internal')),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  subject_template TEXT NOT NULL, text_template TEXT NOT NULL,
  updated_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
INSERT INTO customer_email_templates_next SELECT code,name,audience,enabled,subject_template,text_template,updated_by,updated_at FROM email_templates;
DROP TABLE email_templates;
ALTER TABLE customer_email_templates_next RENAME TO email_templates;

UPDATE email_templates SET text_template='Bună, {{customer_name}}!' || char(10)||char(10)||
  'Îți mulțumim pentru comanda {{order_number}}. {{listening_note}}' || char(10)||char(10)||
  'Îți scriem din nou când coletul pleacă la drum.'
WHERE code='order_confirmation' AND updated_by IS NULL AND text_template=
  'Bună, {{customer_name}}!' || char(10)||char(10)||
  'Mulțumim că ai ales Cutiuța Magică. Am primit comanda {{order_number}}, în valoare de {{total}}.' || char(10)||char(10)||
  'Pregătim cu grijă următorii pași și îți trimitem vești când este gata de expediere.' || char(10)||char(10)||
  'Cu drag,' || char(10)||'Echipa Cutiuța Magică';
UPDATE email_templates SET text_template='Bună, {{customer_name}}!' || char(10)||char(10)||
  'Coletul pentru comanda {{order_number}} a plecat de la noi. {{delivery_note}}'
WHERE code='order_shipped' AND updated_by IS NULL AND text_template=
  'Bună, {{customer_name}}!' || char(10)||char(10)||
  'Comanda {{order_number}} a fost predată pentru livrare. Îți mulțumim că ne-ai ales.' || char(10)||char(10)||
  'Poți vedea comenzile tale în contul Cutiuța Magică. Dacă ai nevoie de ajutor, răspunde la acest e-mail.' || char(10)||char(10)||
  'Echipa Cutiuța Magică';
INSERT INTO email_templates(code,name,audience,subject_template,text_template) VALUES
 ('order_review','Părerea clientului după livrare','customer','Cum ți s-a părut comanda {{order_number}}?',
 'Bună, {{customer_name}}!' || char(10)||char(10)||
 '{{listening_note}} Dacă ai un minut, ne-ar plăcea să aflăm ce ți-a plăcut sau ce am putea îmbunătăți. Poți scrie pe pagina produsului ori ne poți răspunde aici.' || char(10)||char(10)||
 'Îți mulțumim pentru fiecare rând. Părerea ta îi ajută și pe cei care își aleg prima cutiuță.');

-- Both the courier feed and manual fulfillment transitions write the same unique job.
CREATE VIEW customer_delivery_email_event AS SELECT id AS order_id, fulfillment_status AS milestone, updated_at AS occurred_at FROM orders WHERE 0;
CREATE TRIGGER schedule_customer_delivery_email INSTEAD OF INSERT ON customer_delivery_email_event
WHEN NEW.milestone IN ('shipped','delivered')
BEGIN
  INSERT INTO outbox_events(id,aggregate_type,aggregate_id,event_type,destination,payload_json,available_at)
  SELECT 'customer-email:' || NEW.milestone || ':' || o.id,'order',o.id,NEW.milestone,
    CASE NEW.milestone WHEN 'shipped' THEN 'customer.shipped' ELSE 'customer.review' END,'{}',
    strftime('%Y-%m-%dT%H:%M:%fZ',NEW.occurred_at,CASE NEW.milestone WHEN 'delivered' THEN '+48 hours' ELSE '+0 seconds' END)
  FROM orders o WHERE o.id=NEW.order_id AND o.channel_id='channel_website' AND o.order_status!='cancelled'
    AND o.customer_email IS NOT NULL AND (NEW.milestone!='delivered' OR NOT EXISTS(
      SELECT 1 FROM order_tags WHERE order_id=o.id AND tag='review_email_declined'))
  ON CONFLICT(aggregate_type,aggregate_id,event_type,destination) DO NOTHING;
END;
CREATE TRIGGER customer_email_order_transition AFTER UPDATE OF fulfillment_status ON orders
WHEN OLD.fulfillment_status != NEW.fulfillment_status AND NEW.fulfillment_status IN ('shipped','delivered')
BEGIN
  INSERT INTO customer_delivery_email_event VALUES(NEW.id,NEW.fulfillment_status,strftime('%Y-%m-%dT%H:%M:%fZ','now'));
END;
CREATE TRIGGER customer_email_shipment_transition AFTER UPDATE OF status ON shipments
WHEN OLD.status!=NEW.status AND NEW.status IN ('picked_up','in_transit','delivered')
  AND (NEW.status!='delivered' OR NOT EXISTS(SELECT 1 FROM shipments WHERE order_id=NEW.order_id AND status NOT IN('delivered','cancelled')))
BEGIN
  INSERT INTO customer_delivery_email_event VALUES(NEW.order_id,
    CASE WHEN NEW.status='delivered' THEN 'delivered' ELSE 'shipped' END,
    COALESCE(CASE WHEN NEW.status='delivered' THEN NEW.delivered_at ELSE NEW.shipped_at END,strftime('%Y-%m-%dT%H:%M:%fZ','now')));
END;
ALTER TABLE shipments ADD COLUMN tracking_checked_at TEXT;
UPDATE schema_metadata SET value='99',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
