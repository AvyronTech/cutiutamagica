CREATE TABLE admin_section_seen (
  admin_user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  section TEXT NOT NULL,
  seen_at TEXT NOT NULL,
  PRIMARY KEY (admin_user_id, section)
);

INSERT INTO schema_metadata(key,value) VALUES
  ('admin_section_activity_since',strftime('%Y-%m-%dT%H:%M:%fZ','now'));

ALTER TABLE story_scene_settings ADD COLUMN scene_3d_enabled INTEGER DEFAULT 1 NOT NULL
  CHECK (scene_3d_enabled IN (0,1));

CREATE TABLE admin_stock_alert_state (
  variant_id TEXT PRIMARY KEY REFERENCES product_variants(id) ON DELETE CASCADE,
  tier INTEGER NOT NULL CHECK (tier BETWEEN 0 AND 2)
);
CREATE INDEX admin_notifications_stock_threshold_idx ON admin_notifications(created_at)
  WHERE entity_type='inventory_stock_threshold';

UPDATE schema_metadata SET value='132',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE key='schema_version';
