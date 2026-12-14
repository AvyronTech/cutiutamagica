-- The activity registry has been authoritative since migration 51. Legacy
-- stars_for_referral (0..20) is deliberately untouched; no table rebuild needed.
UPDATE magic_reward_activities SET stars=30,
 description='30 de stele pentru recomandarea confirmată după prima livrare eligibilă a prietenului.',
 updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE code='referral_completed';
UPDATE schema_metadata SET value='120',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
