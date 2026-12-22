-- Register model-specific components, with inventory recorded only by the operator.
INSERT OR IGNORE INTO studio_materials(id,code,name,unit,on_hand)
 SELECT 'extra-body-'||slug,'CM-BODY-'||upper(slug),'Corp fără mecanism · '||name,'buc',0 FROM products WHERE slug='falling-in-love';
INSERT OR IGNORE INTO studio_materials(id,code,name,unit,on_hand)
 SELECT 'extra-mechanism-'||slug,'CM-MECH-'||upper(slug),'Mecanism separat · '||name,'buc',0 FROM products WHERE slug='falling-in-love';
INSERT OR IGNORE INTO studio_recipes(material_id,subject,units) SELECT 'extra-body-'||slug,'extra:extra-body:'||slug,1 FROM products WHERE slug='falling-in-love';
INSERT OR IGNORE INTO studio_recipes(material_id,subject,units) SELECT 'extra-mechanism-'||slug,'extra:extra-mechanism:'||slug,1 FROM products WHERE slug='falling-in-love';
UPDATE schema_metadata SET value='158',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
