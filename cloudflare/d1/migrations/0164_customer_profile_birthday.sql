ALTER TABLE review_accounts ADD COLUMN birth_year INTEGER CHECK (birth_year BETWEEN 1 AND 9999);
ALTER TABLE review_accounts ADD COLUMN profile_address_draft_json TEXT
  CHECK (profile_address_draft_json IS NULL OR json_valid(profile_address_draft_json));

UPDATE schema_metadata
SET value = '164', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE key = 'schema_version';
