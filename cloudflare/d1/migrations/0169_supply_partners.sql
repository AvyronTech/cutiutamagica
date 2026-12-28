-- Private procurement address book, independent of catalogue listings and integrations.
CREATE TABLE supply_partners (
 id TEXT PRIMARY KEY,
 kind TEXT NOT NULL CHECK(kind IN ('supplier','freight')),
 profile_json TEXT NOT NULL CHECK(json_valid(profile_json) AND json_type(profile_json)='object'),
 version INTEGER NOT NULL DEFAULT 1 CHECK(version>=1),
 updated_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
UPDATE schema_metadata SET value='169',updated_at=CURRENT_TIMESTAMP WHERE key='schema_version';
