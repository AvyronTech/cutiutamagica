-- Dedicated workshop stock. Keep complete boxes, their reservations and extras intact.
INSERT INTO melodies(id,title) VALUES('melody_cant_help_falling_in_love','Can’t Help Falling in Love')
ON CONFLICT(id) DO NOTHING;
INSERT INTO products(id,slug,status,name,category)
VALUES('product_atelier_falling_in_love','atelier-falling-in-love','active','Mecanism Atelier – Can’t Help Falling in Love','Atelier')
ON CONFLICT(id) DO NOTHING;
INSERT INTO product_variants(id,product_id,sku,name,melody_id,inventory_policy)
VALUES('variant_atelier_falling_in_love','product_atelier_falling_in_love','CM-MECH-CHFIL','Mecanism','melody_cant_help_falling_in_love','deny')
ON CONFLICT(id) DO NOTHING;

-- Only inherit existing fit checks for the same melody.
INSERT INTO studio_compatibility(body_product_id,mechanism_variant_id,verified)
SELECT c.body_product_id,'variant_atelier_falling_in_love',c.verified
FROM studio_compatibility c JOIN product_variants v ON v.id=c.mechanism_variant_id
WHERE v.id='variant_kitten_standard' AND v.melody_id='melody_cant_help_falling_in_love'
ON CONFLICT(body_product_id,mechanism_variant_id) DO NOTHING;

INSERT INTO inventory_levels(id,variant_id,location_id,on_hand_quantity)
SELECT 'inventory_atelier_falling_in_love_main','variant_atelier_falling_in_love',id,20
FROM stock_locations WHERE id='location_main' AND active=1
ON CONFLICT(variant_id,location_id) DO NOTHING;
INSERT INTO inventory_movements(id,variant_id,location_id,movement_type,quantity_delta,reference_type,reference_id,reason)
SELECT 'receipt_atelier_falling_in_love_0167',variant_id,location_id,'receipt',20,'migration','0167',
 'Stoc inițial confirmat de administrator pentru Atelier · Can’t Help Falling in Love'
FROM inventory_levels WHERE id='inventory_atelier_falling_in_love_main' AND changes()=1
ON CONFLICT(id) DO NOTHING;
UPDATE schema_metadata SET value='167',updated_at=CURRENT_TIMESTAMP WHERE key='schema_version';
