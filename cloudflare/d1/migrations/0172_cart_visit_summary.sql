-- Optional statistics for the latest observed tab. No URLs, visitor IDs or contact data.
ALTER TABLE carts ADD COLUMN visit_summary_json TEXT
 CHECK(visit_summary_json IS NULL OR json_valid(visit_summary_json));
UPDATE schema_metadata SET value='172',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE key='schema_version';
