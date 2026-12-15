INSERT OR IGNORE INTO permissions(id,code,description)
VALUES('perm_customers_write','customers.write','Editează numele afișat și accesul conturilor de client.');

INSERT OR IGNORE INTO role_permissions(role_id,permission_id)
SELECT id,'perm_customers_write' FROM roles WHERE code IN ('owner','manager');

UPDATE schema_metadata SET value='130',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE key='schema_version';
