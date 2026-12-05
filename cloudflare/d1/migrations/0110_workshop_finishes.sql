UPDATE studio_compatibility SET verified=1 WHERE body_product_id IN(SELECT id FROM products WHERE slug IN('kitten','sunshine')) AND mechanism_variant_id IN(SELECT v.id FROM product_variants v JOIN products p ON p.id=v.product_id WHERE p.slug IN('kitten','sunshine','halloween'));
INSERT INTO studio_profile_versions(product_id,version,profile_json,measured,author)
SELECT sp.product_id,sp.version+1,json_set(sp.profile_json,'$.finish',CASE p.slug WHEN 'kitten' THEN 'Bej' ELSE 'Negru' END,'$.tone',CASE p.slug WHEN 'kitten' THEN '#d4a875' ELSE '#292525' END),sp.measured,'catalog-finish-reference'
FROM studio_profile_versions sp JOIN products p ON p.id=sp.product_id WHERE p.slug IN('kitten','sunshine') AND sp.version=(SELECT max(version) FROM studio_profile_versions WHERE product_id=sp.product_id);
UPDATE schema_metadata SET value='110' WHERE key='schema_version';
