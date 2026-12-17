-- Keep reviews and their original submission time available for audited recovery.
ALTER TABLE product_reviews ADD COLUMN deleted_at TEXT
  CHECK (deleted_at IS NULL OR (status = 'rejected' AND featured = 0));
CREATE INDEX reviews_deleted_at ON product_reviews(deleted_at, created_at DESC);

UPDATE schema_metadata
SET value='137', updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE key='schema_version';
