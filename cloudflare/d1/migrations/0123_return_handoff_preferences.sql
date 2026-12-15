-- Optional return logistics, separate from the acknowledgement e-mail and public receipt.
ALTER TABLE return_requests
  ADD COLUMN handoff_json TEXT CHECK (handoff_json IS NULL OR json_valid(handoff_json));

UPDATE schema_metadata
SET value = '123', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE key = 'schema_version';
