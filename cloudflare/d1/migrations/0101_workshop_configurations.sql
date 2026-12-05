CREATE TABLE studio_images(
 id TEXT PRIMARY KEY,account_id TEXT NOT NULL REFERENCES review_accounts(id),
 storage_key TEXT NOT NULL UNIQUE, width INTEGER NOT NULL,height INTEGER NOT NULL,bytes INTEGER NOT NULL,
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','ready')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX studio_images_owner ON studio_images(account_id,created_at);
CREATE TABLE studio_configurations(
 id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES review_accounts(id),body_id TEXT NOT NULL REFERENCES products(id),
 profile_version INTEGER NOT NULL, mechanism_id TEXT NOT NULL REFERENCES product_variants(id),
 inside_id TEXT REFERENCES studio_images(id),outside_id TEXT REFERENCES studio_images(id),original_id TEXT REFERENCES studio_images(id),
 snapshot_json TEXT NOT NULL CHECK(json_valid(snapshot_json)), total_bani INTEGER NOT NULL CHECK(total_bani>0),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(body_id,profile_version) REFERENCES studio_profile_versions(product_id,version)
);
CREATE INDEX studio_configurations_owner ON studio_configurations(account_id,created_at);
CREATE TRIGGER studio_configurations_immutable BEFORE UPDATE ON studio_configurations BEGIN SELECT RAISE(ABORT,'IMMUTABLE_CONFIGURATION'); END;
CREATE TRIGGER studio_configurations_images BEFORE INSERT ON studio_configurations BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM studio_images WHERE id IN (NEW.inside_id,NEW.outside_id,NEW.original_id) AND (account_id!=NEW.account_id OR state!='ready')) THEN RAISE(ABORT,'PRIVATE_IMAGE') END;
END;
ALTER TABLE order_items ADD COLUMN studio_configuration_id TEXT REFERENCES studio_configurations(id) ON DELETE RESTRICT;
CREATE INDEX order_items_studio_configuration ON order_items(studio_configuration_id) WHERE studio_configuration_id IS NOT NULL;
CREATE TRIGGER order_items_studio_immutable BEFORE UPDATE OF personalization_json,studio_configuration_id,product_id,variant_id,quantity ON order_items
WHEN OLD.studio_configuration_id IS NOT NULL BEGIN SELECT RAISE(ABORT,'IMMUTABLE_ORDER_STUDIO'); END;

ALTER TABLE product_serials ADD COLUMN studio_unit INTEGER CHECK(studio_unit>0);
ALTER TABLE product_serials ADD COLUMN public_token TEXT;
ALTER TABLE product_serials ADD COLUMN public_snapshot TEXT CHECK(public_snapshot IS NULL OR json_valid(public_snapshot));
CREATE UNIQUE INDEX product_serials_public_token ON product_serials(public_token) WHERE public_token IS NOT NULL;
CREATE UNIQUE INDEX product_serials_order_unit ON product_serials(order_item_id,studio_unit) WHERE studio_unit IS NOT NULL;
CREATE TRIGGER serial_public_immutable BEFORE UPDATE OF public_token,public_snapshot,serial_code,order_item_id,studio_unit ON product_serials
WHEN OLD.public_token IS NOT NULL BEGIN SELECT RAISE(ABORT,'IMMUTABLE_MAGIC_ID'); END;
CREATE TABLE studio_operations(
 serial_id TEXT NOT NULL REFERENCES product_serials(id),
 stage TEXT NOT NULL CHECK(stage IN ('validation','graphics','print','assembly','checked','packed','shipped','returned','blocked')),
 author TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 id INTEGER PRIMARY KEY AUTOINCREMENT
);
CREATE INDEX studio_operations_serial ON studio_operations(serial_id,id DESC);
-- Materialize accepted units from immutable order lines. Both COD and paid card can be retried.
CREATE VIEW studio_accepted_units AS
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<5)
SELECT oi.id line,oi.variant_id,oi.order_id,n.i unit,oi.product_name,
 oi.melody_name,p.slug,json_extract(oi.personalization_json,'$.finish') finish
FROM order_items oi JOIN orders o ON o.id=oi.order_id JOIN products p ON p.id=oi.product_id JOIN n ON n.i<=oi.quantity
WHERE oi.studio_configuration_id IS NOT NULL AND o.order_status NOT IN ('cancelled','draft') AND
 ((o.payment_method_requested='cash_on_delivery' AND o.order_status IN ('confirmed','processing','completed')) OR o.payment_status='paid');
CREATE TRIGGER studio_units_after_order AFTER UPDATE OF order_status,payment_status ON orders BEGIN
 INSERT INTO product_serials(id,variant_id,serial_code,order_item_id,studio_unit,public_token,public_snapshot)
 SELECT lower(hex(randomblob(16))),u.variant_id,'CM-'||strftime('%Y')||'-'||printf('%06d',coalesce((SELECT MAX(rowid) FROM product_serials),0)+row_number() OVER(ORDER BY u.line,u.unit)),
 u.line,u.unit,lower(hex(randomblob(16))),json_object('model',p.name,'slug',u.slug,'melody',u.melody_name,'finish',u.finish,'story',coalesce(p.story,''))
 FROM studio_accepted_units u JOIN products p ON p.slug=u.slug WHERE u.order_id=NEW.id
 AND NOT EXISTS(SELECT 1 FROM product_serials s WHERE s.order_item_id=u.line AND s.studio_unit=u.unit);
END;
UPDATE schema_metadata SET value='101' WHERE key='schema_version';

-- One physical donor supplies the replacement mechanism. When the body supplies
-- its own mechanism, the ordinary website trigger has already reserved the unit.
CREATE TRIGGER studio_validate_checkout BEFORE INSERT ON order_items WHEN NEW.studio_configuration_id IS NOT NULL BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM studio_configurations c JOIN orders o ON o.id=NEW.order_id
  JOIN review_accounts a ON a.id=c.account_id JOIN customers cu ON cu.id=o.customer_id AND (cu.account_subject=a.id OR cu.id=a.customer_id)
  JOIN studio_profile_versions sp ON sp.product_id=c.body_id AND sp.version=c.profile_version AND sp.measured=1
  JOIN studio_compatibility cp ON cp.body_product_id=c.body_id AND cp.mechanism_variant_id=c.mechanism_id AND cp.verified=1
  JOIN product_variants donor ON donor.id=c.mechanism_id AND donor.inventory_policy='deny' AND donor.status='active'
  JOIN products mp ON mp.id=donor.product_id AND mp.slug NOT LIKE 'hp-%' AND mp.slug!='got-winter'
  JOIN product_variants body ON body.id=NEW.variant_id AND body.product_id=c.body_id AND body.inventory_policy='deny'
  WHERE c.id=NEW.studio_configuration_id AND c.body_id=NEW.product_id AND c.snapshot_json=NEW.personalization_json AND
  NEW.unit_price_bani=json_extract(c.snapshot_json,'$.base') AND sp.version=(SELECT max(version) FROM studio_profile_versions WHERE product_id=c.body_id)
  AND NOT EXISTS(SELECT 1 FROM json_each(c.snapshot_json,'$.extras') j LEFT JOIN service_offerings s ON s.id=json_extract(j.value,'$.id')
    LEFT JOIN billing_prices b ON b.id=s.id||'-ron' WHERE s.status IS NOT 'active' OR b.status IS NOT 'active'
    OR b.unit_amount_bani IS NOT json_extract(j.value,'$.price') OR (s.id='studio-fragrance' AND json_extract(s.metadata_json,'$.safetyVerified') IS NOT 1))
 ) THEN RAISE(ABORT,'STUDIO_CONFIGURATION_STALE') END;
 SELECT CASE WHEN NEW.variant_id!=(SELECT mechanism_id FROM studio_configurations WHERE id=NEW.studio_configuration_id) AND
 NEW.quantity>(SELECT COALESCE(SUM(MAX(0,il.on_hand_quantity-il.reserved_quantity-il.safety_stock_quantity)),0)
 FROM inventory_levels il JOIN stock_locations sl ON sl.id=il.location_id AND sl.active=1 WHERE il.variant_id=(SELECT mechanism_id FROM studio_configurations WHERE id=NEW.studio_configuration_id))
 THEN RAISE(ABORT,'INSUFFICIENT_STOCK') END;
END;
CREATE TRIGGER studio_reserve_donor AFTER INSERT ON order_items
WHEN NEW.studio_configuration_id IS NOT NULL AND NEW.variant_id!=(SELECT mechanism_id FROM studio_configurations WHERE id=NEW.studio_configuration_id)
BEGIN
 INSERT INTO inventory_reservations(id,variant_id,location_id,order_id,quantity,status,expires_at)
 SELECT 'web_stock_donor_'||NEW.id||'_'||location_id, variant_id,location_id,NEW.order_id,MIN(avail,NEW.quantity-prior),'active',strftime('%Y-%m-%dT%H:%M:%fZ','now','+7 days')
 FROM (SELECT il.variant_id,il.location_id,MAX(0,il.on_hand_quantity-il.reserved_quantity-il.safety_stock_quantity) avail,
 COALESCE(SUM(MAX(0,il.on_hand_quantity-il.reserved_quantity-il.safety_stock_quantity)) OVER(ORDER BY il.location_id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0) prior
 FROM inventory_levels il JOIN stock_locations sl ON sl.id=il.location_id AND sl.active=1 WHERE il.variant_id=(SELECT mechanism_id FROM studio_configurations WHERE id=NEW.studio_configuration_id))
 WHERE avail>0 AND prior<NEW.quantity;
END;

DROP TRIGGER website_order_items_validate_availability;
CREATE TRIGGER website_order_items_validate_availability
BEFORE INSERT ON order_items
WHEN NEW.item_type='product' AND (SELECT channel_id FROM orders WHERE id=NEW.order_id)='channel_website'
BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM products p JOIN product_variants pv ON pv.product_id=p.id
  JOIN channel_listings cl ON cl.product_id=p.id AND cl.variant_id=pv.id AND cl.channel_id='channel_website'
  WHERE p.id=NEW.product_id AND pv.id=NEW.variant_id AND p.status='active' AND p.published_at IS NOT NULL
  AND p.storefront_state='available' AND pv.status='active' AND cl.status='active'
 ) THEN RAISE(ABORT,'PRODUCT_UNAVAILABLE') END;
 SELECT CASE WHEN (SELECT inventory_policy FROM product_variants WHERE id=NEW.variant_id)='deny'
 AND COALESCE((SELECT SUM(MAX(0,il.on_hand_quantity-il.reserved_quantity-il.safety_stock_quantity))
 FROM inventory_levels il JOIN stock_locations sl ON sl.id=il.location_id AND sl.active=1 WHERE il.variant_id=NEW.variant_id),0)<NEW.quantity
 THEN RAISE(ABORT,'INSUFFICIENT_STOCK') END;
END;
