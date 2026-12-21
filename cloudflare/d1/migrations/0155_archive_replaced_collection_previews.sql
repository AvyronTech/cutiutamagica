-- The former chapter 04 previews were replaced by editorial concepts. Retire only
-- these exact unpublished-for-sale models, preserving identities and order history.
UPDATE products
SET status='archived', version=version+1, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE (id='product_lotr_rings' AND slug='lotr-rings' OR id='product_pirates' AND slug='pirates')
  AND status='active' AND storefront_state='coming_soon' AND preorder_enabled=0
  AND NOT EXISTS (SELECT 1 FROM channel_listings cl WHERE cl.product_id=products.id AND cl.status='active');
UPDATE schema_metadata SET value='155', updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
