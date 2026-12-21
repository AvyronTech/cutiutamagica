PRAGMA foreign_keys=ON;
INSERT OR IGNORE INTO social_accounts(id,provider,account_type,label,capabilities_json,status)
VALUES('social_threads_business','threads','business','Threads · Cutiuța Magică','[]','setup_required');
CREATE TABLE social_api_connections (
 account_id TEXT PRIMARY KEY REFERENCES social_accounts(id) ON DELETE CASCADE,
 status TEXT NOT NULL DEFAULT 'setup_required' CHECK(status IN ('setup_required','active','degraded')),
 verified_at TEXT,
 expires_at TEXT,
 last_synced_at TEXT,
 sync_attempt_at TEXT,
 error_code TEXT,
 scopes_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(scopes_json)),
 app_id TEXT
);
INSERT OR IGNORE INTO social_api_connections(account_id) VALUES('social_facebook_page'),('social_instagram_business'),('social_threads_business');
CREATE TABLE journal_editorial_articles (
 id TEXT PRIMARY KEY,
 slug_ro TEXT NOT NULL UNIQUE,
 slug_en TEXT NOT NULL UNIQUE,
 article_json TEXT NOT NULL CHECK(json_valid(article_json)),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published')),
 revision INTEGER NOT NULL DEFAULT 1,
 created_by TEXT REFERENCES admin_users(id),
 updated_by TEXT REFERENCES admin_users(id),
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 published_at TEXT
);
CREATE TABLE journal_editorial_media (
 id TEXT PRIMARY KEY,
 article_id TEXT NOT NULL,
 r2_key TEXT NOT NULL UNIQUE,
 width INTEGER NOT NULL,
 height INTEGER NOT NULL,
 published_at TEXT,
 created_at TEXT NOT NULL
);
CREATE INDEX journal_editorial_media_article_idx ON journal_editorial_media(article_id);
CREATE INDEX journal_editorial_public_idx ON journal_editorial_articles(status,published_at DESC);
-- Publication changes discovery documents without rebuilding static assets.
CREATE TRIGGER journal_editorial_revision_insert AFTER INSERT ON journal_editorial_articles WHEN NEW.status='published' BEGIN
 UPDATE seo_document_revisions SET revision=revision+1,changed_at=NEW.updated_at WHERE key='catalog';
END;
CREATE TRIGGER journal_editorial_revision_update AFTER UPDATE ON journal_editorial_articles WHEN NEW.status='published' OR OLD.status='published' BEGIN
 UPDATE seo_document_revisions SET revision=revision+1,changed_at=NEW.updated_at WHERE key='catalog';
END;
UPDATE schema_metadata SET value='148',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
