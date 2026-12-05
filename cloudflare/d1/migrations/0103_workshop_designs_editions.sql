CREATE TABLE studio_designs(
 id TEXT PRIMARY KEY,collection_slug TEXT NOT NULL REFERENCES studio_design_collections(slug),name TEXT NOT NULL,
 media_id TEXT REFERENCES product_media(id),built_in TEXT,
 tier TEXT NOT NULL DEFAULT 'standard' CHECK(tier IN('standard','premium','limited')),
 rights_note TEXT NOT NULL,state TEXT NOT NULL DEFAULT 'draft' CHECK(state IN('draft','active','archived')),
 body_slugs TEXT NOT NULL CHECK(json_valid(body_slugs) AND json_type(body_slugs)='array'),
 CHECK((media_id IS NULL)!=(built_in IS NULL))
);
INSERT INTO studio_designs(id,collection_slug,name,built_in,rights_note,state,body_slugs)
SELECT 'atelier-'||slug,slug,
 CASE slug WHEN 'universe' THEN 'Orbită de seară' WHEN 'love' THEN 'Două inimi' WHEN 'fantasy' THEN 'Castel la apus' WHEN 'memories' THEN 'Album de familie' WHEN 'seasons' THEN 'Prima ninsoare' WHEN 'pets' THEN 'Urme pe hârtie' WHEN 'music' THEN 'Portativ de aur' ELSE 'Sigiliu de atelier' END,
 slug,'Ilustrație vectorială originală a atelierului, v1','active','["kitten","sunshine","halloween","hp-keeper","got-winter"]'
 FROM studio_design_collections;
CREATE TABLE studio_editions(
 id TEXT PRIMARY KEY,name TEXT NOT NULL,story TEXT NOT NULL,body_id TEXT NOT NULL REFERENCES products(id),
 design_id TEXT NOT NULL REFERENCES studio_designs(id),maximum INTEGER NOT NULL CHECK(maximum BETWEEN 1 AND 100000),
 starts TEXT NOT NULL,ends TEXT NOT NULL CHECK(ends>=starts),active INTEGER NOT NULL CHECK(active IN(0,1))
);
CREATE TABLE studio_edition_units(
 edition_id TEXT NOT NULL REFERENCES studio_editions(id),number INTEGER NOT NULL CHECK(number>0),
 order_item_id TEXT NOT NULL REFERENCES order_items(id),unit INTEGER NOT NULL CHECK(unit BETWEEN 1 AND 5),
 name TEXT NOT NULL,total INTEGER NOT NULL,story TEXT NOT NULL,
 PRIMARY KEY(edition_id,number),UNIQUE(order_item_id,unit)
);
CREATE TRIGGER studio_edition_keep_number BEFORE UPDATE ON studio_edition_units BEGIN SELECT RAISE(ABORT,'EDITION_IMMUTABLE');END;
CREATE TRIGGER studio_edition_no_reuse BEFORE DELETE ON studio_edition_units BEGIN SELECT RAISE(ABORT,'EDITION_IMMUTABLE');END;
CREATE TRIGGER studio_edition_check_order BEFORE INSERT ON order_items
WHEN NEW.studio_configuration_id IS NOT NULL AND json_extract(NEW.personalization_json,'$.edition') IS NOT NULL BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM studio_editions e JOIN studio_designs d ON d.id=e.design_id AND d.state='active' AND d.tier='limited'
 WHERE e.id=json_extract(NEW.personalization_json,'$.edition') AND e.design_id=json_extract(NEW.personalization_json,'$.insideDesign') AND e.body_id=NEW.product_id AND e.active=1
 AND date('now') BETWEEN e.starts AND e.ends AND e.maximum>=(SELECT coalesce(max(number),0) FROM studio_edition_units WHERE edition_id=e.id)+NEW.quantity)
 THEN RAISE(ABORT,'STUDIO_CONFIGURATION_STALE') END;
END;
CREATE TRIGGER studio_edition_allocate AFTER INSERT ON order_items
WHEN NEW.studio_configuration_id IS NOT NULL AND json_extract(NEW.personalization_json,'$.edition') IS NOT NULL BEGIN
 INSERT INTO studio_edition_units(edition_id,number,order_item_id,unit,name,total,story)
 SELECT e.id,(SELECT coalesce(max(number),0) FROM studio_edition_units WHERE edition_id=e.id)+n.value,NEW.id,n.value,e.name,e.maximum,e.story
 FROM studio_editions e JOIN json_each('[1,2,3,4,5]') n WHERE e.id=json_extract(NEW.personalization_json,'$.edition') AND n.value<=NEW.quantity;
END;
UPDATE schema_metadata SET value='103' WHERE key='schema_version';

CREATE TABLE studio_production_images(
 serial_id TEXT NOT NULL REFERENCES product_serials(id),side TEXT NOT NULL CHECK(side IN ('inside','outside')),
 version INTEGER NOT NULL CHECK(version>0),image_id TEXT NOT NULL UNIQUE REFERENCES studio_images(id),
 admin_id TEXT NOT NULL REFERENCES admin_users(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(serial_id,side,version)
);
