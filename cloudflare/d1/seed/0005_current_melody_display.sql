-- Fresh local catalogs use the current Kitten and Moon title. Audio is activated by migration 0166.
INSERT OR IGNORE INTO product_audio_config(product_id,display_name)
SELECT id,'Can’t Help Falling in Love' FROM products WHERE id='product_kitten';
