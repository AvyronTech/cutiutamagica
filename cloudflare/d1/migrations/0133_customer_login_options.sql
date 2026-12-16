ALTER TABLE review_accounts ADD COLUMN username TEXT COLLATE NOCASE;
CREATE UNIQUE INDEX review_accounts_username_unique
ON review_accounts(username) WHERE username IS NOT NULL;

ALTER TABLE customer_login_challenges ADD COLUMN link_hash TEXT;
ALTER TABLE customer_login_challenges ADD COLUMN link_browser_hash TEXT;
ALTER TABLE customer_login_challenges ADD COLUMN return_path TEXT;

CREATE TABLE review_facebook_identities (
  provider_subject TEXT PRIMARY KEY,
  account_id TEXT NOT NULL UNIQUE REFERENCES review_accounts(id) ON DELETE CASCADE
);

CREATE TABLE customer_facebook_link_requests (
  state_hash TEXT PRIMARY KEY,
  session_hash TEXT NOT NULL REFERENCES review_sessions(token_hash) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX customer_facebook_link_expiry
ON customer_facebook_link_requests(expires_at);

UPDATE schema_metadata
SET value = '133', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE key = 'schema_version';
