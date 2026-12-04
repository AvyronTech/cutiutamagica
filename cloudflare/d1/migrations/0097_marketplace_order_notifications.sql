-- Keep the notification in the same transaction as the marketplace order.
-- Existing notifications retain their read and dismissed state.
CREATE TRIGGER marketplace_order_notification_on_insert
AFTER INSERT ON orders
WHEN NEW.channel_id IN ('channel_trendyol', 'channel_emag')
  AND NEW.external_order_id IS NOT NULL AND NEW.external_order_id != ''
  AND NEW.order_status IN ('pending', 'processing')
  AND NEW.fulfillment_status IN ('unfulfilled', 'reserved')
BEGIN
  INSERT INTO admin_notifications (
    id, notification_type, severity, title, message, entity_type, entity_id,
    channel_id, deduplication_key, action_url
  ) VALUES (
    'marketplace-order:' || NEW.id, 'order', 'info',
    CASE NEW.channel_id WHEN 'channel_trendyol' THEN 'Comandă nouă Trendyol' ELSE 'Comandă nouă eMAG' END,
    NEW.order_number || ' · Deschide comanda pentru detalii și documente.',
    'order', NEW.id, NEW.channel_id, 'marketplace-order:' || NEW.id,
    '/admin/orders?orderId=' || NEW.id
  ) ON CONFLICT(deduplication_key) DO NOTHING;
END;

-- Recover active imported orders from before this trigger.
INSERT INTO admin_notifications (
  id, notification_type, severity, title, message, entity_type, entity_id,
  channel_id, deduplication_key, action_url
)
SELECT 'marketplace-order:' || o.id, 'order', 'info',
  CASE o.channel_id WHEN 'channel_trendyol' THEN 'Comandă nouă Trendyol' ELSE 'Comandă nouă eMAG' END,
  o.order_number || ' · Deschide comanda pentru detalii și documente.',
  'order', o.id, o.channel_id, 'marketplace-order:' || o.id,
  '/admin/orders?orderId=' || o.id
FROM orders o
WHERE o.order_status IN ('pending', 'processing')
  AND o.fulfillment_status IN ('unfulfilled', 'reserved')
  AND (
    (o.channel_id = 'channel_trendyol' AND EXISTS (
      SELECT 1 FROM marketplace_order_sources src WHERE src.order_id = o.id AND src.provider = 'trendyol'
    ))
    OR (o.channel_id = 'channel_emag' AND EXISTS (
      SELECT 1 FROM emag_order_sources src WHERE src.order_id = o.id
    ))
  )
ON CONFLICT(deduplication_key) DO NOTHING;

UPDATE schema_metadata SET value='97',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
