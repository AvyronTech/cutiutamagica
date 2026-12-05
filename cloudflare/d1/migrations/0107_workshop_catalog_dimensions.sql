-- The catalog describes approximate exterior dimensions. Keep measurements pending.
INSERT INTO studio_profile_versions(product_id,version,profile_json,measured,author)
SELECT sp.product_id,2,json_set(sp.profile_json,'$.width',65,'$.depth',50,'$.height',40),0,'catalog-exterior-estimate'
FROM studio_profile_versions sp JOIN products p ON p.id=sp.product_id WHERE p.slug IN('hp-keeper','got-winter') AND sp.version=1 AND sp.author='catalog-preview'
 AND NOT EXISTS(SELECT 1 FROM studio_profile_versions x WHERE x.product_id=sp.product_id AND x.version>1);
CREATE TRIGGER studio_body_first_version AFTER INSERT ON studio_profile_versions WHEN NEW.version=1 BEGIN
 INSERT OR IGNORE INTO studio_compatibility(body_product_id,mechanism_variant_id,verified)
 SELECT NEW.product_id,v.id,0 FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.status='active' AND p.status='active'
 AND v.melody_id IS NOT NULL AND p.slug NOT LIKE 'hp-%' AND p.slug!='got-winter'
 AND v.melody_id NOT IN(SELECT sv.melody_id FROM product_variants sv JOIN products sp ON sp.id=sv.product_id
 WHERE (sp.slug LIKE 'hp-%' OR sp.slug='got-winter') AND sv.melody_id IS NOT NULL);
END;
CREATE TRIGGER studio_checkout_service_compatibility BEFORE INSERT ON order_items WHEN NEW.studio_configuration_id IS NOT NULL
AND EXISTS(SELECT 1 FROM json_each(NEW.personalization_json,'$.extras') j JOIN service_offerings s ON s.id=json_extract(j.value,'$.id')
 WHERE coalesce(json_array_length(s.metadata_json,'$.bodies'),0)>0 AND json_extract(NEW.personalization_json,'$.body') NOT IN(SELECT value FROM json_each(s.metadata_json,'$.bodies')))
BEGIN SELECT RAISE(ABORT,'STUDIO_CONFIGURATION_STALE');END;
UPDATE schema_metadata SET value='107' WHERE key='schema_version';

INSERT INTO policy_versions(id,policy_type,version,locale,title,summary,content_json,legal_basis_json,status)
SELECT 'workshop-return-benefit-v1','returns','atelier-14-v1',locale,title,
 'Beneficiu comercial pentru cutiuțele muzicale personalizate din magazinul online.',
 json_set(content_json,'$.sourceVersion',version,'$.workshopBenefit','Pentru cutiuțele personalizate cumpărate din magazinul nostru online, poți solicita returul fără motiv în 14 zile de la primire. Oferim acest beneficiu comercial și pentru cutiuțele executate după specificațiile tale. Se aplică procedura și condițiile de rambursare din politica de retur. Drepturile tale legale privind conformitatea produsului se păstrează.'),
 legal_basis_json,'draft' FROM policy_versions WHERE policy_type='returns' AND locale='ro-RO' AND status='active';
