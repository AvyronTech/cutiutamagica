-- Recovery extends existing carts; all historical emails remain unenrolled.
ALTER TABLE carts ADD COLUMN recovery_consent_at TEXT;
ALTER TABLE carts ADD COLUMN recovery_consent_version TEXT;
ALTER TABLE carts ADD COLUMN recovery_consent_email_hash TEXT;
ALTER TABLE carts ADD COLUMN recovery_consent_revision INTEGER;
ALTER TABLE carts ADD COLUMN recovery_unsubscribed_at TEXT;
ALTER TABLE carts ADD COLUMN checkout_started_at TEXT;
ALTER TABLE carts ADD COLUMN abandoned_at TEXT;
ALTER TABLE carts ADD COLUMN recovery_source_id TEXT REFERENCES carts(id) ON DELETE SET NULL;
CREATE INDEX carts_recovery_due_idx ON carts(status,recovery_consent_at,updated_at,expires_at);
CREATE TABLE cart_recovery_deliveries(
 id TEXT PRIMARY KEY,
 cart_id TEXT REFERENCES carts(id) ON DELETE SET NULL,
 stage INTEGER NOT NULL CHECK(stage BETWEEN 1 AND 3),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','processing','sent','failed','uncertain','skipped','cancelled','bounced','complained')),
 due_at TEXT NOT NULL,queued_until TEXT,claimed_at TEXT,attempt INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 sent_at TEXT,delivered_at TEXT,clicked_at TEXT,
 provider_id TEXT UNIQUE,
 cart_value_bani INTEGER NOT NULL DEFAULT 0,
 incentive_bani INTEGER NOT NULL DEFAULT 0,
 promotion_code_id TEXT REFERENCES promotion_codes(id) ON DELETE SET NULL,
 converted_order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
 reason TEXT,
 UNIQUE(cart_id,stage)
);
CREATE INDEX cart_recovery_pending_idx ON cart_recovery_deliveries(status,due_at,queued_until);
-- Coupon bindings contain no plaintext email. Expire/delete them with the temporary cart.
CREATE TABLE cart_recovery_incentives(
 promotion_code_id TEXT PRIMARY KEY REFERENCES promotion_codes(id) ON DELETE CASCADE,
 cart_id TEXT NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
 email_hash TEXT NOT NULL,
 selection_hash TEXT NOT NULL,
 expires_at TEXT NOT NULL,
 merchandise_cost_bani INTEGER NOT NULL,
 reserve_bani INTEGER NOT NULL,
 minimum_margin_bani INTEGER NOT NULL,
 minimum_margin_percent REAL NOT NULL
);
UPDATE schema_metadata SET value='118',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
ALTER TABLE carts ADD COLUMN checkout_stage TEXT NOT NULL DEFAULT 'cart';
CREATE TABLE cart_abandonments(
 id TEXT PRIMARY KEY,
 cart_id TEXT UNIQUE REFERENCES carts(id) ON DELETE SET NULL,
 abandoned_at TEXT NOT NULL,
 checkout_stage TEXT NOT NULL,
 value_bani INTEGER,
 products_json TEXT NOT NULL CHECK(json_valid(products_json))
);
ALTER TABLE cart_recovery_deliveries ADD COLUMN abandonment_id TEXT REFERENCES cart_abandonments(id) ON DELETE CASCADE;
CREATE TABLE cart_recovery_suppressions(
 email_hash TEXT PRIMARY KEY,
 reason TEXT NOT NULL CHECK(reason IN('unsubscribed','bounced','complained')),
 expires_at TEXT NOT NULL
);
ALTER TABLE cart_recovery_deliveries ADD COLUMN attempt_fingerprint TEXT;
