-- Standard products keep their commercial identity. Capture only future physical order lines.
ALTER TABLE order_items ADD COLUMN workshop_standard_json TEXT CHECK(workshop_standard_json IS NULL OR json_valid(workshop_standard_json));
CREATE TRIGGER workshop_standard_capture AFTER INSERT ON order_items
WHEN NEW.studio_configuration_id IS NULL AND NEW.variant_id IS NOT NULL AND EXISTS(SELECT 1 FROM products WHERE id=NEW.product_id AND product_type='music_box')
BEGIN
 UPDATE order_items SET workshop_standard_json=(
 SELECT json_object('standard',1,'product',NEW.product_name,'body',p.slug,'melody',coalesce(NEW.melody_name,''),'finish',coalesce(json_extract(sp.profile_json,'$.finish'),NEW.variant_name,''),
 'story',coalesce(p.story,''),'profile',json(coalesce(sp.profile_json,'{}')),'measured',coalesce(sp.measured,0),'extras',json('[]'),
 'total',NEW.unit_price_bani,'insideBrief','','outsideBrief','','guide',json(CASE WHEN g.content_json IS NOT NULL THEN json_set(g.content_json,'$.version',g.version) END),
 'printProfiles',json((SELECT json_group_array(json_object('material',a.material,'version',a.version,'margin_mm',a.margin_mm,'scale_x',a.scale_x,'scale_y',a.scale_y,'orientation',a.orientation,'quality',a.quality,'verified',a.verified))
 FROM studio_print_profiles a WHERE version=(SELECT max(version) FROM studio_print_profiles b WHERE b.material=a.material))))
 FROM products p LEFT JOIN studio_profile_versions sp ON sp.product_id=p.id AND sp.version=(SELECT max(version) FROM studio_profile_versions WHERE product_id=p.id)
 LEFT JOIN studio_document_versions g ON g.product_id=p.id AND g.version=(SELECT max(version) FROM studio_document_versions WHERE product_id=p.id)
 WHERE p.id=NEW.product_id) WHERE id=NEW.id;
END;
CREATE TRIGGER workshop_standard_snapshot_immutable BEFORE UPDATE OF workshop_standard_json ON order_items
WHEN OLD.workshop_standard_json IS NOT NULL BEGIN SELECT RAISE(ABORT,'IMMUTABLE_STANDARD_SNAPSHOT'); END;

CREATE VIEW workshop_standard_candidates AS
SELECT oi.id line,oi.variant_id,oi.order_id,n.value unit,oi.workshop_standard_json snapshot
FROM order_items oi JOIN orders o ON o.id=oi.order_id
JOIN json_each((WITH RECURSIVE seq(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM seq WHERE i<oi.quantity) SELECT json_group_array(i) FROM seq)) n
WHERE oi.workshop_standard_json IS NOT NULL AND o.order_status NOT IN ('cancelled','draft') AND
((o.payment_method_requested='cash_on_delivery' AND o.order_status IN ('confirmed','processing','completed')) OR o.payment_status='paid');
CREATE VIEW workshop_serial_sequence AS
SELECT max(coalesce((SELECT max(rowid) FROM product_serials),0),
 coalesce((SELECT max(CAST(substr(serial_code,9) AS INTEGER)) FROM product_serials
 WHERE serial_code GLOB ('CM-'||strftime('%Y')||'-[0-9]*') AND length(substr(serial_code,9)) BETWEEN 1 AND 12 AND substr(serial_code,9) NOT GLOB '*[^0-9]*'),0)) current_value;
CREATE TRIGGER workshop_standard_accepted AFTER UPDATE OF order_status,payment_status ON orders BEGIN
 INSERT INTO product_serials(id,variant_id,serial_code,order_item_id,studio_unit,public_token,public_snapshot)
 SELECT lower(hex(randomblob(16))),u.variant_id,'CM-'||strftime('%Y')||'-'||printf('%06d',(SELECT current_value FROM workshop_serial_sequence)+row_number() OVER(ORDER BY u.line,u.unit)),
 u.line,u.unit,lower(hex(randomblob(16))),json_object('model',json_extract(u.snapshot,'$.product'),'slug',json_extract(u.snapshot,'$.body'),'melody',json_extract(u.snapshot,'$.melody'),'finish',json_extract(u.snapshot,'$.finish'),'story',json_extract(u.snapshot,'$.story'))
 FROM workshop_standard_candidates u WHERE u.order_id=NEW.id
 AND NOT EXISTS(SELECT 1 FROM product_serials s WHERE s.order_item_id=u.line AND (s.studio_unit=u.unit OR s.studio_unit IS NULL));
END;
CREATE TRIGGER workshop_standard_captured AFTER UPDATE OF workshop_standard_json ON order_items WHEN NEW.workshop_standard_json IS NOT NULL BEGIN
 INSERT INTO product_serials(id,variant_id,serial_code,order_item_id,studio_unit,public_token,public_snapshot)
 SELECT lower(hex(randomblob(16))),u.variant_id,'CM-'||strftime('%Y')||'-'||printf('%06d',(SELECT current_value FROM workshop_serial_sequence)+row_number() OVER(ORDER BY u.line,u.unit)),
 u.line,u.unit,lower(hex(randomblob(16))),json_object('model',json_extract(u.snapshot,'$.product'),'slug',json_extract(u.snapshot,'$.body'),'melody',json_extract(u.snapshot,'$.melody'),'finish',json_extract(u.snapshot,'$.finish'),'story',json_extract(u.snapshot,'$.story'))
 FROM workshop_standard_candidates u WHERE u.line=NEW.id
 AND NOT EXISTS(SELECT 1 FROM product_serials s WHERE s.order_item_id=u.line AND (s.studio_unit=u.unit OR s.studio_unit IS NULL));
END;
DROP TRIGGER studio_units_after_order;
CREATE TRIGGER studio_units_after_order AFTER UPDATE OF order_status,payment_status ON orders BEGIN
 INSERT INTO product_serials(id,variant_id,serial_code,order_item_id,studio_unit,public_token,public_snapshot)
 SELECT lower(hex(randomblob(16))),u.variant_id,'CM-'||strftime('%Y')||'-'||printf('%06d',(SELECT current_value FROM workshop_serial_sequence)+row_number() OVER(ORDER BY u.line,u.unit)),
 u.line,u.unit,lower(hex(randomblob(16))),json_object('model',p.name,'slug',u.slug,'melody',u.melody_name,'finish',u.finish,'story',coalesce(p.story,''))
 FROM studio_accepted_units u JOIN products p ON p.slug=u.slug WHERE u.order_id=NEW.id
 AND NOT EXISTS(SELECT 1 FROM product_serials s WHERE s.order_item_id=u.line AND s.studio_unit=u.unit);
END;
UPDATE schema_metadata SET value='109' WHERE key='schema_version';
