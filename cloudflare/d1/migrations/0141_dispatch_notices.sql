-- One transport document per order. A lost provider response requires reconciliation.
CREATE TABLE order_dispatch_notices (
  order_id TEXT PRIMARY KEY REFERENCES orders(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','processing','issued','review','closed')),
  series TEXT NOT NULL DEFAULT 'CMAV' CHECK(series='CMAV'),
  number TEXT,
  goods_bani INTEGER CHECK(goods_bani>=0),
  error_code TEXT,
  issued_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(series,number),
  CHECK(status!='issued' OR (number IS NOT NULL AND issued_at IS NOT NULL AND goods_bani IS NOT NULL))
);
CREATE INDEX order_dispatch_notices_queue ON order_dispatch_notices(status,created_at);
CREATE TABLE dispatch_notice_settings (id INTEGER PRIMARY KEY CHECK(id=1),enabled_at TEXT NOT NULL);
INSERT INTO dispatch_notice_settings VALUES(1,strftime('%Y-%m-%dT%H:%M:%fZ','now'));
UPDATE schema_metadata SET value='141',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
