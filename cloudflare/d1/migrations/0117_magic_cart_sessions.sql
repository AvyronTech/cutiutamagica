-- Extend the commercial cart registry; no parallel checkout/session tables.
ALTER TABLE carts ADD COLUMN account_id TEXT REFERENCES review_accounts(id) ON DELETE SET NULL;
ALTER TABLE carts ADD COLUMN checkout_ciphertext TEXT;
ALTER TABLE carts ADD COLUMN checkout_iv TEXT;
ALTER TABLE carts ADD COLUMN draft_revision INTEGER NOT NULL DEFAULT 0;
ALTER TABLE carts ADD COLUMN client_versions_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(client_versions_json));
ALTER TABLE carts ADD COLUMN cart_hash TEXT;
ALTER TABLE carts ADD COLUMN last_write_id TEXT;
ALTER TABLE carts ADD COLUMN has_email INTEGER NOT NULL DEFAULT 0 CHECK(has_email IN (0,1));
ALTER TABLE carts ADD COLUMN converted_order_id TEXT REFERENCES orders(id) ON DELETE SET NULL;
CREATE INDEX carts_account_active_idx ON carts(account_id,status,expires_at);

UPDATE shipping_policy_configs SET free_over_bani=30000 WHERE code='RO_STANDARD';
-- Administrator confirmed the safety sheet and proprietary fragrance in this conversation.
-- No separate support; no public disclosure of the fragrance's identity.
UPDATE service_offerings SET status='active',metadata_json=json_set(metadata_json,'$.safetyVerified',json('true'),'$.instruction','Aplică parfumul conform fișei de siguranță și instrucțiunilor atelierului. Nu aplica pe mecanism sau pe imagine. Fără suport separat; denumirea parfumului rămâne confidențială.','$.safetyVerificationNote','Confirmat de administrator pentru Magic Cart; fișa de siguranță verificată.'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id='studio-fragrance';
UPDATE billing_prices SET status='active',unit_amount_bani=1500 WHERE id='studio-fragrance-ron' AND service_offering_id='studio-fragrance';

UPDATE schema_metadata SET value='117',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';

-- Keep confirmed per-unit service selections fixed independently of future cart edits.
CREATE TRIGGER magic_cart_selection_immutable
BEFORE UPDATE OF personalization_json ON order_items
WHEN (json_type(OLD.personalization_json,'$.magicCart') IS NOT NULL
 OR (OLD.service_offering_id='studio-fragrance' AND json_type(OLD.personalization_json,'$.fragranceUnits') IS NOT NULL))
 AND NEW.personalization_json IS NOT OLD.personalization_json
BEGIN SELECT RAISE(ABORT,'IMMUTABLE_MAGIC_CART_SELECTION'); END;
