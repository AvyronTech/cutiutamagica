-- Activate the three confirmed proposals only if the original slots are still untouched.
-- Preserve any existing proposal identity, votes and history.
UPDATE magic_vote_candidates
SET title_ro='Zodia Leu', title_en='Leo Zodiac',
 description_ro='O constelație de albastru și aur, cu leul zodiacal în centrul poveștii.',
 description_en='A constellation of blue and gold, with the zodiac lion at the heart of the story.',
 image_url='/produse/vot/zodia-leu.webp', status='active', version=version+1,
 updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE id='magic-vote-1' AND title_ro='Povestea I' AND title_en='Story I'
 AND status='draft' AND archived_votes=0
 AND NOT EXISTS(SELECT 1 FROM magic_vote_ballots WHERE candidate_id='magic-vote-1');

UPDATE magic_vote_candidates
SET title_ro='Pirații Caraibilor', title_en='Pirates of the Caribbean',
 description_ro='Un căpitan legendar, lemn gravat și promisiunea unei aventuri pe mare.',
 description_en='A legendary captain, engraved wood and the promise of an adventure at sea.',
 image_url='/produse/vot/piratii-caraibilor.webp', status='active', version=version+1,
 updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE id='magic-vote-2' AND title_ro='Povestea II' AND title_en='Story II'
 AND status='draft' AND archived_votes=0
 AND NOT EXISTS(SELECT 1 FROM magic_vote_ballots WHERE candidate_id='magic-vote-2');

UPDATE magic_vote_candidates
SET title_ro='La mulți ani', title_en='Happy Birthday',
 description_ro='Un carusel de lumină și detalii aurii pentru o aniversare de neuitat.',
 description_en='A carousel of light and golden details for a birthday to remember.',
 image_url='/produse/vot/happy-birthday.webp', status='active', version=version+1,
 updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE id='magic-vote-3' AND title_ro='Povestea III' AND title_en='Story III'
 AND status='draft' AND archived_votes=0
 AND NOT EXISTS(SELECT 1 FROM magic_vote_ballots WHERE candidate_id='magic-vote-3');

-- Index identity-wide duplicate checks and individual withdrawal without deleting historical ballots.
CREATE INDEX magic_vote_ballots_voter ON magic_vote_ballots(voter_hash);
CREATE INDEX magic_vote_ballots_network ON magic_vote_ballots(network_hash);

UPDATE schema_metadata SET value='151',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
