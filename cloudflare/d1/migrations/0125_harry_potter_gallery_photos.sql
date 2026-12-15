-- Keep the published cover and the relative order of the existing gallery.
-- Space the existing positions to insert the supplied scenes between them.
WITH existing AS MATERIALIZED (
  SELECT pm.id, pm.sort_order AS previous_order,
         -100 + 10 * (ROW_NUMBER() OVER (
           ORDER BY pm.sort_order, pm.is_primary DESC, pm.created_at DESC, pm.id
         ) - 1) AS next_order
  FROM product_media pm
  JOIN products p ON p.id = pm.product_id
  WHERE p.slug = 'hp-keeper'
    AND pm.media_type = 'image'
    AND pm.usage_type IN ('product', 'hero', 'detail')
    AND pm.status = 'active'
    AND pm.public_access = 1
    AND pm.marketing_approved = 1
    AND pm.rights_status = 'cleared'
    AND pm.id NOT IN ('hp_gallery_lantern_library', 'hp_gallery_torch_corridor', 'hp_gallery_moonlit_forest')
)
UPDATE product_media
SET sort_order = (SELECT next_order FROM existing WHERE existing.id = product_media.id),
    version = version + 1,
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE id IN (SELECT id FROM existing WHERE previous_order <> next_order)
  AND NOT EXISTS (SELECT 1 FROM product_media WHERE id = 'hp_gallery_lantern_library');

UPDATE products
SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), version = version + 1
WHERE slug = 'hp-keeper'
  AND NOT EXISTS (SELECT 1 FROM product_media WHERE id = 'hp_gallery_lantern_library');

WITH scenes(id, source_url, label, height, sort_order) AS (
  VALUES
    ('hp_gallery_lantern_library', '/produse/hp-keeper/biblioteca-cu-felinare.webp',
     'Cutiuța pe un raft de bibliotecă, între cărți și felinare', 1092, -95),
    ('hp_gallery_torch_corridor', '/produse/hp-keeper/coridor-cu-torte.webp',
     'Cutiuța într-un coridor de piatră luminat de torțe', 1089, -85),
    ('hp_gallery_moonlit_forest', '/produse/hp-keeper/padure-la-lumina-lunii.webp',
     'Cutiuța în pădure, la lumina lunii', 1091, -75)
)
INSERT INTO product_media (
  id, product_id, media_type, source_url, alt_text, mime_type, width, height,
  title, usage_type, status, rights_status, marketing_approved, public_access, sort_order, is_primary
)
SELECT s.id, p.id, 'image', s.source_url, s.label, 'image/webp', 1206, s.height,
       s.label, 'product', 'active', 'cleared', 1, 1, s.sort_order, 0
FROM scenes s
JOIN products p ON p.slug = 'hp-keeper'
WHERE NOT EXISTS (SELECT 1 FROM product_media pm WHERE pm.id = s.id);

UPDATE schema_metadata
SET value = '125', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE key = 'schema_version';
