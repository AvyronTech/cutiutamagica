-- Fresh local catalogs use the current label without changing any audio file.
INSERT OR IGNORE INTO product_audio_config(product_id,display_name)
SELECT id,'You Are My Sunshine - Refren' FROM products WHERE id='product_kitten';
