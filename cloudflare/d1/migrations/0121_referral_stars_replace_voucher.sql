-- Existing voucher promises and issued promotion codes remain historical records.
-- New orders explicitly snapshot stars; the legacy bani field stays for compatibility.
ALTER TABLE referral_redemptions ADD COLUMN advocate_reward_kind TEXT NOT NULL DEFAULT 'voucher'
 CHECK(advocate_reward_kind IN('voucher','stars'));
ALTER TABLE referral_redemptions ADD COLUMN advocate_reward_stars INTEGER NOT NULL DEFAULT 0
 CHECK(advocate_reward_stars BETWEEN 0 AND 100);
UPDATE schema_metadata SET value='121',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
