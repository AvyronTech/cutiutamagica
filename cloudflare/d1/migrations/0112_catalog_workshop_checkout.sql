-- Storefront dimensions are width x closed height x depth. Keep print validation independent.
INSERT INTO studio_profile_versions(product_id,version,profile_json,measured,author)
SELECT sp.product_id, sp.version+1,json_set(sp.profile_json,'$.width',65,'$.height',38,'$.depth',50),0,'published-catalog'
FROM studio_profile_versions sp JOIN products p ON p.id=sp.product_id
WHERE p.slug='sunshine' AND p.dimensions_text='6,5 x 3,8 x 5 cm' AND sp.measured=0
AND sp.version=(SELECT max(version) FROM studio_profile_versions WHERE product_id=p.id);
DROP TRIGGER studio_validate_checkout;
CREATE TRIGGER studio_validate_checkout BEFORE INSERT ON order_items WHEN NEW.studio_configuration_id IS NOT NULL BEGIN
 SELECT CASE WHEN NOT EXISTS(
  SELECT 1 FROM studio_configurations c JOIN orders o ON o.id=NEW.order_id
  JOIN review_accounts a ON a.id=c.account_id JOIN customers cu ON cu.id=o.customer_id AND (cu.account_subject=a.id OR cu.id=a.customer_id)
  JOIN studio_profile_versions sp ON sp.product_id=c.body_id AND sp.version=c.profile_version
  JOIN studio_compatibility cp ON cp.body_product_id=c.body_id AND cp.mechanism_variant_id=c.mechanism_id AND cp.verified=1
  JOIN product_variants donor ON donor.id=c.mechanism_id AND donor.inventory_policy='deny' AND donor.status='active'
  JOIN products mp ON mp.id=donor.product_id AND mp.slug NOT LIKE 'hp-%' AND mp.slug!='got-winter'
  JOIN product_variants body ON body.id=NEW.variant_id AND body.product_id=c.body_id AND body.inventory_policy='deny'
  WHERE c.id=NEW.studio_configuration_id AND c.body_id=NEW.product_id AND c.snapshot_json=NEW.personalization_json AND
  NEW.unit_price_bani=json_extract(c.snapshot_json,'$.base') AND sp.version=(SELECT max(version) FROM studio_profile_versions WHERE product_id=c.body_id)
  AND NOT EXISTS(SELECT 1 FROM json_each(c.snapshot_json,'$.extras') j LEFT JOIN service_offerings s ON s.id=json_extract(j.value,'$.id')
    LEFT JOIN billing_prices b ON b.id=s.id||'-ron' WHERE s.status IS NOT 'active' OR b.status IS NOT 'active'
    OR b.unit_amount_bani IS NOT json_extract(j.value,'$.price') OR (s.id='studio-fragrance' AND json_extract(s.metadata_json,'$.safetyVerified') IS NOT 1))
 ) THEN RAISE(ABORT,'STUDIO_CONFIGURATION_STALE') END;
 SELECT CASE WHEN NEW.variant_id!=(SELECT mechanism_id FROM studio_configurations WHERE id=NEW.studio_configuration_id) AND
 NEW.quantity>(SELECT COALESCE(SUM(MAX(0,il.on_hand_quantity-il.reserved_quantity-il.safety_stock_quantity)),0)
 FROM inventory_levels il JOIN stock_locations sl ON sl.id=il.location_id AND sl.active=1 WHERE il.variant_id=(SELECT mechanism_id FROM studio_configurations WHERE id=NEW.studio_configuration_id))
 THEN RAISE(ABORT,'INSUFFICIENT_STOCK') END;
END;

UPDATE schema_metadata SET value='112' WHERE key='schema_version';
