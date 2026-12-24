-- Atelier-only stock. The active component has no publication, price, or channel listing.
INSERT INTO melodies(id,title)
VALUES ('melody_atelier_la_vie_en_rose','La Vie en Rose')
ON CONFLICT(id) DO NOTHING;

INSERT INTO products(id,slug,status,name,category)
VALUES ('product_atelier_la_vie_en_rose','atelier-la-vie-en-rose','active','Mecanism Atelier – La Vie en Rose','Atelier')
ON CONFLICT(id) DO NOTHING;

INSERT INTO product_variants(id,product_id,sku,name,melody_id,inventory_policy)
VALUES ('variant_atelier_la_vie_en_rose','product_atelier_la_vie_en_rose','CM-MECH-LVER','Mecanism','melody_atelier_la_vie_en_rose','deny')
ON CONFLICT(id) DO NOTHING;

-- One variant is shared by the beige and black bodies.
INSERT INTO studio_compatibility(body_product_id,mechanism_variant_id,verified)
SELECT id,'variant_atelier_la_vie_en_rose',1
FROM products
WHERE id IN ('product_kitten','product_sunshine')
ON CONFLICT(body_product_id,mechanism_variant_id) DO NOTHING;

INSERT INTO inventory_levels(id,variant_id,location_id,on_hand_quantity)
SELECT 'inventory_atelier_la_vie_en_rose_main','variant_atelier_la_vie_en_rose',id,3
FROM stock_locations WHERE id='location_main' AND active=1
ON CONFLICT(variant_id,location_id) DO NOTHING;

INSERT INTO inventory_movements(id,variant_id,location_id,movement_type,quantity_delta,reference_type,reference_id,reason)
SELECT 'receipt_atelier_la_vie_en_rose_initial',variant_id,location_id,'receipt',3,'migration','0163',
       'Stoc inițial confirmat de administrator: trei mecanisme compatibile cu ambele corpuri Atelier.'
FROM inventory_levels
WHERE id='inventory_atelier_la_vie_en_rose_main'
ON CONFLICT(id) DO NOTHING;

UPDATE schema_metadata SET value='163',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
