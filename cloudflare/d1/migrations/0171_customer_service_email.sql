-- Only new, verified sign-ups and submitted requests. Never replay historical rows.
CREATE TRIGGER customer_welcome_email AFTER INSERT ON review_accounts
WHEN NEW.status='active' AND trim(NEW.email)!=''
BEGIN
  INSERT INTO outbox_events(id,aggregate_type,aggregate_id,event_type,destination,payload_json)
  VALUES('customer-email:welcome:'||NEW.id,'account',NEW.id,'account.created','customer.welcome','{}')
  ON CONFLICT(aggregate_type,aggregate_id,event_type,destination) DO NOTHING;
END;

CREATE TRIGGER corporate_request_email AFTER INSERT ON corporate_requests
WHEN NEW.status='requested'
BEGIN
  INSERT INTO outbox_events(id,aggregate_type,aggregate_id,event_type,destination,payload_json)
  VALUES('customer-email:corporate:'||NEW.id,'corporate_request',NEW.id,'corporate.received','customer.corporate','{}')
  ON CONFLICT(aggregate_type,aggregate_id,event_type,destination) DO NOTHING;
END;

-- Website COD already has its own confirmation trigger. A quote alone isn't an order.
CREATE TRIGGER corporate_order_email AFTER UPDATE OF order_id ON corporate_requests
WHEN NEW.status='ordered' AND OLD.order_id IS NULL AND EXISTS (
  SELECT 1 FROM orders WHERE id=NEW.order_id AND channel_id='channel_website'
    AND payment_method_requested='bank_transfer' AND order_status NOT IN ('cancelled','draft')
    AND trim(customer_email)!='')
BEGIN
  INSERT INTO outbox_events(id,aggregate_type,aggregate_id,event_type,destination,payload_json)
  VALUES('customer-email:confirmation:'||NEW.order_id,'order',NEW.order_id,'order.created','customer.confirmation','{}')
  ON CONFLICT(aggregate_type,aggregate_id,event_type,destination) DO NOTHING;
END;

CREATE TRIGGER personalization_request_email AFTER INSERT ON personalization_requests
WHEN NEW.status='received'
BEGIN
  INSERT INTO outbox_events(id,aggregate_type,aggregate_id,event_type,destination,payload_json)
  VALUES('customer-email:personalization:'||NEW.id,'personalization_request',NEW.id,'personalization.received','customer.personalization','{}')
  ON CONFLICT(aggregate_type,aggregate_id,event_type,destination) DO NOTHING;
END;

CREATE TRIGGER personalization_production_email AFTER UPDATE OF status ON personalization_requests
WHEN OLD.status='approved' AND NEW.status='in_production'
BEGIN
  INSERT INTO outbox_events(id,aggregate_type,aggregate_id,event_type,destination,payload_json)
  VALUES('customer-email:production:'||NEW.id,'personalization_request',NEW.id,'personalization.started','customer.production','{}')
  ON CONFLICT(aggregate_type,aggregate_id,event_type,destination) DO NOTHING;
END;

-- A standard catalogue unit can also have a serial. Notify only for commissioned work.
-- Multiple units, stage changes and retries share a single order-level event.
CREATE TRIGGER studio_work_started_email AFTER INSERT ON studio_operations
WHEN NEW.stage IN ('graphics','print','assembly')
BEGIN
  INSERT INTO outbox_events(id,aggregate_type,aggregate_id,event_type,destination,payload_json)
  SELECT 'customer-email:atelier:'||o.id,'order',o.id,'studio.started','customer.atelier','{}'
  FROM product_serials s JOIN order_items i ON i.id=s.order_item_id JOIN orders o ON o.id=i.order_id
  WHERE s.id=NEW.serial_id AND i.studio_configuration_id IS NOT NULL
    AND o.channel_id='channel_website' AND o.order_status NOT IN ('cancelled','draft')
    AND trim(o.customer_email)!=''
  ON CONFLICT(aggregate_type,aggregate_id,event_type,destination) DO NOTHING;
END;

UPDATE schema_metadata SET value='171',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE key='schema_version';
