ALTER TABLE studio_drafts ADD COLUMN cart_pending INTEGER NOT NULL DEFAULT 0 CHECK (cart_pending IN (0, 1));
ALTER TABLE studio_drafts ADD COLUMN cart_configuration_id TEXT REFERENCES studio_configurations(id) ON DELETE SET NULL;

UPDATE schema_metadata
SET value = '135', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE key = 'schema_version';
