CREATE TABLE journal_comments (
  id TEXT PRIMARY KEY,
  article_id TEXT NOT NULL,
  review_account_id TEXT NOT NULL REFERENCES review_accounts(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 1000),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'published', 'hidden')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  moderated_at TEXT,
  moderated_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL
);

CREATE INDEX journal_comments_article_idx ON journal_comments(article_id, status, created_at DESC, id DESC);
CREATE INDEX journal_comments_queue_idx ON journal_comments(status, created_at, id);
CREATE INDEX journal_comments_customer_idx ON journal_comments(review_account_id);

UPDATE schema_metadata
SET value = '165', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE key = 'schema_version';
