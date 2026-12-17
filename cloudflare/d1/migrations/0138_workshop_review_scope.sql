-- Product and atelier reviews share moderation, media and reward infrastructure.
ALTER TABLE product_reviews ADD COLUMN review_scope TEXT NOT NULL DEFAULT 'product'
  CHECK (review_scope IN ('product','workshop'));

-- A customer can review a catalog product and a personalized box separately.
DROP INDEX reviews_account_product;
CREATE UNIQUE INDEX reviews_account_product
  ON product_reviews(account_id,product_id,review_scope) WHERE account_id IS NOT NULL;
DROP INDEX reviews_guest_product;
CREATE UNIQUE INDEX reviews_guest_product
  ON product_reviews(email,product_id,review_scope) WHERE origin='guest';
CREATE INDEX reviews_scope_public ON product_reviews(review_scope,status,created_at DESC);

UPDATE schema_metadata
SET value='138', updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE key='schema_version';
