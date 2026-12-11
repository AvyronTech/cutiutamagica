ALTER TABLE trendyol_sync_state ADD COLUMN order_page_size INTEGER NOT NULL DEFAULT 1
  CHECK (order_page_size BETWEEN 1 AND 3);
ALTER TABLE trendyol_sync_state ADD COLUMN stock_sweep_after_sku TEXT;

CREATE TABLE trendyol_sync_slots (
  job_key TEXT PRIMARY KEY,
  last_slot INTEGER NOT NULL
);

CREATE INDEX marketplace_inventory_provider_sku_idx ON marketplace_inventory_snapshots(provider,sku);
CREATE INDEX order_items_variant_order_idx ON order_items(variant_id,order_id);

UPDATE schema_metadata SET value='114',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE key='schema_version';
