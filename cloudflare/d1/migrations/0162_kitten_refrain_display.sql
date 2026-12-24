-- Pisicuță și Lună has its own refrain, distinct from the Sunshine model's passage.
-- Change the public label and catalog copy while retaining both recordings and order snapshots.
INSERT INTO audit_log(id,actor_label,action,entity_type,entity_id,before_json,after_json,metadata_json)
SELECT 'kitten-refrain-display-20261224','Administrator · cerere explicită','product.melody_label.correct','product',p.id,
 json_object('displayName',a.display_name,'mediaId',a.media_id),
 json_object('displayName','You Are My Sunshine - Refren'),'{"recordingChanged":false,"historicalOrdersChanged":false}'
FROM products p LEFT JOIN product_audio_config a ON a.product_id=p.id
WHERE p.id='product_kitten' AND p.slug='kitten' AND a.display_name IS NOT 'You Are My Sunshine - Refren'
ON CONFLICT(id) DO NOTHING;

INSERT INTO product_audio_config(product_id,display_name)
SELECT id,'You Are My Sunshine - Refren' FROM products WHERE id='product_kitten' AND slug='kitten'
ON CONFLICT(product_id) DO UPDATE SET display_name=excluded.display_name,
 version=product_audio_config.version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE product_audio_config.display_name IS NOT excluded.display_name;

WITH revised AS (
  SELECT id,
    replace(replace(description,'You Are My Sunshine - Refren','You Are My Sunshine'),'You Are My Sunshine','You Are My Sunshine - Refren') AS description,
    replace(replace(story,'You Are My Sunshine - Refren','You Are My Sunshine'),'You Are My Sunshine','You Are My Sunshine - Refren') AS story,
    replace(replace(short_description,'You Are My Sunshine - Refren','You Are My Sunshine'),'You Are My Sunshine','You Are My Sunshine - Refren') AS short_description,
    replace(replace(editorial_json,'You Are My Sunshine - Refren','You Are My Sunshine'),'You Are My Sunshine','You Are My Sunshine - Refren') AS editorial_json,
    replace(replace(details_json,'You Are My Sunshine - Refren','You Are My Sunshine'),'You Are My Sunshine','You Are My Sunshine - Refren') AS details_json,
    replace(replace(search_terms,'You Are My Sunshine - Refren','You Are My Sunshine'),'You Are My Sunshine','You Are My Sunshine - Refren') AS search_terms,
    CASE WHEN seo_description='Cutiuță muzicală cu pisicuță și lună, din lemn cu manivelă. Cadou pentru iubitorii de pisici; vezi fotografiile, melodia și disponibilitatea.'
      THEN 'Cutiuță muzicală cu pisicuță și lună, din lemn cu manivelă. Ascultă You Are My Sunshine - Refren și descoperă detaliile modelului.'
      ELSE replace(replace(seo_description,'You Are My Sunshine - Refren','You Are My Sunshine'),'You Are My Sunshine','You Are My Sunshine - Refren')
    END AS seo_description
  FROM products WHERE id='product_kitten' AND slug='kitten'
)
UPDATE products AS p SET description=r.description,story=r.story,short_description=r.short_description,
 editorial_json=r.editorial_json,details_json=r.details_json,search_terms=r.search_terms,seo_description=r.seo_description,
 version=p.version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
FROM revised r WHERE p.id=r.id AND (
 p.description IS NOT r.description OR p.story IS NOT r.story OR p.short_description IS NOT r.short_description
 OR p.editorial_json IS NOT r.editorial_json OR p.details_json IS NOT r.details_json
 OR p.search_terms IS NOT r.search_terms OR p.seo_description IS NOT r.seo_description);

UPDATE schema_metadata SET value='162',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
