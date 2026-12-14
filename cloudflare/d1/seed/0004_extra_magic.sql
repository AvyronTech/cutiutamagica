-- Operational catalogue configuration. No schema change or fabricated stock.
UPDATE service_offerings SET name='Ambalaj Cutie Premium',short_description='Un ambalaj atent ales, gata să devină un cadou.',status='active',metadata_json=json_set(metadata_json,'$.extraMagic.enabled',json('true')) WHERE id='studio-wrap';
UPDATE billing_prices SET unit_amount_bani=2000,status='active',label='Ambalaj Cutie Premium' WHERE id='studio-wrap-ron';
INSERT INTO service_offerings(id,slug,name,short_description,status,customer_visible,metadata_json) VALUES
 ('extra-priority','procesare-prioritara-atelier','Procesare Prioritară în atelier','Comanda ta ajunge cu prioritate pe masa atelierului.','active',1,'{"extraMagic":{"enabled":true,"physical":false,"orderLevel":true}}'),
 ('extra-body','cutiuta-lemn-fara-mecanism','Cutiuță din lemn fără mecanism','Modelul cutiuței alese, fără mecanism muzical.','active',1,'{"extraMagic":{"enabled":true,"physical":true}}'),
 ('extra-mechanism','mecanism-muzical-suplimentar','Mecanism muzical suplimentar','Un mecanism cu aceeași melodie ca modelul ales.','active',1,'{"extraMagic":{"enabled":true,"physical":true}}')
 ON CONFLICT(id) DO NOTHING;
INSERT INTO billing_prices(id,service_offering_id,code,label,unit_amount_bani,status) VALUES
 ('extra-priority-ron','extra-priority','CM-EX-PRIORITY','Procesare Prioritară în atelier',2500,'active'),
 ('extra-body-ron','extra-body','CM-EX-BODY','Cutiuță din lemn fără mecanism',4500,'active'),
 ('extra-mechanism-ron','extra-mechanism','CM-EX-MECH','Mecanism muzical suplimentar',5900,'active') ON CONFLICT(id) DO NOTHING;
-- Component stock is deliberately not copied from finished music boxes.
INSERT OR IGNORE INTO studio_materials(id,code,name,unit,on_hand)
 SELECT 'extra-body-'||slug,'CM-BODY-'||upper(slug),'Corp fără mecanism · '||name,'buc',0 FROM products WHERE slug IN('kitten','sunshine','halloween','hp-keeper','got-winter');
INSERT OR IGNORE INTO studio_materials(id,code,name,unit,on_hand)
 SELECT 'extra-mechanism-'||slug,'CM-MECH-'||upper(slug),'Mecanism separat · '||name,'buc',0 FROM products WHERE slug IN('kitten','sunshine','halloween','hp-keeper','got-winter');
INSERT OR IGNORE INTO studio_recipes(material_id,subject,units) SELECT 'extra-body-'||slug,'extra:extra-body:'||slug,1 FROM products WHERE slug IN('kitten','sunshine','halloween','hp-keeper','got-winter');
INSERT OR IGNORE INTO studio_recipes(material_id,subject,units) SELECT 'extra-mechanism-'||slug,'extra:extra-mechanism:'||slug,1 FROM products WHERE slug IN('kitten','sunshine','halloween','hp-keeper','got-winter');
-- Instructions are private production metadata, retained in confirmed snapshots.
UPDATE service_offerings SET metadata_json=json_set(metadata_json,'$.instruction',CASE id
 WHEN 'studio-wrap' THEN 'Ambalează separat fiecare exemplar selectat în cutia premium; verifică integritatea ambalajului.'
 WHEN 'extra-priority' THEN 'Prioritizează întreaga comandă în atelier. Verifică preluarea curierului; estimarea nu reprezintă o garanție a curierului.'
 WHEN 'extra-body' THEN 'Adaugă separat un corp din lemn fără mecanism, identic modelului comandat. Nu demonta produse complete fără o operațiune de stoc aprobată.'
 WHEN 'extra-mechanism' THEN 'Adaugă separat mecanismul cu aceeași melodie ca modelul comandat. Nu monta mecanismul suplimentar în cutiuța principală.' END)
 WHERE id IN('studio-wrap','extra-priority','extra-body','extra-mechanism');
