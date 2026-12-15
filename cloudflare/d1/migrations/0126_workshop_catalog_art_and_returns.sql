-- Reuse the artwork already published on the standard product lids.
INSERT OR IGNORE INTO studio_design_collections (slug, title)
VALUES ('catalog-original', 'Modele originale');

INSERT OR IGNORE INTO studio_designs (id, collection_slug, name, built_in, rights_note, state, body_slugs) VALUES
 ('catalog-kitten', 'catalog-original', 'Pisicuță și Lună', 'catalog-kitten', 'Imaginea originală de pe capacul cutiuței Bej.', 'active', '["kitten","sunshine"]'),
 ('catalog-sunshine', 'catalog-original', 'You Are My Sunshine', 'catalog-sunshine', 'Imaginea originală de pe capacul cutiuței Negru.', 'active', '["kitten","sunshine"]');

UPDATE studio_designs SET state='archived' WHERE id IN ('atelier-love','atelier-signature') AND state='active';

CREATE VIEW studio_design_asset_paths AS
SELECT id, CASE built_in
 WHEN 'catalog-kitten' THEN '/atelier/kitten-1.jpg'
 WHEN 'catalog-sunshine' THEN '/atelier/sunshine-1.jpg'
 ELSE CASE WHEN built_in IS NOT NULL THEN '/atelier/designs/cinema-v1/'||built_in||'.jpg' ELSE '/media/'||media_id END
 END AS url,
 CASE built_in WHEN 'catalog-kitten' THEN 0 WHEN 'catalog-sunshine' THEN 1 ELSE 2 END AS priority
FROM studio_designs;

DROP TRIGGER studio_validate_designs;
CREATE TRIGGER studio_validate_designs BEFORE INSERT ON order_items WHEN NEW.studio_configuration_id IS NOT NULL AND EXISTS(
 SELECT 1 FROM json_each(NEW.personalization_json,'$.designs') a
 LEFT JOIN studio_designs d ON d.id=json_extract(a.value,'$.id')
 LEFT JOIN studio_design_asset_paths urls ON urls.id=d.id
 WHERE d.state IS NOT 'active' OR json_extract(NEW.personalization_json,'$.body') NOT IN(SELECT value FROM json_each(d.body_slugs))
 OR (d.media_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM product_media m WHERE m.id=d.media_id AND m.status='active' AND m.public_access=1 AND m.rights_status='cleared' AND m.marketing_approved=1))
 OR json_extract(a.value,'$.url') IS NULL
 OR (json_extract(a.value,'$.url') IS NOT urls.url AND NOT (
   d.built_in IS NOT NULL AND urls.priority=2 AND json_extract(a.value,'$.url') IS '/atelier/designs/'||d.built_in||'.svg'
 ))
)
BEGIN SELECT RAISE(ABORT,'STUDIO_CONFIGURATION_STALE');END;

-- Keep the existing approved policy and order snapshots. An owner activates this revision separately.
INSERT INTO policy_versions (id,policy_type,version,locale,title,summary,content_json,legal_basis_json,status)
SELECT 'workshop-return-benefit-v2',policy_type,'atelier-3-v2',locale,title,
 'Beneficiu comercial de retur pentru cutiuțele realizate la comandă.',
 json_set(content_json,'$.sourceVersion',version,'$.workshopBenefit','Pentru cutiuțele realizate după specificațiile tale sau personalizate în mod clar, magazinul oferă un retur comercial fără motiv. Trimite cererea în 3 zile calendaristice de la primire. Drepturile legale privind conformitatea produsului se păstrează.'),
 legal_basis_json,'draft'
FROM policy_versions WHERE policy_type='returns' AND locale='ro-RO' AND status='active';

UPDATE schema_metadata SET value='126' WHERE key='schema_version';
