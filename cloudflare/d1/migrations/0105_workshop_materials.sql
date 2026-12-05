CREATE TABLE studio_materials(
 id TEXT PRIMARY KEY,code TEXT NOT NULL UNIQUE,name TEXT NOT NULL,unit TEXT NOT NULL,
 on_hand INTEGER NOT NULL CHECK(on_hand>=0),reserved INTEGER NOT NULL DEFAULT 0 CHECK(reserved BETWEEN 0 AND on_hand),
 version INTEGER NOT NULL DEFAULT 1 CHECK(version>0)
);
CREATE TABLE studio_recipes(
 material_id TEXT NOT NULL REFERENCES studio_materials(id),subject TEXT NOT NULL,units INTEGER NOT NULL CHECK(units BETWEEN 1 AND 10000),
 PRIMARY KEY(material_id,subject)
);
CREATE TABLE studio_material_reservations(
 item_id TEXT NOT NULL REFERENCES order_items(id),material_id TEXT NOT NULL REFERENCES studio_materials(id),units INTEGER NOT NULL CHECK(units>0),
 state TEXT NOT NULL DEFAULT 'held' CHECK(state IN ('held','released','consumed')),PRIMARY KEY(item_id,material_id)
);
CREATE TRIGGER studio_material_hold AFTER INSERT ON order_items WHEN NEW.studio_configuration_id IS NOT NULL BEGIN
 INSERT INTO studio_material_reservations(item_id,material_id,units) SELECT NEW.id,r.material_id,sum(r.units)*NEW.quantity FROM studio_recipes r
 WHERE r.subject='body:'||json_extract(NEW.personalization_json,'$.body') OR r.subject IN (SELECT json_extract(value,'$.id') FROM json_each(NEW.personalization_json,'$.extras'))
 GROUP BY r.material_id;
END;
CREATE TRIGGER studio_material_validate BEFORE INSERT ON studio_material_reservations WHEN NOT EXISTS(SELECT 1 FROM studio_materials WHERE id=NEW.material_id AND on_hand-reserved>=NEW.units)
BEGIN SELECT RAISE(ABORT,'INSUFFICIENT_STOCK'); END;
CREATE TRIGGER studio_material_reserve AFTER INSERT ON studio_material_reservations BEGIN UPDATE studio_materials SET reserved=reserved+NEW.units,version=version+1 WHERE id=NEW.material_id; END;
CREATE TRIGGER studio_material_change BEFORE UPDATE ON studio_material_reservations WHEN OLD.state!='held' OR NEW.state='held' OR NEW.material_id!=OLD.material_id OR NEW.units!=OLD.units OR NEW.item_id!=OLD.item_id
BEGIN SELECT RAISE(ABORT,'MATERIAL_TRANSITION');END;
CREATE TRIGGER studio_material_finish AFTER UPDATE OF state ON studio_material_reservations BEGIN
 UPDATE studio_materials SET reserved=reserved-NEW.units,on_hand=on_hand-CASE WHEN NEW.state='consumed' THEN NEW.units ELSE 0 END,version=version+1 WHERE id=NEW.material_id;
END;
CREATE TRIGGER studio_material_order AFTER UPDATE OF order_status,fulfillment_status ON orders BEGIN
 UPDATE studio_material_reservations SET state=CASE WHEN NEW.order_status='cancelled' THEN 'released' ELSE 'consumed' END
 WHERE item_id IN(SELECT id FROM order_items WHERE order_id=NEW.id) AND state='held' AND (NEW.order_status IN('cancelled','completed') OR NEW.fulfillment_status IN ('shipped','delivered'));
END;
UPDATE schema_metadata SET value='105' WHERE key='schema_version';

CREATE TABLE studio_print_profiles(
 material TEXT NOT NULL CHECK(material IN('photo','label','paper','card')),version INTEGER NOT NULL,
 margin_mm REAL NOT NULL CHECK(margin_mm BETWEEN 3 AND 40), scale_x REAL NOT NULL CHECK(scale_x BETWEEN .95 AND 1.05), scale_y REAL NOT NULL CHECK(scale_y BETWEEN .95 AND 1.05),
 orientation TEXT NOT NULL CHECK(orientation IN('portrait','landscape')), quality TEXT NOT NULL, verified INTEGER NOT NULL CHECK(verified IN(0,1)),
 author TEXT NOT NULL,PRIMARY KEY(material,version)
);
INSERT INTO studio_print_profiles VALUES
 ('photo',1,10,1,1,'portrait','De verificat pe suport',0,'initial'),
 ('label',1,10,1,1,'portrait','De verificat pe suport',0,'initial'),
 ('paper',1,10,1,1,'portrait','De verificat pe suport',0,'initial'),
 ('card',1,10,1,1,'portrait','De verificat pe suport',0,'initial');
CREATE TRIGGER studio_print_keep BEFORE UPDATE ON studio_print_profiles BEGIN SELECT RAISE(ABORT,'IMMUTABLE_PRINT_PROFILE');END;
CREATE TRIGGER studio_print_keep_history BEFORE DELETE ON studio_print_profiles BEGIN SELECT RAISE(ABORT,'IMMUTABLE_PRINT_PROFILE');END;

CREATE TRIGGER studio_validate_designs BEFORE INSERT ON order_items WHEN NEW.studio_configuration_id IS NOT NULL AND EXISTS(
 SELECT 1 FROM json_each(NEW.personalization_json,'$.designs') a LEFT JOIN studio_designs d ON d.id=json_extract(a.value,'$.id')
 WHERE d.state IS NOT 'active' OR json_extract(NEW.personalization_json,'$.body') NOT IN(SELECT value FROM json_each(d.body_slugs))
 OR (d.media_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM product_media m WHERE m.id=d.media_id AND m.status='active' AND m.public_access=1 AND m.rights_status='cleared' AND m.marketing_approved=1))
 OR json_extract(a.value,'$.url') IS NOT CASE WHEN d.built_in IS NOT NULL THEN '/atelier/designs/'||d.built_in||'.svg' ELSE '/media/'||d.media_id END)
BEGIN SELECT RAISE(ABORT,'STUDIO_CONFIGURATION_STALE');END;
