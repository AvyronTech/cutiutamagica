DROP TRIGGER studio_validate_designs;
CREATE TRIGGER studio_validate_designs BEFORE INSERT ON order_items WHEN NEW.studio_configuration_id IS NOT NULL AND EXISTS(
 SELECT 1 FROM json_each(NEW.personalization_json,'$.designs') a LEFT JOIN studio_designs d ON d.id=json_extract(a.value,'$.id')
 WHERE d.state IS NOT 'active' OR json_extract(NEW.personalization_json,'$.body') NOT IN(SELECT value FROM json_each(d.body_slugs))
 OR (d.media_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM product_media m WHERE m.id=d.media_id AND m.status='active' AND m.public_access=1 AND m.rights_status='cleared' AND m.marketing_approved=1))
 OR json_extract(a.value,'$.url') IS NULL
 OR (d.built_in IS NOT NULL AND json_extract(a.value,'$.url') NOT IN
   ('/atelier/designs/'||d.built_in||'.svg','/atelier/designs/cinema-v1/'||d.built_in||'.jpg'))
 OR (d.media_id IS NOT NULL AND json_extract(a.value,'$.url') IS NOT '/media/'||d.media_id))
BEGIN SELECT RAISE(ABORT,'STUDIO_CONFIGURATION_STALE');END;

UPDATE studio_designs
SET rights_note='Imagine originală generată pentru Cutiuța Magică cu ImageGen. Colecția cinematografică v1.'
WHERE built_in IN ('universe','love','fantasy','memories','seasons','pets','music','signature')
  AND rights_note='Ilustrație vectorială originală a atelierului, v1';
UPDATE schema_metadata SET value='111' WHERE key='schema_version';
