-- Rename the same three proposals; do not reset votes, subscriptions or identities.
UPDATE magic_vote_candidates
SET title_ro='Cutiuța Regelui Leu', title_en='The Lion King Music Box',
 version=version+1, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE id='magic-vote-1' AND title_ro='Zodia Leu' AND title_en='Leo Zodiac'
 AND image_url='/produse/vot/zodia-leu.webp';
UPDATE magic_vote_candidates
SET title_ro='Jack și Pirații din Caraibe', title_en='Jack and the Pirates of the Caribbean',
 version=version+1, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE id='magic-vote-2' AND title_ro='Pirații Caraibilor' AND title_en='Pirates of the Caribbean'
 AND image_url='/produse/vot/piratii-caraibilor.webp';
UPDATE magic_vote_candidates
SET title_ro='Cutiuța La Mulți Ani', title_en='Happy Birthday Music Box',
 version=version+1, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE id='magic-vote-3' AND title_ro='La mulți ani' AND title_en='Happy Birthday'
 AND image_url='/produse/vot/happy-birthday.webp';
UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='catalog';
UPDATE schema_metadata SET value='156',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
