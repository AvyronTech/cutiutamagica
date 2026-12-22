-- Public HTML snapshot invalidation supplements the authoritative catalog and shipping revisions.
-- All keys are monotonic; votes only invalidate landing pages, and private mutations are excluded.
INSERT OR IGNORE INTO seo_document_revisions(key,revision,changed_at) VALUES
 ('snapshot:commerce',1,strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 ('snapshot:home',1,strftime('%Y-%m-%dT%H:%M:%fZ','now'));

CREATE TRIGGER snapshot_product_scenes_insert AFTER INSERT ON product_scenes
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_product_scenes_update AFTER UPDATE ON product_scenes
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_product_scenes_delete AFTER DELETE ON product_scenes
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_product_identifier_sources_insert AFTER INSERT ON product_identifier_sources
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_product_identifier_sources_update AFTER UPDATE ON product_identifier_sources
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_product_identifier_sources_delete AFTER DELETE ON product_identifier_sources
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_product_animation_config_insert AFTER INSERT ON product_animation_config
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_product_animation_config_update AFTER UPDATE ON product_animation_config
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_product_animation_config_delete AFTER DELETE ON product_animation_config
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_sales_channels_insert AFTER INSERT ON sales_channels
WHEN NEW.code='website'
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_sales_channels_update AFTER UPDATE OF status,code ON sales_channels
WHEN ((OLD.code='website') OR (NEW.code='website')) AND (OLD.status IS NOT NEW.status OR OLD.code IS NOT NEW.code)
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_sales_channels_delete AFTER DELETE ON sales_channels
WHEN OLD.code='website'
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_price_lists_insert AFTER INSERT ON price_lists
WHEN NEW.channel_id='channel_website' OR EXISTS(SELECT 1 FROM sales_channels WHERE id=NEW.channel_id AND code='website')
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_price_lists_update AFTER UPDATE ON price_lists
WHEN OLD.channel_id='channel_website' OR NEW.channel_id='channel_website' OR EXISTS(SELECT 1 FROM sales_channels WHERE id IN (OLD.channel_id,NEW.channel_id) AND code='website')
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_price_lists_delete AFTER DELETE ON price_lists
WHEN OLD.channel_id='channel_website' OR EXISTS(SELECT 1 FROM sales_channels WHERE id=OLD.channel_id AND code='website')
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_studio_materials_insert AFTER INSERT ON studio_materials
WHEN NEW.id LIKE 'extra-body-%' OR NEW.id LIKE 'extra-mechanism-%' OR EXISTS(SELECT 1 FROM studio_recipes WHERE material_id=NEW.id AND subject LIKE 'extra:%')
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_studio_materials_update AFTER UPDATE OF on_hand,reserved,id ON studio_materials
WHEN ((OLD.id LIKE 'extra-body-%' OR OLD.id LIKE 'extra-mechanism-%' OR EXISTS(SELECT 1 FROM studio_recipes WHERE material_id=OLD.id AND subject LIKE 'extra:%')) OR (NEW.id LIKE 'extra-body-%' OR NEW.id LIKE 'extra-mechanism-%' OR EXISTS(SELECT 1 FROM studio_recipes WHERE material_id=NEW.id AND subject LIKE 'extra:%'))) AND (OLD.on_hand IS NOT NEW.on_hand OR OLD.reserved IS NOT NEW.reserved OR OLD.id IS NOT NEW.id)
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_studio_materials_delete AFTER DELETE ON studio_materials
WHEN OLD.id LIKE 'extra-body-%' OR OLD.id LIKE 'extra-mechanism-%' OR EXISTS(SELECT 1 FROM studio_recipes WHERE material_id=OLD.id AND subject LIKE 'extra:%')
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_studio_recipes_insert AFTER INSERT ON studio_recipes
WHEN NEW.subject LIKE 'extra:%'
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_studio_recipes_update AFTER UPDATE ON studio_recipes
WHEN (OLD.subject LIKE 'extra:%') OR (NEW.subject LIKE 'extra:%')
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_studio_recipes_delete AFTER DELETE ON studio_recipes
WHEN OLD.subject LIKE 'extra:%'
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_service_offerings_insert AFTER INSERT ON service_offerings
WHEN NEW.id IN ('studio-fragrance','studio-wrap','extra-priority','extra-body','extra-mechanism','magic-personalised-card')
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_service_offerings_update AFTER UPDATE OF status,name,metadata_json,tax_rate_bps,id ON service_offerings
WHEN ((OLD.id IN ('studio-fragrance','studio-wrap','extra-priority','extra-body','extra-mechanism','magic-personalised-card')) OR (NEW.id IN ('studio-fragrance','studio-wrap','extra-priority','extra-body','extra-mechanism','magic-personalised-card'))) AND (OLD.status IS NOT NEW.status OR OLD.name IS NOT NEW.name OR OLD.metadata_json IS NOT NEW.metadata_json OR OLD.tax_rate_bps IS NOT NEW.tax_rate_bps OR OLD.id IS NOT NEW.id)
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_service_offerings_delete AFTER DELETE ON service_offerings
WHEN OLD.id IN ('studio-fragrance','studio-wrap','extra-priority','extra-body','extra-mechanism','magic-personalised-card')
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_billing_prices_insert AFTER INSERT ON billing_prices
WHEN NEW.id IN ('studio-fragrance-ron','studio-wrap-ron','extra-priority-ron','extra-body-ron','extra-mechanism-ron','magic-personalised-card-ron')
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_billing_prices_update AFTER UPDATE OF status,unit_amount_bani,id,service_offering_id ON billing_prices
WHEN ((OLD.id IN ('studio-fragrance-ron','studio-wrap-ron','extra-priority-ron','extra-body-ron','extra-mechanism-ron','magic-personalised-card-ron')) OR (NEW.id IN ('studio-fragrance-ron','studio-wrap-ron','extra-priority-ron','extra-body-ron','extra-mechanism-ron','magic-personalised-card-ron'))) AND (OLD.status IS NOT NEW.status OR OLD.unit_amount_bani IS NOT NEW.unit_amount_bani OR OLD.id IS NOT NEW.id OR OLD.service_offering_id IS NOT NEW.service_offering_id)
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_billing_prices_delete AFTER DELETE ON billing_prices
WHEN OLD.id IN ('studio-fragrance-ron','studio-wrap-ron','extra-priority-ron','extra-body-ron','extra-mechanism-ron','magic-personalised-card-ron')
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_promotions_insert AFTER INSERT ON promotions
WHEN NEW.id='promotion_website_volume_2'
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_promotions_update AFTER UPDATE OF status,value,starts_at,ends_at,id ON promotions
WHEN ((OLD.id='promotion_website_volume_2') OR (NEW.id='promotion_website_volume_2')) AND (OLD.status IS NOT NEW.status OR OLD.value IS NOT NEW.value OR OLD.starts_at IS NOT NEW.starts_at OR OLD.ends_at IS NOT NEW.ends_at OR OLD.id IS NOT NEW.id)
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_promotions_delete AFTER DELETE ON promotions
WHEN OLD.id='promotion_website_volume_2'
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_promotion_rules_insert AFTER INSERT ON promotion_rules
WHEN NEW.promotion_id='promotion_website_volume_2'
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_promotion_rules_update AFTER UPDATE ON promotion_rules
WHEN (OLD.promotion_id='promotion_website_volume_2') OR (NEW.promotion_id='promotion_website_volume_2')
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_promotion_rules_delete AFTER DELETE ON promotion_rules
WHEN OLD.promotion_id='promotion_website_volume_2'
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_product_reviews_insert AFTER INSERT ON product_reviews
WHEN NEW.status='approved' AND NEW.review_scope='product'
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_product_reviews_update AFTER UPDATE ON product_reviews
WHEN (OLD.status='approved' AND OLD.review_scope='product') OR (NEW.status='approved' AND NEW.review_scope='product')
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_product_reviews_delete AFTER DELETE ON product_reviews
WHEN OLD.status='approved' AND OLD.review_scope='product'
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_shipping_policy_configs_insert AFTER INSERT ON shipping_policy_configs
WHEN NEW.code='RO_STANDARD'
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_shipping_policy_configs_update AFTER UPDATE ON shipping_policy_configs
WHEN (OLD.code='RO_STANDARD') OR (NEW.code='RO_STANDARD')
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_shipping_policy_configs_delete AFTER DELETE ON shipping_policy_configs
WHEN OLD.code='RO_STANDARD'
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_landing_music_settings_insert AFTER INSERT ON landing_music_settings
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:home';
END;

CREATE TRIGGER snapshot_landing_music_settings_update AFTER UPDATE ON landing_music_settings
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:home';
END;

CREATE TRIGGER snapshot_landing_music_settings_delete AFTER DELETE ON landing_music_settings
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:home';
END;

CREATE TRIGGER snapshot_landing_music_tracks_insert AFTER INSERT ON landing_music_tracks
WHEN NEW.active=1
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:home';
END;

CREATE TRIGGER snapshot_landing_music_tracks_update AFTER UPDATE ON landing_music_tracks
WHEN (OLD.active=1) OR (NEW.active=1)
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:home';
END;

CREATE TRIGGER snapshot_landing_music_tracks_delete AFTER DELETE ON landing_music_tracks
WHEN OLD.active=1
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:home';
END;

CREATE TRIGGER snapshot_magic_rewards_program_insert AFTER INSERT ON magic_rewards_program
WHEN NEW.code='magic_stars'
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:home';
END;

CREATE TRIGGER snapshot_magic_rewards_program_update AFTER UPDATE ON magic_rewards_program
WHEN (OLD.code='magic_stars') OR (NEW.code='magic_stars')
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:home';
END;

CREATE TRIGGER snapshot_magic_rewards_program_delete AFTER DELETE ON magic_rewards_program
WHEN OLD.code='magic_stars'
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:home';
END;

CREATE TRIGGER snapshot_magic_reward_activities_insert AFTER INSERT ON magic_reward_activities
WHEN NEW.customer_visible=1
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:home';
END;

CREATE TRIGGER snapshot_magic_reward_activities_update AFTER UPDATE ON magic_reward_activities
WHEN (OLD.customer_visible=1) OR (NEW.customer_visible=1)
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:home';
END;

CREATE TRIGGER snapshot_magic_reward_activities_delete AFTER DELETE ON magic_reward_activities
WHEN OLD.customer_visible=1
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:home';
END;

CREATE TRIGGER snapshot_magic_vote_candidates_insert AFTER INSERT ON magic_vote_candidates
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:home';
END;

CREATE TRIGGER snapshot_magic_vote_candidates_update AFTER UPDATE ON magic_vote_candidates
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:home';
END;

CREATE TRIGGER snapshot_magic_vote_candidates_delete AFTER DELETE ON magic_vote_candidates
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:home';
END;

CREATE TRIGGER snapshot_magic_vote_ballots_insert AFTER INSERT ON magic_vote_ballots
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:home';
END;

CREATE TRIGGER snapshot_magic_vote_ballots_update AFTER UPDATE ON magic_vote_ballots
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:home';
END;

CREATE TRIGGER snapshot_magic_vote_ballots_delete AFTER DELETE ON magic_vote_ballots
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:home';
END;

CREATE TRIGGER snapshot_products_preorder_update AFTER UPDATE OF preorder_enabled ON products
WHEN OLD.preorder_enabled IS NOT NEW.preorder_enabled
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

CREATE TRIGGER snapshot_journal_editorial_delete AFTER DELETE ON journal_editorial_articles WHEN OLD.status='published'
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='catalog';
END;

-- Marketing approval is an additional public-media eligibility gate; duration
-- and MIME type also feed the public audio and video metadata.
CREATE TRIGGER snapshot_product_media_approval_update AFTER UPDATE OF marketing_approved,mime_type,duration_seconds,created_at ON product_media
WHEN OLD.marketing_approved IS NOT NEW.marketing_approved OR OLD.mime_type IS NOT NEW.mime_type OR OLD.duration_seconds IS NOT NEW.duration_seconds OR OLD.created_at IS NOT NEW.created_at
BEGIN
  UPDATE seo_document_revisions SET revision=revision+1,changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='snapshot:commerce';
END;

-- A bounded global KV write allowance leaves room for authentication, rate
-- limiting and other existing uses of the same Workers Free account.
CREATE TABLE storefront_snapshot_budget (
  id INTEGER PRIMARY KEY CHECK(id=1),
  utc_day TEXT NOT NULL,
  writes INTEGER NOT NULL CHECK(writes>=0)
);

UPDATE schema_metadata SET value='160',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
