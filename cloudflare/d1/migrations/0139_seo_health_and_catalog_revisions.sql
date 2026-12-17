-- SEO cache versions are derived from the commercial source of truth.
-- No historical catalog or order rows are rewritten.
CREATE TABLE seo_document_revisions (
  key TEXT PRIMARY KEY,
  revision INTEGER NOT NULL DEFAULT 0 CHECK(revision >= 0),
  changed_at TEXT
);
INSERT INTO seo_document_revisions(key) VALUES('catalog'),('shipping');

-- Keep current checks and deduplicated issues; history holds summaries only.
CREATE TABLE seo_health_targets (
  path TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK(kind IN ('page','document','image','private','redirect')),
  expected_json TEXT NOT NULL CHECK(json_valid(expected_json)),
  next_check_at INTEGER NOT NULL,
  last_checked_at INTEGER,
  lease_token TEXT,
  lease_until INTEGER,
  last_status INTEGER,
  observed_json TEXT CHECK(observed_json IS NULL OR json_valid(observed_json))
);
CREATE INDEX seo_health_due ON seo_health_targets(next_check_at,lease_until);
CREATE TABLE seo_health_issues (
  path TEXT NOT NULL REFERENCES seo_health_targets(path) ON DELETE CASCADE,
  code TEXT NOT NULL,
  severity TEXT NOT NULL CHECK(severity IN ('critical','high','medium','low')),
  description TEXT NOT NULL,
  cause TEXT NOT NULL,
  impact TEXT NOT NULL,
  recommendation TEXT NOT NULL,
  first_detected_at INTEGER NOT NULL,
  last_checked_at INTEGER NOT NULL,
  resolved_at INTEGER,
  PRIMARY KEY(path,code)
);
CREATE INDEX seo_health_active_issues ON seo_health_issues(resolved_at,severity);
CREATE TABLE seo_health_history (
  path TEXT NOT NULL,
  checked_at INTEGER NOT NULL,
  status INTEGER,
  issue_count INTEGER NOT NULL,
  PRIMARY KEY(path,checked_at)
);
CREATE INDEX seo_health_history_expiry ON seo_health_history(checked_at);
CREATE TABLE seo_health_control (
  id INTEGER PRIMARY KEY CHECK(id=1),
  catalog_revision INTEGER NOT NULL DEFAULT -1,
  synced_at INTEGER NOT NULL DEFAULT 0,
  requested_at INTEGER NOT NULL DEFAULT 0
);
INSERT INTO seo_health_control(id) VALUES(1);

CREATE TRIGGER seo_revision_products_insert AFTER INSERT ON products
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||NEW.id,1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||NEW.id IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_products_delete AFTER DELETE ON products
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||OLD.id,1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||OLD.id IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_products_update AFTER UPDATE OF slug,status,name,tagline,short_description,description,story,category,brand,mechanism_type,material,dimensions_text,seo_title,seo_description,search_terms,published_at,storefront_state,landing_collection,landing_order,is_featured,release_note,details_json,discovery_json,short_name,editorial_json ON products
WHEN OLD.slug IS NOT NEW.slug OR OLD.status IS NOT NEW.status OR OLD.name IS NOT NEW.name OR OLD.tagline IS NOT NEW.tagline OR OLD.short_description IS NOT NEW.short_description OR OLD.description IS NOT NEW.description OR OLD.story IS NOT NEW.story OR OLD.category IS NOT NEW.category OR OLD.brand IS NOT NEW.brand OR OLD.mechanism_type IS NOT NEW.mechanism_type OR OLD.material IS NOT NEW.material OR OLD.dimensions_text IS NOT NEW.dimensions_text OR OLD.seo_title IS NOT NEW.seo_title OR OLD.seo_description IS NOT NEW.seo_description OR OLD.search_terms IS NOT NEW.search_terms OR OLD.published_at IS NOT NEW.published_at OR OLD.storefront_state IS NOT NEW.storefront_state OR OLD.landing_collection IS NOT NEW.landing_collection OR OLD.landing_order IS NOT NEW.landing_order OR OLD.is_featured IS NOT NEW.is_featured OR OLD.release_note IS NOT NEW.release_note OR OLD.details_json IS NOT NEW.details_json OR OLD.discovery_json IS NOT NEW.discovery_json OR OLD.short_name IS NOT NEW.short_name OR OLD.editorial_json IS NOT NEW.editorial_json
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||NEW.id,1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||NEW.id IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_product_variants_insert AFTER INSERT ON product_variants
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||NEW.product_id,1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||NEW.product_id IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_product_variants_delete AFTER DELETE ON product_variants
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||OLD.product_id,1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||OLD.product_id IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_product_variants_update AFTER UPDATE OF sku,ean_gtin,mpn,melody_id,status,inventory_policy,sort_order ON product_variants
WHEN OLD.sku IS NOT NEW.sku OR OLD.ean_gtin IS NOT NEW.ean_gtin OR OLD.mpn IS NOT NEW.mpn OR OLD.melody_id IS NOT NEW.melody_id OR OLD.status IS NOT NEW.status OR OLD.inventory_policy IS NOT NEW.inventory_policy OR OLD.sort_order IS NOT NEW.sort_order
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||NEW.product_id,1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||NEW.product_id IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_product_media_insert AFTER INSERT ON product_media
WHEN (NEW.public_access=1 AND NEW.status='active')
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||NEW.product_id,1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||NEW.product_id IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_product_media_delete AFTER DELETE ON product_media
WHEN (OLD.public_access=1 AND OLD.status='active')
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||OLD.product_id,1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||OLD.product_id IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_product_media_update AFTER UPDATE OF media_type,source_url,r2_key,status,public_access,rights_status,sort_order,is_primary,usage_type,alt_text,title ON product_media
WHEN ((OLD.public_access=1 AND OLD.status='active') OR (NEW.public_access=1 AND NEW.status='active')) AND (OLD.media_type IS NOT NEW.media_type OR OLD.source_url IS NOT NEW.source_url OR OLD.r2_key IS NOT NEW.r2_key OR OLD.status IS NOT NEW.status OR OLD.public_access IS NOT NEW.public_access OR OLD.rights_status IS NOT NEW.rights_status OR OLD.sort_order IS NOT NEW.sort_order OR OLD.is_primary IS NOT NEW.is_primary OR OLD.usage_type IS NOT NEW.usage_type OR OLD.alt_text IS NOT NEW.alt_text OR OLD.title IS NOT NEW.title)
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||NEW.product_id,1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||NEW.product_id IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_price_list_items_insert AFTER INSERT ON price_list_items
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||(SELECT product_id FROM product_variants WHERE id=NEW.variant_id),1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||(SELECT product_id FROM product_variants WHERE id=NEW.variant_id) IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_price_list_items_delete AFTER DELETE ON price_list_items
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||(SELECT product_id FROM product_variants WHERE id=OLD.variant_id),1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||(SELECT product_id FROM product_variants WHERE id=OLD.variant_id) IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_price_list_items_update AFTER UPDATE OF price_bani,compare_at_bani,price_list_id,min_quantity ON price_list_items
WHEN OLD.price_bani IS NOT NEW.price_bani OR OLD.compare_at_bani IS NOT NEW.compare_at_bani OR OLD.price_list_id IS NOT NEW.price_list_id OR OLD.min_quantity IS NOT NEW.min_quantity
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||(SELECT product_id FROM product_variants WHERE id=NEW.variant_id),1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||(SELECT product_id FROM product_variants WHERE id=NEW.variant_id) IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_channel_listings_insert AFTER INSERT ON channel_listings
WHEN NEW.channel_id='channel_website'
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||NEW.product_id,1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||NEW.product_id IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_channel_listings_delete AFTER DELETE ON channel_listings
WHEN OLD.channel_id='channel_website'
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||OLD.product_id,1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||OLD.product_id IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_channel_listings_update AFTER UPDATE OF status,variant_id,channel_id ON channel_listings
WHEN (OLD.channel_id='channel_website' OR NEW.channel_id='channel_website') AND (OLD.status IS NOT NEW.status OR OLD.variant_id IS NOT NEW.variant_id OR OLD.channel_id IS NOT NEW.channel_id)
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||NEW.product_id,1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||NEW.product_id IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_inventory_levels_insert AFTER INSERT ON inventory_levels
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||(SELECT product_id FROM product_variants WHERE id=NEW.variant_id),1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||(SELECT product_id FROM product_variants WHERE id=NEW.variant_id) IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_inventory_levels_delete AFTER DELETE ON inventory_levels
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||(SELECT product_id FROM product_variants WHERE id=OLD.variant_id),1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||(SELECT product_id FROM product_variants WHERE id=OLD.variant_id) IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_inventory_levels_update AFTER UPDATE OF on_hand_quantity,reserved_quantity,safety_stock_quantity ON inventory_levels
WHEN MIN(5,MAX(0,OLD.on_hand_quantity-OLD.reserved_quantity-OLD.safety_stock_quantity)) IS NOT MIN(5,MAX(0,NEW.on_hand_quantity-NEW.reserved_quantity-NEW.safety_stock_quantity))
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||(SELECT product_id FROM product_variants WHERE id=NEW.variant_id),1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||(SELECT product_id FROM product_variants WHERE id=NEW.variant_id) IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_price_reference_evidence_insert AFTER INSERT ON price_reference_evidence
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||(SELECT v.product_id FROM price_list_items pi JOIN product_variants v ON v.id=pi.variant_id WHERE pi.id=NEW.price_item_id),1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||(SELECT v.product_id FROM price_list_items pi JOIN product_variants v ON v.id=pi.variant_id WHERE pi.id=NEW.price_item_id) IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_price_reference_evidence_delete AFTER DELETE ON price_reference_evidence
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||(SELECT v.product_id FROM price_list_items pi JOIN product_variants v ON v.id=pi.variant_id WHERE pi.id=OLD.price_item_id),1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||(SELECT v.product_id FROM price_list_items pi JOIN product_variants v ON v.id=pi.variant_id WHERE pi.id=OLD.price_item_id) IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_price_reference_evidence_update AFTER UPDATE OF reference_bani ON price_reference_evidence
WHEN OLD.reference_bani IS NOT NEW.reference_bani
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||(SELECT v.product_id FROM price_list_items pi JOIN product_variants v ON v.id=pi.variant_id WHERE pi.id=NEW.price_item_id),1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||(SELECT v.product_id FROM price_list_items pi JOIN product_variants v ON v.id=pi.variant_id WHERE pi.id=NEW.price_item_id) IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_product_reviews_update AFTER UPDATE OF status,featured,body,rating,photo_r2_key ON product_reviews
WHEN NEW.review_scope='product' AND (OLD.status='approved' OR NEW.status='approved') AND (OLD.status IS NOT NEW.status OR OLD.featured IS NOT NEW.featured OR OLD.body IS NOT NEW.body OR OLD.rating IS NOT NEW.rating OR OLD.photo_r2_key IS NOT NEW.photo_r2_key)
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'product:'||NEW.product_id,1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'product:'||NEW.product_id IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'catalog',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'catalog' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

CREATE TRIGGER seo_revision_shipping_policy_configs_update AFTER UPDATE OF free_over_bani,standard_price_bani,locker_price_bani,easybox_enabled,validation_status,currency,allowed_countries_json ON shipping_policy_configs
WHEN NEW.code='RO_STANDARD' AND (OLD.free_over_bani IS NOT NEW.free_over_bani OR OLD.standard_price_bani IS NOT NEW.standard_price_bani OR OLD.locker_price_bani IS NOT NEW.locker_price_bani OR OLD.easybox_enabled IS NOT NEW.easybox_enabled OR OLD.validation_status IS NOT NEW.validation_status OR OLD.currency IS NOT NEW.currency OR OLD.allowed_countries_json IS NOT NEW.allowed_countries_json)
BEGIN
  INSERT INTO seo_document_revisions(key,revision,changed_at)
  SELECT 'shipping',1,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE 'shipping' IS NOT NULL
  ON CONFLICT(key) DO UPDATE SET revision=revision+1, changed_at=excluded.changed_at;
END;

UPDATE schema_metadata SET value='139',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
