CREATE TABLE studio_document_exports(
 serial_id TEXT NOT NULL REFERENCES product_serials(id),revision INTEGER NOT NULL CHECK(revision>=0),
 material TEXT NOT NULL CHECK(material IN('photo','label','paper','card')),
 storage_key TEXT NOT NULL UNIQUE,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 bytes INTEGER NOT NULL DEFAULT 0 CHECK(bytes>=0),erased_at TEXT,
 PRIMARY KEY(serial_id,revision,material)
);
CREATE INDEX studio_document_expiry ON studio_document_exports(erased_at,bytes);
UPDATE schema_metadata SET value='106' WHERE key='schema_version';

CREATE TABLE studio_print_tasks(
 serial_id TEXT PRIMARY KEY REFERENCES product_serials(id),revision INTEGER NOT NULL DEFAULT 0,
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','running','done','blocked')),
 attempt INTEGER NOT NULL DEFAULT 0,next_at INTEGER NOT NULL DEFAULT 0,claim TEXT,detail TEXT
);
CREATE INDEX studio_print_due ON studio_print_tasks(state,next_at);
CREATE TRIGGER studio_print_enqueue AFTER INSERT ON product_serials WHEN NEW.public_token IS NOT NULL BEGIN
 INSERT INTO studio_print_tasks(serial_id) VALUES(NEW.id);END;
CREATE TRIGGER studio_print_refresh AFTER INSERT ON studio_production_images BEGIN
 INSERT INTO studio_print_tasks(serial_id,revision) SELECT NEW.serial_id,count(*) FROM studio_production_images WHERE serial_id=NEW.serial_id
 ON CONFLICT(serial_id) DO UPDATE SET revision=excluded.revision,state='pending',attempt=0,next_at=0,claim=NULL,detail=NULL;END;
INSERT INTO studio_print_tasks(serial_id,revision) SELECT s.id,(SELECT count(*) FROM studio_production_images WHERE serial_id=s.id) FROM product_serials s WHERE s.public_token IS NOT NULL;
