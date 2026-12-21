-- Reuse the existing revision-key invalidation when the public melody changes.
CREATE TRIGGER seo_revision_audio_config_insert AFTER INSERT ON product_audio_config
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  VALUES('product:'||NEW.product_id,1,strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        ('catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  ON CONFLICT(key) DO UPDATE SET revision=revision+1,changed_at=excluded.changed_at;
END;
CREATE TRIGGER seo_revision_audio_config_update AFTER UPDATE OF display_name,media_id,status,public_enabled ON product_audio_config
WHEN OLD.display_name IS NOT NEW.display_name OR OLD.media_id IS NOT NEW.media_id OR OLD.status IS NOT NEW.status OR OLD.public_enabled IS NOT NEW.public_enabled
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  VALUES('product:'||NEW.product_id,1,strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        ('catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  ON CONFLICT(key) DO UPDATE SET revision=revision+1,changed_at=excluded.changed_at;
END;
CREATE TRIGGER seo_revision_audio_config_delete AFTER DELETE ON product_audio_config
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  VALUES('product:'||OLD.product_id,1,strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        ('catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  ON CONFLICT(key) DO UPDATE SET revision=revision+1,changed_at=excluded.changed_at;
END;
CREATE TRIGGER seo_revision_melody_title_update AFTER UPDATE OF title ON melodies
WHEN OLD.title IS NOT NEW.title
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT DISTINCT 'product:'||product_id,1,strftime('%Y-%m-%dT%H:%M:%fZ','now')
    FROM product_variants WHERE melody_id=NEW.id
  ON CONFLICT(key) DO UPDATE SET revision=revision+1,changed_at=excluded.changed_at;
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='catalog';
END;

-- A change to a site's active price list or stock location changes orderability even
-- when individual price/inventory rows did not change. Only dependent products are touched.
CREATE TRIGGER seo_revision_website_price_list_update AFTER UPDATE OF status,priority,starts_at,ends_at,currency,channel_id ON price_lists
WHEN (OLD.channel_id='channel_website' OR NEW.channel_id='channel_website') AND
  (OLD.status IS NOT NEW.status OR OLD.priority IS NOT NEW.priority OR OLD.starts_at IS NOT NEW.starts_at OR OLD.ends_at IS NOT NEW.ends_at OR OLD.currency IS NOT NEW.currency OR OLD.channel_id IS NOT NEW.channel_id)
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT DISTINCT 'product:'||v.product_id,1,strftime('%Y-%m-%dT%H:%M:%fZ','now')
    FROM price_list_items pi JOIN product_variants v ON v.id=pi.variant_id WHERE pi.price_list_id=NEW.id
  ON CONFLICT(key) DO UPDATE SET revision=revision+1,changed_at=excluded.changed_at;
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='catalog';
END;
CREATE TRIGGER seo_revision_stock_location_update AFTER UPDATE OF active ON stock_locations
WHEN OLD.active IS NOT NEW.active
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT DISTINCT 'product:'||v.product_id,1,strftime('%Y-%m-%dT%H:%M:%fZ','now')
    FROM inventory_levels il JOIN product_variants v ON v.id=il.variant_id WHERE il.location_id=NEW.id
  ON CONFLICT(key) DO UPDATE SET revision=revision+1,changed_at=excluded.changed_at;
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='catalog';
END;
-- The Melodies routes expand the canonical discovery inventory.
UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='catalog';
UPDATE schema_metadata SET value='152',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
