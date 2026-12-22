-- Customer-owned gift plans, delivery preferences and privately reviewed collection evidence.
ALTER TABLE gift_calendar_events ADD COLUMN planned_product_id TEXT REFERENCES products(id) ON DELETE SET NULL;
ALTER TABLE gift_calendar_events ADD COLUMN greeting_card INTEGER NOT NULL DEFAULT 0 CHECK(greeting_card IN (0,1));
UPDATE magic_reward_activities SET enabled=0,customer_visible=0,automatic=0 WHERE code='first_calendar_event';
UPDATE magic_reward_activities SET stars=15,automatic=0,description='Trimite fotografii ale colecției complete; stelele se acordă după verificare.' WHERE code='collection_completed';
UPDATE magic_rewards_program SET stars_for_collection=15 WHERE code='magic_stars';

CREATE TABLE collection_reward_submissions (
 id TEXT PRIMARY KEY,
 review_account_id TEXT NOT NULL REFERENCES review_accounts(id) ON DELETE CASCADE,
 collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE RESTRICT,
 collection_name TEXT NOT NULL,
 models_json TEXT NOT NULL CHECK(json_valid(models_json)),
 note TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 moderation_note TEXT,
 moderated_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
 version INTEGER NOT NULL DEFAULT 1,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE UNIQUE INDEX collection_reward_active_idx ON collection_reward_submissions(review_account_id,collection_id) WHERE status IN ('pending','approved');
CREATE INDEX collection_reward_queue_idx ON collection_reward_submissions(status,created_at);
CREATE TABLE collection_reward_photos (
 id TEXT PRIMARY KEY,
 submission_id TEXT NOT NULL REFERENCES collection_reward_submissions(id) ON DELETE CASCADE,
 object_key TEXT NOT NULL UNIQUE,
 content_type TEXT NOT NULL CHECK(content_type IN ('image/jpeg','image/png','image/webp')),
 sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX collection_reward_photos_submission_idx ON collection_reward_photos(submission_id,sort_order);

CREATE TABLE customer_saved_lockers (
 review_account_id TEXT NOT NULL REFERENCES review_accounts(id) ON DELETE CASCADE,
 provider TEXT NOT NULL CHECK(provider IN ('sameday','fanbox')),
 locker_id TEXT NOT NULL,
 locker_name TEXT NOT NULL,
 address TEXT NOT NULL,
 city TEXT NOT NULL,
 county TEXT NOT NULL,
 postal_code TEXT,
 latitude REAL,
 longitude REAL,
 cod_supported INTEGER CHECK(cod_supported IN(0,1)),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 PRIMARY KEY(review_account_id,provider)
);
UPDATE schema_metadata SET value='159',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
