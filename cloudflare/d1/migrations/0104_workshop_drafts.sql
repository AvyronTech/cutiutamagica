CREATE TABLE studio_drafts(account_id TEXT PRIMARY KEY REFERENCES review_accounts(id) ON DELETE CASCADE,
 revision INTEGER NOT NULL CHECK(revision>0),details TEXT NOT NULL CHECK(json_valid(details)),updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
UPDATE schema_metadata SET value='104' WHERE key='schema_version';
