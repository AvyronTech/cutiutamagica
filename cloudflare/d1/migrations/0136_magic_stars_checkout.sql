CREATE INDEX magic_star_rewards_promotion_code_idx
ON magic_star_rewards(promotion_code_id) WHERE promotion_code_id IS NOT NULL;

CREATE TRIGGER magic_star_reward_checkout_limit
BEFORE INSERT ON promotion_redemptions
WHEN NEW.status IN ('reserved','consumed') AND EXISTS (
  SELECT 1 FROM magic_star_rewards WHERE promotion_code_id=NEW.promotion_code_id
) AND NOT EXISTS (
  SELECT 1 FROM magic_star_rewards r
  JOIN promotion_codes pc ON pc.id=r.promotion_code_id
  JOIN promotions p ON p.id=pc.promotion_id
  WHERE pc.id=NEW.promotion_code_id AND r.status='active'
    AND r.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
    AND pc.status='active' AND (pc.usage_limit IS NULL OR pc.used_count<pc.usage_limit)
    AND p.status='active' AND (p.ends_at IS NULL OR p.ends_at>strftime('%Y-%m-%dT%H:%M:%fZ','now'))
)
BEGIN
  SELECT RAISE(ABORT, 'MAGIC_STAR_REWARD_UNAVAILABLE');
END;

CREATE TRIGGER magic_star_reward_reopen
AFTER UPDATE OF status ON promotion_codes
WHEN OLD.status='consumed' AND NEW.status='active'
BEGIN
  UPDATE magic_star_rewards SET status='active', used_at=NULL
  WHERE promotion_code_id=NEW.id AND status='used'
    AND expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now');
END;

UPDATE magic_star_rewards SET status='active', used_at=NULL
WHERE status='used' AND expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
  AND EXISTS (
    SELECT 1 FROM promotion_codes pc
    WHERE pc.id=magic_star_rewards.promotion_code_id AND pc.status='active'
      AND (pc.usage_limit IS NULL OR pc.used_count<pc.usage_limit)
  );

UPDATE schema_metadata
SET value='136', updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE key='schema_version';
