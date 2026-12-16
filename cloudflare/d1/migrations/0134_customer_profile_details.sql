ALTER TABLE review_accounts ADD COLUMN contact_phone_e164 TEXT;
ALTER TABLE review_accounts ADD COLUMN avatar_preset TEXT;
ALTER TABLE review_accounts ADD COLUMN avatar_object_key TEXT;
ALTER TABLE customer_addresses ADD COLUMN sector INTEGER NOT NULL DEFAULT 0 CHECK (sector BETWEEN 0 AND 6);

UPDATE schema_metadata
SET value = '134', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE key = 'schema_version';
