CREATE TABLE admin_order_cost_plans (
  id TEXT PRIMARY KEY,
  owner_admin_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 88),
  name_key TEXT NOT NULL,
  payload_json TEXT NOT NULL CHECK(json_valid(payload_json)),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version > 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(owner_admin_id,name_key)
);

CREATE INDEX admin_order_cost_plans_owner_date
  ON admin_order_cost_plans(owner_admin_id,updated_at DESC,id);

UPDATE schema_metadata
SET value='128', updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE key='schema_version';
