-- Display correction only: keep the original recording, mechanism identifiers,
-- media references, prices, URLs, order snapshots and fiscal documents intact.
INSERT INTO audit_log(id,actor_label,action,entity_type,entity_id,before_json,after_json,metadata_json)
SELECT 'kitten-melody-display-20261220','Administrator · cerere explicită','product.melody_label.correct','product',p.id,
 json_object('description',p.description,'editorial',p.editorial_json,'details',p.details_json,'audioDisplayName',a.display_name,'mediaId',a.media_id),
 json_object('displayName','You Are My Sunshine'),'{"recordingChanged":false,"historicalOrdersChanged":false}'
FROM products p LEFT JOIN product_audio_config a ON a.product_id=p.id
WHERE p.id='product_kitten' AND (a.display_name='La Vie en Rose' OR p.description LIKE '%La Vie en Rose%')
ON CONFLICT(id) DO NOTHING;

UPDATE product_audio_config SET display_name='You Are My Sunshine',version=version+1,
 updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE product_id='product_kitten' AND display_name='La Vie en Rose';

UPDATE products SET
 description=replace(description,'La Vie en Rose','You Are My Sunshine'),
 story=replace(story,'La Vie en Rose','You Are My Sunshine'),
 short_description=replace(short_description,'La Vie en Rose','You Are My Sunshine'),
 editorial_json=replace(editorial_json,'La Vie en Rose','You Are My Sunshine'),
 details_json=replace(details_json,'La Vie en Rose','You Are My Sunshine'),
 seo_description=replace(seo_description,'La Vie en Rose','You Are My Sunshine'),
 search_terms=replace(search_terms,'La Vie en Rose','You Are My Sunshine'),
 version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE id='product_kitten' AND (
 description LIKE '%La Vie en Rose%' OR story LIKE '%La Vie en Rose%' OR short_description LIKE '%La Vie en Rose%'
 OR editorial_json LIKE '%La Vie en Rose%' OR details_json LIKE '%La Vie en Rose%'
 OR seo_description LIKE '%La Vie en Rose%' OR search_terms LIKE '%La Vie en Rose%');

UPDATE schema_metadata SET value='143',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
