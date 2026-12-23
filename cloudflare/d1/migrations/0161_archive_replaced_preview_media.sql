-- Retire only media belonging to the two already archived chapter-04 models.
-- Preserve the private media record, provenance and all commercial relationships.
UPDATE product_media
SET status='archived', public_access=0, marketing_approved=0, sync_to_avyron=0,
    is_primary=0, archived_at=COALESCE(archived_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    version=version+1, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE product_id IN (
  SELECT id FROM products
  WHERE status='archived' AND (id='product_lotr_rings' AND slug='lotr-rings'
    OR id='product_pirates' AND slug='pirates')
) AND media_type='image'
AND (status!='archived' OR public_access!=0 OR marketing_approved!=0 OR sync_to_avyron!=0 OR is_primary!=0);

UPDATE schema_metadata SET value='161',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
