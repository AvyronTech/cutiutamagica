-- No historical orders are changed or enrolled. Candidate slots are editable proposals, not stock.
CREATE TABLE order_gifts (
 order_id TEXT PRIMARY KEY REFERENCES orders(id),
 public_token_hash TEXT UNIQUE,
 ciphertext TEXT NOT NULL,
 iv TEXT NOT NULL,
 expires_at TEXT NOT NULL,
 invoice_delivery_status TEXT NOT NULL DEFAULT 'pending' CHECK(invoice_delivery_status IN('pending','sending','sent','needs_review')),
 invoice_sent_at TEXT,
 invoice_claimed_at TEXT,
 hide_price_labels INTEGER NOT NULL DEFAULT 1 CHECK(hide_price_labels=1),
 created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX order_gifts_expiry ON order_gifts(expires_at);
CREATE TABLE magic_vote_candidates (
 id TEXT PRIMARY KEY,
 title_ro TEXT NOT NULL, title_en TEXT NOT NULL,
 description_ro TEXT NOT NULL DEFAULT '', description_en TEXT NOT NULL DEFAULT '',
 image_url TEXT NOT NULL DEFAULT '/brand/music-box-universal-320.webp',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN('draft','active','closed')),
 position INTEGER NOT NULL DEFAULT 0,
 archived_votes INTEGER NOT NULL DEFAULT 0 CHECK(archived_votes>=0),
 version INTEGER NOT NULL DEFAULT 1,
 updated_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE magic_vote_ballots (
 candidate_id TEXT NOT NULL REFERENCES magic_vote_candidates(id),
 voter_hash TEXT NOT NULL,
 network_hash TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 PRIMARY KEY(candidate_id,voter_hash),
 UNIQUE(candidate_id,network_hash)
);
INSERT INTO magic_vote_candidates(id,title_ro,title_en,position) VALUES
 ('magic-vote-1','Povestea I','Story I',1),('magic-vote-2','Povestea II','Story II',2),('magic-vote-3','Povestea III','Story III',3);

UPDATE schema_metadata SET value='119',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
