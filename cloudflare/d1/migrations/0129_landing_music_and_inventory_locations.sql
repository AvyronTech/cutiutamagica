ALTER TABLE landing_music_tracks ADD COLUMN removed_at TEXT;
CREATE TABLE landing_music_settings (
  id INTEGER PRIMARY KEY CHECK(id=1),
  fallback_enabled INTEGER NOT NULL CHECK(fallback_enabled IN (0,1))
);
INSERT INTO landing_music_settings(id,fallback_enabled) VALUES(1,1);
CREATE TABLE landing_music_daily (
  event_day TEXT NOT NULL,
  track_id TEXT NOT NULL,
  starts INTEGER NOT NULL DEFAULT 0,
  listened_sessions INTEGER NOT NULL DEFAULT 0,
  listened_seconds REAL NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(event_day,track_id)
);

ALTER TABLE stock_locations ADD COLUMN stock_group TEXT NOT NULL DEFAULT 'warehouse'
  CHECK(stock_group IN ('warehouse','store'));
INSERT OR IGNORE INTO stock_locations(id,code,name,location_type,stock_group,active)
VALUES('location_online_store','ONLINE_STORE','Magazin online','workshop','store',1);

UPDATE schema_metadata SET value='129',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE key='schema_version';
