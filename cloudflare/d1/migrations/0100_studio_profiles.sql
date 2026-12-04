-- Workshop measurements are versioned independently of the commercial SKU.
CREATE TABLE studio_profile_versions (
  product_id TEXT NOT NULL REFERENCES products(id),
  version INTEGER NOT NULL CHECK(version > 0),
  profile_json TEXT NOT NULL CHECK(json_valid(profile_json)),
  measured INTEGER NOT NULL DEFAULT 0 CHECK(measured IN (0,1)),
  author TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(product_id,version)
);
CREATE TRIGGER studio_profiles_keep_versions BEFORE UPDATE ON studio_profile_versions
BEGIN SELECT RAISE(ABORT,'immutable profile'); END;
CREATE TRIGGER studio_profiles_keep_history BEFORE DELETE ON studio_profile_versions
BEGIN SELECT RAISE(ABORT,'immutable profile'); END;

-- Preview estimates. No finished-product inventory is copied to the workshop.
INSERT INTO studio_profile_versions(product_id,version,profile_json,author)
SELECT id,1,json_object('width',64,'depth',50,'height',36,'lid',4,'wall',3,
  'innerWidth',55,'innerDepth',41,'outerWidth',58,'outerDepth',44,'opening',108,
  'tone',CASE slug WHEN 'got-winter' THEN '#34302d' WHEN 'hp-keeper' THEN '#654634' ELSE '#d4a875' END,
  'finish',CASE slug WHEN 'got-winter' THEN 'Lemn negru' WHEN 'hp-keeper' THEN 'Lemn închis' ELSE 'Lemn natur' END),
  'catalog-preview' FROM products WHERE slug IN ('kitten','hp-keeper','got-winter','sunshine','halloween');

CREATE TABLE studio_compatibility (
  body_product_id TEXT NOT NULL REFERENCES products(id),
  mechanism_variant_id TEXT NOT NULL REFERENCES product_variants(id),
  verified INTEGER NOT NULL DEFAULT 0 CHECK(verified IN (0,1)),
  PRIMARY KEY(body_product_id,mechanism_variant_id)
);
INSERT INTO studio_compatibility(body_product_id,mechanism_variant_id,verified)
SELECT p.product_id,v.id,CASE WHEN v.product_id=p.product_id THEN 1 ELSE 0 END
FROM studio_profile_versions p JOIN product_variants v ON v.status='active'
JOIN products mp ON mp.id=v.product_id AND mp.slug IN ('kitten','sunshine','halloween')
WHERE p.version=1;

CREATE TABLE studio_design_collections (
 slug TEXT PRIMARY KEY, title TEXT NOT NULL UNIQUE
);
INSERT INTO studio_design_collections VALUES
('universe','Magic Universe'),('love','Magic Love'),('fantasy','Magic Fantasy'),('memories','Magic Memories'),
('seasons','Magic Seasons'),('pets','Magic Pets'),('music','Magic Music'),('signature','Magic Signature');

INSERT INTO service_offerings(id,slug,name,short_description,metadata_json) VALUES
('studio-fragrance','atelier-parfum','Parfum de atelier','O semnătură discretă a atelierului nostru, care transformă deschiderea cutiuței într-o experiență memorabilă.', '{"instruction":"Verifică fișa materialului. Aplică pe suport separat de mecanism și de imagine.","safetyVerified":false}'),
('studio-restore','atelier-restaurare','Restaurarea unei fotografii vechi','Restaurare manuală a contrastului, culorii și clarității fotografiei.', '{}'),
('studio-exterior','atelier-ambele-fete','Imagine pe ambele fețe','Personalizează independent interiorul și exteriorul capacului.', '{}'),
('studio-wrap','atelier-ambalaj','Ambalaj cadou premium','Ambalare cadou pentru corpuri cu dimensiuni compatibile.', '{}');
INSERT INTO billing_prices(id,service_offering_id,code,label,unit_amount_bani)
SELECT id||'-ron',id,upper(slug),name,CASE id WHEN 'studio-exterior' THEN 2500 ELSE 1500 END FROM service_offerings
WHERE id IN ('studio-fragrance','studio-restore','studio-exterior','studio-wrap');

UPDATE schema_metadata SET value='100' WHERE key='schema_version';
