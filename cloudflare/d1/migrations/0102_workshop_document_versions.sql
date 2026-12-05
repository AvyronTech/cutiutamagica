CREATE TABLE studio_document_versions(
 product_id TEXT NOT NULL REFERENCES products(id), version INTEGER NOT NULL CHECK(version>0),
 content_json TEXT NOT NULL CHECK(json_valid(content_json)),author TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(product_id,version)
);
CREATE TRIGGER studio_documents_keep_version BEFORE UPDATE ON studio_document_versions BEGIN SELECT RAISE(ABORT,'IMMUTABLE_DOCUMENT');END;
CREATE TRIGGER studio_documents_keep_history BEFORE DELETE ON studio_document_versions BEGIN SELECT RAISE(ABORT,'IMMUTABLE_DOCUMENT');END;
CREATE TABLE studio_settings(
 id INTEGER PRIMARY KEY CHECK(id=1),draft_days INTEGER NOT NULL CHECK(draft_days BETWEEN 1 AND 90),photo_days INTEGER NOT NULL CHECK(photo_days BETWEEN 7 AND 365)
);
INSERT INTO studio_settings VALUES(1,14,60);
ALTER TABLE studio_images ADD COLUMN erased_at TEXT;
CREATE TABLE studio_admin_changes(id INTEGER PRIMARY KEY,admin_id TEXT NOT NULL,subject TEXT NOT NULL,detail_json TEXT NOT NULL CHECK(json_valid(detail_json)),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
UPDATE schema_metadata SET value='102' WHERE key='schema_version';

CREATE TRIGGER studio_validate_private_images BEFORE INSERT ON order_items WHEN NEW.studio_configuration_id IS NOT NULL AND EXISTS(
 SELECT 1 FROM studio_configurations c JOIN studio_images i ON i.id IN(c.inside_id,c.outside_id,c.original_id)
 WHERE c.id=NEW.studio_configuration_id AND i.erased_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT,'STUDIO_CONFIGURATION_STALE'); END;
