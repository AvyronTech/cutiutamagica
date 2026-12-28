-- Previously the built-in track played only when no upload was active.
-- Preserve the audible selection on upgrade, including an explicit mute.
UPDATE landing_music_settings SET fallback_enabled=0 WHERE id=1 AND fallback_enabled=1
  AND EXISTS(SELECT 1 FROM landing_music_tracks WHERE active=1 AND rights_confirmed=1 AND removed_at IS NULL);
DROP INDEX landing_music_one_active;
CREATE INDEX landing_music_playlist ON landing_music_tracks(created_at,id)
  WHERE active=1 AND rights_confirmed=1 AND removed_at IS NULL;

-- Keep the old campaign for order history. Standard Duo/Trio use magicBundlePrice.
UPDATE promotions SET status='ended', updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE id='promotion_website_volume_2' AND status<>'ended';

UPDATE schema_metadata SET value='170',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE key='schema_version';
