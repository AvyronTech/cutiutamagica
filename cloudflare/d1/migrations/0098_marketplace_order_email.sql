-- Only new marketplace orders enter the e-mail outbox. Reimports update the original order.
CREATE TRIGGER marketplace_order_owner_email
AFTER INSERT ON orders
WHEN NEW.channel_id IN (SELECT id FROM sales_channels WHERE channel_type='marketplace')
  AND NEW.order_status IN ('pending','confirmed','processing')
  AND NEW.fulfillment_status IN ('unfulfilled','reserved','picking','packed')
BEGIN
  INSERT INTO outbox_events (id,aggregate_type,aggregate_id,event_type,destination,payload_json)
  VALUES ('marketplace-email:' || NEW.id,'order',NEW.id,'order.created','marketplace.owner_email','{}')
  ON CONFLICT(aggregate_type,aggregate_id,event_type,destination) DO NOTHING;
END;
UPDATE schema_metadata SET value='98',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
