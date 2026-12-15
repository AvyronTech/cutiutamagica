PRAGMA foreign_keys = ON;

UPDATE products
SET name = 'Cutiuta Muzicala Harry Potter WB',
    short_name = CASE short_name WHEN 'Intro Harry Potter WB' THEN 'Harry Potter WB' ELSE short_name END,
    seo_title = REPLACE(seo_title, 'Intro Harry Potter WB', 'Harry Potter WB'),
    seo_description = REPLACE(seo_description, 'Intro Harry Potter WB', 'Harry Potter WB'),
    version = version + 1,
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE id = 'product_hp_keeper' AND name = 'Cutiuta Muzicala Intro Harry Potter WB';

UPDATE channel_listings
SET title_override = 'Cutiuta Muzicala Harry Potter WB',
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE id = 'listing_website_hp-keeper' AND title_override = 'Cutiuta Muzicala Intro Harry Potter WB';

UPDATE product_media
SET alt_text = 'Cutiuta Muzicala Harry Potter WB',
    version = version + 1,
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE id = 'media_hp_keeper_hero' AND alt_text = 'Cutiuta Muzicala Intro Harry Potter WB';

-- The website sold this model at 124 RON before this change. Use the same
-- 30-day reference rule as the admin editor and keep historical prices intact.
INSERT INTO price_change_history(id, price_item_id, old_price_bani, new_price_bani, changed_by, changed_at)
SELECT 'price_history_halloween_95_20261215', id, price_bani, 9500,
       'admin_avyrontech_gmail', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM price_list_items
WHERE id = 'price_halloween_1' AND price_bani = 12400
ON CONFLICT(id) DO NOTHING;

UPDATE price_list_items
SET compare_at_bani = (
      SELECT CASE WHEN prior_bani > 9500 THEN prior_bani END
      FROM (
        SELECT MIN(12400, COALESCE(MIN(MIN(old_price_bani, new_price_bani)), 12400)) AS prior_bani
        FROM price_change_history
        WHERE price_item_id = 'price_halloween_1'
          AND id <> 'price_history_halloween_95_20261215'
          AND changed_at >= strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-30 days')
      )
    ),
    price_bani = 9500,
    updated_at = (SELECT changed_at FROM price_change_history WHERE id = 'price_history_halloween_95_20261215')
WHERE id = 'price_halloween_1' AND price_bani = 12400
  AND EXISTS (SELECT 1 FROM price_change_history WHERE id = 'price_history_halloween_95_20261215');

DELETE FROM price_reference_evidence
WHERE price_item_id IN (
  SELECT pi.id FROM price_list_items pi
  JOIN price_change_history ph ON ph.price_item_id = pi.id AND ph.changed_at = pi.updated_at
  WHERE ph.id = 'price_history_halloween_95_20261215' AND pi.compare_at_bani IS NULL
);

INSERT INTO price_reference_evidence(price_item_id, reference_bani, evidence, approved_by, approved_at)
SELECT pi.id, pi.compare_at_bani, 'Prețul public anterior verificat în lista magazinului și în istoricul ultimelor 30 de zile.',
       ph.changed_by, ph.changed_at
FROM price_list_items pi
JOIN price_change_history ph ON ph.price_item_id = pi.id AND ph.changed_at = pi.updated_at
WHERE ph.id = 'price_history_halloween_95_20261215' AND pi.compare_at_bani IS NOT NULL
ON CONFLICT(price_item_id) DO UPDATE SET
  reference_bani = excluded.reference_bani,
  evidence = excluded.evidence,
  approved_by = excluded.approved_by,
  approved_at = excluded.approved_at;

UPDATE products
SET version = version + 1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE id = 'product_halloween'
  AND EXISTS (
    SELECT 1 FROM price_list_items pi
    JOIN price_change_history ph ON ph.price_item_id = pi.id AND ph.changed_at = pi.updated_at
    WHERE ph.id = 'price_history_halloween_95_20261215'
  );

UPDATE schema_metadata
SET value = '122', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE key = 'schema_version';
