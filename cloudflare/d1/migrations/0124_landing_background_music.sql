CREATE TABLE landing_music_tracks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 120),
  r2_key TEXT NOT NULL UNIQUE,
  duration_seconds REAL NOT NULL CHECK(duration_seconds BETWEEN 15 AND 180),
  byte_size INTEGER NOT NULL CHECK(byte_size BETWEEN 44 AND 48000000),
  active INTEGER NOT NULL DEFAULT 0 CHECK(active IN (0,1)),
  rights_confirmed INTEGER NOT NULL DEFAULT 0 CHECK(rights_confirmed IN (0,1)),
  created_by TEXT NOT NULL REFERENCES admin_users(id),
  created_at TEXT NOT NULL,
  CHECK(active=0 OR rights_confirmed=1)
);

CREATE UNIQUE INDEX landing_music_one_active ON landing_music_tracks(active) WHERE active=1;

UPDATE schema_metadata
SET value='124', updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE key='schema_version';
