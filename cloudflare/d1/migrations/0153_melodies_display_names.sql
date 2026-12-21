UPDATE products SET name='Cutiuță muzicală Harry Potter WB',
  seo_title=REPLACE(seo_title,'Cutiuta Muzicala Harry Potter WB','Cutiuță muzicală Harry Potter WB'),
  seo_description=REPLACE(seo_description,'Cutiuta Muzicala Harry Potter WB','Cutiuță muzicală Harry Potter WB'),
  version=version+1, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE slug='hp-keeper' AND status='active' AND name='Cutiuta Muzicala Harry Potter WB';
UPDATE melodies SET title='Main Title (Game of Thrones)'
WHERE id IN (SELECT v.melody_id FROM product_variants v JOIN products p ON p.id=v.product_id WHERE p.slug='got-winter')
AND title IN ('Game of Thrones - Main Theme','Game of Thrones — Main Theme');
UPDATE product_audio_config SET display_name='Main Title (Game of Thrones)', version=version+1, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE product_id IN (SELECT id FROM products WHERE slug='got-winter')
AND display_name IN ('Game of Thrones - Main Theme','Game of Thrones — Main Theme');
UPDATE schema_metadata SET value='153' WHERE key='schema_version';
