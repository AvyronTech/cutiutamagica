-- Keep the two recordings and the stock of the finished box and spare mechanism separate.
INSERT INTO melodies(id,title)
SELECT 'melody_atelier_sunshine_refrain','You Are My Sunshine - Refren'
WHERE EXISTS(SELECT 1 FROM products WHERE id='product_kitten' AND slug='kitten')
ON CONFLICT(id) DO NOTHING;

INSERT INTO products(id,slug,status,name,category)
SELECT 'product_atelier_sunshine_refrain','atelier-sunshine-refrain','active','Mecanism Atelier – You Are My Sunshine - Refren','Atelier'
WHERE EXISTS(SELECT 1 FROM melodies WHERE id='melody_atelier_sunshine_refrain')
ON CONFLICT(id) DO NOTHING;

INSERT INTO product_variants(id,product_id,sku,name,melody_id,inventory_policy)
SELECT 'variant_atelier_sunshine_refrain',id,'CM-MECH-SUN-REF','Mecanism','melody_atelier_sunshine_refrain','deny'
FROM products WHERE id='product_atelier_sunshine_refrain'
ON CONFLICT(id) DO NOTHING;

-- Copy only the existing compatibility checks for this physical mechanism.
INSERT INTO studio_compatibility(body_product_id,mechanism_variant_id,verified)
SELECT c.body_product_id,v.id,c.verified FROM studio_compatibility c
JOIN product_variants v ON v.id='variant_atelier_sunshine_refrain'
WHERE c.mechanism_variant_id='variant_kitten_standard'
ON CONFLICT(body_product_id,mechanism_variant_id) DO NOTHING;

INSERT INTO inventory_levels(id,variant_id,location_id,on_hand_quantity)
SELECT 'inventory_atelier_sunshine_refrain_main',v.id,l.id,1
FROM product_variants v JOIN stock_locations l ON l.id='location_main' AND l.active=1
WHERE v.id='variant_atelier_sunshine_refrain'
ON CONFLICT(variant_id,location_id) DO NOTHING;

INSERT INTO inventory_movements(id,variant_id,location_id,movement_type,quantity_delta,reference_type,reference_id,reason)
SELECT 'receipt_atelier_sunshine_refrain_0166',variant_id,location_id,'receipt',1,'migration','0166',
       'Un mecanism You Are My Sunshine - Refren, confirmat pentru Atelier.'
FROM inventory_levels WHERE id='inventory_atelier_sunshine_refrain_main'
ON CONFLICT(id) DO NOTHING;

INSERT INTO audit_log(id,actor_label,action,entity_type,entity_id,after_json)
SELECT 'kitten-stock-count-0166','Administrator · cerere explicită','inventory.update','product_variant',v.id,
       json_object('locationId',l.id,'onHand',20,'previousOnHand',COALESCE(il.on_hand_quantity,0))
FROM product_variants v JOIN stock_locations l ON l.id='location_main' AND l.active=1
LEFT JOIN inventory_levels il ON il.variant_id=v.id AND il.location_id=l.id
WHERE v.id='variant_kitten_standard' AND v.product_id='product_kitten'
ON CONFLICT(id) DO NOTHING;

-- Apply exactly once and keep existing reservations and safety stock. The inventory CHECK
-- rejects the adjustment if existing reservations exceed the newly confirmed physical count.
INSERT INTO inventory_movements(id,variant_id,location_id,movement_type,quantity_delta,reference_type,reference_id,reason)
SELECT 'kitten-stock-adjustment-0166',entity_id,'location_main','adjustment',20-json_extract(after_json,'$.previousOnHand'),
       'migration','0166','Număr fizic confirmat de administrator: 20 de cutiuțe Pisicuță și Lună.'
FROM audit_log WHERE id='kitten-stock-count-0166' AND changes()=1 AND json_extract(after_json,'$.previousOnHand')!=20;

INSERT INTO inventory_levels(id,variant_id,location_id,on_hand_quantity)
SELECT 'inventory_kitten_main',a.entity_id,'location_main',20 FROM audit_log a
WHERE a.id='kitten-stock-count-0166'
  AND (changes()=1 OR NOT EXISTS(SELECT 1 FROM inventory_levels WHERE variant_id=a.entity_id AND location_id='location_main'))
ON CONFLICT(variant_id,location_id) DO UPDATE SET on_hand_quantity=excluded.on_hand_quantity,
  version=inventory_levels.version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE inventory_levels.on_hand_quantity IS NOT excluded.on_hand_quantity;

UPDATE product_variants SET inventory_policy='deny',version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE id='variant_kitten_standard' AND product_id='product_kitten' AND inventory_policy!='deny'
  AND EXISTS(SELECT 1 FROM inventory_levels WHERE variant_id='variant_kitten_standard' AND location_id='location_main');

-- Transfer the previous approved selection with its existing R2 object and media ID.
INSERT INTO product_audio_config(product_id,melody_id,media_id,display_name,public_enabled,status)
SELECT p.id,'melody_atelier_sunshine_refrain',
       CASE WHEN pm.id IS NOT NULL THEN pm.id END,'You Are My Sunshine - Refren',
       CASE WHEN pm.id IS NOT NULL THEN a.public_enabled ELSE 0 END,
       CASE WHEN pm.id IS NOT NULL THEN a.status ELSE 'disabled' END
FROM products p
LEFT JOIN product_audio_config a ON a.product_id='product_kitten'
  AND a.display_name IN ('You Are My Sunshine - Refren','You Are My Sunshine')
LEFT JOIN product_media pm ON pm.id=a.media_id AND pm.product_id=a.product_id AND pm.media_type='audio'
WHERE p.id='product_atelier_sunshine_refrain'
ON CONFLICT(product_id) DO NOTHING;

UPDATE product_media SET product_id='product_atelier_sunshine_refrain',variant_id=NULL,slot_code=NULL,
 is_primary=0,sync_to_avyron=0,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE product_id='product_kitten' AND media_type='audio'
  AND id=(SELECT media_id FROM product_audio_config WHERE product_id='product_atelier_sunshine_refrain');

WITH recordings(product_id,media_id,object_key,sha,bytes,filename) AS (
  VALUES
    ('product_kitten','audio_kitten_falling_in_love_0166','products/product_kitten/audio/cant-help-falling-in-love-0166.m4a',
     '55839779904b055daf6f1d8631fff4c494d5d8ef01b6afc6165197bfd7cfa4f2',222387,'Cant help falling in love pisicuta 2.m4a'),
    ('product_falling_in_love','audio_falling_in_love_0166','products/product_falling_in_love/audio/cant-help-falling-in-love-0166.m4a',
     'bf2d0e0f5ac850b68e8fdefb7f2500866791f77462b4d401a0dc86e3340cb741',221155,'Cant help falling in love Cutiuta 2.m4a')
)
INSERT INTO product_media(id,product_id,media_type,r2_key,title,mime_type,file_format,duration_seconds,
  file_size_bytes,checksum_sha256,original_filename,usage_type,status,rights_status,marketing_approved,public_access)
SELECT r.media_id,p.id,'audio',r.object_key,'Can’t Help Falling in Love · 15 s','audio/mp4','m4a',15,
 r.bytes,r.sha,r.filename,'audio','active','cleared',1,1
FROM recordings r JOIN products p ON p.id=r.product_id
ON CONFLICT(id) DO NOTHING;

INSERT INTO product_audio_config(product_id,melody_id,media_id,display_name,public_enabled,status)
SELECT pm.product_id,m.id,pm.id,m.title,1,'active'
FROM product_media pm CROSS JOIN melodies m
WHERE pm.id IN ('audio_kitten_falling_in_love_0166','audio_falling_in_love_0166') AND m.id='melody_cant_help_falling_in_love'
ON CONFLICT(product_id) DO UPDATE SET
 melody_id=excluded.melody_id,media_id=excluded.media_id,display_name=excluded.display_name,
 public_enabled=1,status='active',version=product_audio_config.version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE product_audio_config.media_id IS NOT excluded.media_id;

UPDATE product_variants SET melody_id='melody_cant_help_falling_in_love',version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE id='variant_kitten_standard' AND product_id='product_kitten'
 AND melody_id IS NOT 'melody_cant_help_falling_in_love'
 AND EXISTS(SELECT 1 FROM melodies WHERE id='melody_cant_help_falling_in_love');

UPDATE product_melodies SET is_default=0
WHERE product_id='product_kitten' AND melody_id!='melody_cant_help_falling_in_love'
 AND EXISTS(SELECT 1 FROM product_variants WHERE id='variant_kitten_standard' AND melody_id='melody_cant_help_falling_in_love');
INSERT INTO product_melodies(product_id,melody_id,is_default)
SELECT product_id,melody_id,1 FROM product_variants
WHERE id='variant_kitten_standard' AND melody_id='melody_cant_help_falling_in_love'
ON CONFLICT(product_id,melody_id) DO UPDATE SET is_default=1;

UPDATE products SET
 description=replace(replace(description,'You Are My Sunshine - Refren','Can’t Help Falling in Love'),'You Are My Sunshine','Can’t Help Falling in Love'),
 short_description=replace(replace(short_description,'You Are My Sunshine - Refren','Can’t Help Falling in Love'),'You Are My Sunshine','Can’t Help Falling in Love'),
 story=replace(replace(story,'You Are My Sunshine - Refren','Can’t Help Falling in Love'),'You Are My Sunshine','Can’t Help Falling in Love'),
 details_json=replace(replace(replace(details_json,'You Are My Sunshine - Refren','Can’t Help Falling in Love'),'You Are My Sunshine','Can’t Help Falling in Love'),'Can’t Help Falling in Love, în mecanismul original.','Can’t Help Falling in Love, în mecanismul său.'),
 editorial_json=replace(replace(editorial_json,'You Are My Sunshine - Refren','Can’t Help Falling in Love'),'You Are My Sunshine','Can’t Help Falling in Love'),
 discovery_json=replace(replace(discovery_json,'You Are My Sunshine - Refren','Can’t Help Falling in Love'),'You Are My Sunshine','Can’t Help Falling in Love'),
 search_terms=replace(replace(search_terms,'You Are My Sunshine - Refren','Can’t Help Falling in Love'),'You Are My Sunshine','Can’t Help Falling in Love'),
 seo_description='Cutiuță muzicală cu pisicuță și lună, din lemn cu manivelă. Ascultă Can’t Help Falling in Love și descoperă detaliile modelului.',
 version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE id='product_kitten' AND slug='kitten'
  AND (instr(COALESCE(description,'')||COALESCE(short_description,'')||COALESCE(story,'')||details_json||editorial_json||discovery_json||COALESCE(search_terms,''),'You Are My Sunshine')>0
       OR seo_description IS NOT 'Cutiuță muzicală cu pisicuță și lună, din lemn cu manivelă. Ascultă Can’t Help Falling in Love și descoperă detaliile modelului.');

UPDATE products SET
 editorial_json=replace(editorial_json,'Fragmentul audio pentru audiție online va fi disponibil după înregistrarea și verificarea lui.',
  'Ascultă fragmentul de 15 secunde înregistrat pe acest model.'),
 version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE id='product_falling_in_love' AND slug='falling-in-love'
  AND instr(editorial_json,'Fragmentul audio pentru audiție online va fi disponibil după înregistrarea și verificarea lui.')>0;

-- Existing paid orders stay intact. Pending confirmations for the old tune must be reviewed.
CREATE TRIGGER IF NOT EXISTS studio_validate_kitten_recording_checkout
BEFORE INSERT ON order_items
WHEN EXISTS(SELECT 1 FROM studio_configurations c JOIN product_variants v ON v.id=c.mechanism_id
 WHERE c.id=NEW.studio_configuration_id AND v.id='variant_kitten_standard'
   AND v.melody_id='melody_cant_help_falling_in_love'
   AND json_extract(c.snapshot_json,'$.melody') IS NOT 'Can’t Help Falling in Love')
BEGIN SELECT RAISE(ABORT,'STUDIO_CONFIGURATION_STALE'); END;

UPDATE schema_metadata SET value='166',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
