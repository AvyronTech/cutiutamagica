-- Corporate quotations are separate from accepted commercial orders. Accepted quotations link to the existing order ledger.
CREATE TABLE corporate_settings (
  id INTEGER PRIMARY KEY CHECK(id=1),
  accepting_requests INTEGER NOT NULL DEFAULT 1 CHECK(accepting_requests IN (0,1)),
  updated_by TEXT REFERENCES admin_users(id),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO corporate_settings(id) VALUES(1);
CREATE TABLE corporate_requests (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','review','approved','declined','ordered')),
  details_json TEXT NOT NULL CHECK(json_valid(details_json)),
  logo_key TEXT,
  order_id TEXT UNIQUE REFERENCES orders(id),
  shipping_bani INTEGER CHECK(shipping_bani >= 0),
  updated_by TEXT REFERENCES admin_users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX corporate_requests_status ON corporate_requests(status,created_at DESC);
-- A stale approval cannot convert a quotation after its state has changed.
CREATE TRIGGER corporate_order_requires_approval BEFORE INSERT ON orders
WHEN NEW.idempotency_key LIKE 'corporate:%' AND NOT EXISTS(SELECT 1 FROM corporate_requests WHERE id=NEW.id AND status='approved' AND order_id IS NULL)
BEGIN SELECT RAISE(ABORT,'CORPORATE_APPROVAL_REQUIRED'); END;

UPDATE schema_metadata SET value='149',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';

CREATE TRIGGER corporate_status_audit AFTER UPDATE OF status ON corporate_requests
WHEN NEW.status!=OLD.status AND NEW.status!='ordered'
BEGIN
 INSERT INTO audit_log(id,actor_admin_user_id,actor_label,action,entity_type,entity_id,before_json,after_json)
 VALUES(lower(hex(randomblob(16))),NEW.updated_by,NEW.updated_by,'corporate.request.status','corporate_request',NEW.id,json_object('status',OLD.status),json_object('status',NEW.status));
END;
CREATE TRIGGER corporate_settings_audit AFTER UPDATE OF accepting_requests ON corporate_settings
WHEN NEW.accepting_requests!=OLD.accepting_requests
BEGIN
 INSERT INTO audit_log(id,actor_admin_user_id,actor_label,action,entity_type,entity_id,before_json,after_json)
 VALUES(lower(hex(randomblob(16))),NEW.updated_by,NEW.updated_by,'corporate.settings.update','corporate_settings','1',json_object('accepting',OLD.accepting_requests),json_object('accepting',NEW.accepting_requests));
END;

-- Custom corporate orders use the same verified body and mechanism compatibility as the workshop.
CREATE TRIGGER corporate_donor_validate BEFORE INSERT ON order_items
WHEN json_extract(NEW.personalization_json,'$.corporate.mechanismVariantId') IS NOT NULL
AND json_extract(NEW.personalization_json,'$.corporate.mechanismVariantId') != NEW.variant_id
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM studio_compatibility cp JOIN product_variants v ON v.id=cp.mechanism_variant_id AND v.inventory_policy='deny' AND v.status='active' WHERE cp.body_product_id=NEW.product_id AND cp.mechanism_variant_id=json_extract(NEW.personalization_json,'$.corporate.mechanismVariantId') AND cp.verified=1) THEN RAISE(ABORT,'CORPORATE_MECHANISM_UNVERIFIED') END;
 SELECT CASE WHEN COALESCE((SELECT SUM(MAX(0,il.on_hand_quantity-il.reserved_quantity-il.safety_stock_quantity)) FROM inventory_levels il JOIN stock_locations sl ON sl.id=il.location_id AND sl.active=1 WHERE il.variant_id=json_extract(NEW.personalization_json,'$.corporate.mechanismVariantId')),0)<NEW.quantity THEN RAISE(ABORT,'INSUFFICIENT_STOCK') END;
END;
CREATE TRIGGER corporate_donor_reserve AFTER INSERT ON order_items
WHEN json_extract(NEW.personalization_json,'$.corporate.mechanismVariantId') IS NOT NULL
AND json_extract(NEW.personalization_json,'$.corporate.mechanismVariantId') != NEW.variant_id
BEGIN
 INSERT INTO inventory_reservations(id,variant_id,location_id,order_id,quantity,status,expires_at)
 SELECT 'web_stock_corporate_donor_'||NEW.id||'_'||location_id,variant_id,location_id,NEW.order_id,MIN(avail,NEW.quantity-prior),'active',strftime('%Y-%m-%dT%H:%M:%fZ','now','+7 days')
 FROM (SELECT il.variant_id,il.location_id,MAX(0,il.on_hand_quantity-il.reserved_quantity-il.safety_stock_quantity) avail,
 COALESCE(SUM(MAX(0,il.on_hand_quantity-il.reserved_quantity-il.safety_stock_quantity)) OVER (ORDER BY il.location_id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0) prior
 FROM inventory_levels il JOIN stock_locations sl ON sl.id=il.location_id AND sl.active=1 WHERE il.variant_id=json_extract(NEW.personalization_json,'$.corporate.mechanismVariantId'))
 WHERE avail>0 AND prior<NEW.quantity;
END;
