-- Product launch approved by the shop administrator: 10 units, 119 RON, verified previous price 145 RON.
-- No changes to the existing products or orders. Audio is disabled until an approved sample exists.
PRAGMA foreign_keys=ON;

INSERT INTO melodies(id,title,rights_status,rights_notes)
SELECT 'melody_cant_help_falling_in_love','Can’t Help Falling in Love','review_required',
       'Titlul indicat de model; înregistrarea audio nu este aprobată sau publicată.'
WHERE EXISTS(SELECT 1 FROM products WHERE slug='sunshine')
ON CONFLICT(id) DO NOTHING;

INSERT INTO products(
  id, slug, status, name, short_name, tagline, short_description, description, story, category, brand, mechanism_type, material, dimensions_text, tax_class, tax_rate_bps, rights_status, rights_notes, seo_title, seo_description, search_terms, landing_collection, landing_order, storefront_state, is_featured, preorder_enabled, details_json, discovery_json, editorial_json, published_at
)
SELECT
  'product_falling_in_love',
  'falling-in-love',
  'active',
  'Cutiuță muzicală „Can’t Help Falling in Love”',
  'Can’t Help Falling in Love',
  'Pentru cineva de care te-ai îndrăgosti din nou, în fiecare zi.',
  'Cutiuță muzicală din lemn bej, cu inimă și mesaj gravat sub capac, mecanism manual și manivelă metalică.',
  'Un gest de iubire care încape în palmă. Cutiuța muzicală „Can’t Help Falling in Love” are un corp din lemn bej cu ornamente gravate, îmbinări închise la culoare și un capac care ascunde o inimă alături de mesajul familiar. În interior se vede mecanismul metalic pus în mișcare de manivelă. Este un cadou romantic pentru o aniversare de cuplu, Dragobete, Valentine’s Day, o cerere în căsătorie sau o zi în care vrei să spui cât de mult înseamnă cineva pentru tine.',
  'Inima gravată păstrează un mesaj simplu: iubirea poate fi exprimată și printr-un obiect mic, ales cu grijă. Rotești manivela, încetinești pentru câteva clipe și transformi un dar de zi cu zi într-o amintire a voastră.',
  'Cadouri speciale',
  'Cutiuța Magică',
  'manual_crank',
  'Lemn',
  'Aprox. 6,4 × 5 × 4,2 cm (lungime × lățime × înălțime)',
  'review_required',
  0,
  'review_required',
  'Imaginea și descrierea provin din referințele furnizate de administrator. Nu există fragment audio aprobat.',
  'Cutiuță muzicală Can’t Help Falling in Love | Cadou romantic',
  'Cutiuță muzicală Can’t Help Falling in Love din lemn bej, cu inimă gravată și manivelă. Cadou romantic pentru cupluri, aniversări, Dragobete sau Valentine’s Day.',
  'cutiuță muzicală Can’t Help Falling in Love, cutiuță muzicală romantică, cutiuță muzicală din lemn bej, cutiuță muzicală cu inimă, cutiuță muzicală cu manivelă, cadou aniversare cuplu, cadou pentru iubită, cadou pentru iubit, cadou de Dragobete, cadou Valentine’s Day, cadou logodnă, cadou romantic sub 150 lei, Can’t Help Falling in Love music box, wooden hand crank music box, romantic music box gift, anniversary gift for couples, Valentine’s Day gift, heart engraved music box',
  'emotion',
  5,
  'available',
  0,
  0,
  '["Melodie: Can’t Help Falling in Love","Dimensiuni: aprox. 6,4 × 5 × 4,2 cm / 2.52 × 1.97 × 1.65 in","Lemn bej cu ornamente gravate și mesaj în interiorul capacului","Mecanism metalic manual cu manivelă laterală","Funcționare: prin rotirea manivelei, cu capacul deschis sau închis; fără baterii.","Curăță cu o lavetă moale și uscată; protejează lemnul și mecanismul de apă, căldură și șocuri.","Obiect decorativ de colecție; nu este jucărie.","Decorurile de ambient din fotografii nu fac parte din cutiuța muzicală."]',
  '{"intro":"Un cadou romantic din lemn, cu mecanism clasic și mesaj gravat, pentru a marca o poveste de iubire, o aniversare sau un moment pe care vrei să îl păstrezi aproape.","audience":"Pentru cineva drag care apreciază muzica, gesturile romantice și obiectele mici care păstrează semnificația unui moment.","occasions":["Aniversarea relației sau a căsătoriei","Dragobete, Valentine’s Day ori o cerere în căsătorie","O surpriză pentru partener, într-o zi obișnuită"],"moments":["Pe noptieră, lângă o fotografie dragă","Pe birou, pentru un răgaz relaxant în timpul zilei","În bibliotecă, alături de obiectele care vă spun povestea"],"fitReasons":["Îi plac cadourile cu mesaje de dragoste.","Preferă gesturile romantice simple și personale.","Apreciază melodiile clasice și obiectele cu mecanism manual.","Îndrăgește lemnul natural și gravurile delicate.","Păstrează cu grijă cadourile cu valoare sentimentală.","Își dorește un obiect discret care să-i amintească de voi doi."],"guides":["craciun"]}',
  '{"story":"O cutiuță din lemn în nuanțe naturale, cu margini calde, gravuri ornamentale și o inimă decupată vizual în jurul mesajului de pe capac. Imaginea vorbește despre apropiere și despre amintirile pe care le construiești împreună cu persoana dragă.","melody":"„Can’t Help Falling in Love” este un titlu asociat unei declarații clasice de iubire. Cutiuța are un mecanism muzical manual, iar mesajul gravat îi completează tema romantică. Fragmentul audio pentru audiție online va fi disponibil după înregistrarea și verificarea lui.","use":"Deschide capacul pentru a vedea mecanismul sau păstrează-l închis. Rotește manivela lent, fără a o forța. Sunetul mecanic se ascultă cel mai plăcut într-un spațiu liniștit, iar cutiuța nu necesită baterii.","gift":"Pentru partenerul tău, pentru un cuplu care sărbătorește o aniversare, pentru logodnici sau pentru cineva care apreciază darurile mici, muzicale și pline de semnificație.","closing":"Câteva rotiri de manivelă, un mesaj care rămâne și o amintire numai a voastră."}',
  strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE EXISTS(SELECT 1 FROM products WHERE slug='sunshine')
ON CONFLICT(id) DO NOTHING;

INSERT INTO product_variants(id,product_id,sku,name,melody_id,status,inventory_policy,attributes_json)
SELECT 'variant_falling_in_love_standard',id,'CM-FALLING-IN-LOVE','Standard','melody_cant_help_falling_in_love','active','deny',
       '{"mechanism":"manual_crank","finish":"beige","length_mm":64,"width_mm":50,"height_mm":42}'
FROM products WHERE id='product_falling_in_love'
ON CONFLICT(id) DO NOTHING;

INSERT INTO product_melodies(product_id,melody_id,is_default)
SELECT id,'melody_cant_help_falling_in_love',1 FROM products WHERE id='product_falling_in_love'
ON CONFLICT(product_id,melody_id) DO NOTHING;

INSERT INTO product_audio_config(product_id,melody_id,display_name,public_enabled,status)
SELECT id,'melody_cant_help_falling_in_love','Can’t Help Falling in Love',0,'disabled' FROM products WHERE id='product_falling_in_love'
ON CONFLICT(product_id) DO NOTHING;

INSERT INTO price_list_items(id,price_list_id,variant_id,price_bani,compare_at_bani,min_quantity)
SELECT 'price_falling_in_love_1','price_list_website_ron',id,11900,14500,1
FROM product_variants WHERE id='variant_falling_in_love_standard'
ON CONFLICT(id) DO NOTHING;

INSERT INTO price_reference_evidence(price_item_id,reference_bani,evidence,approved_by,approved_at)
SELECT id,14500,'Administratorul a confirmat explicit prețul anterior practicat și verificat de 145 lei pentru acest model, la aprobarea lansării.',
       'admin_avyrontech_gmail',strftime('%Y-%m-%dT%H:%M:%fZ','now')
FROM price_list_items WHERE id='price_falling_in_love_1' AND price_bani=11900 AND compare_at_bani=14500
ON CONFLICT(price_item_id) DO NOTHING;

INSERT INTO price_change_history(id,price_item_id,old_price_bani,new_price_bani,changed_by,changed_at)
SELECT 'price_history_falling_in_love_launch',id,14500,11900,'admin_avyrontech_gmail',strftime('%Y-%m-%dT%H:%M:%fZ','now')
FROM price_list_items WHERE id='price_falling_in_love_1' AND price_bani=11900 AND compare_at_bani=14500
ON CONFLICT(id) DO NOTHING;

INSERT INTO channel_listings(id,channel_id,product_id,variant_id,status,title_override)
SELECT 'listing_website_falling_in_love','channel_website',p.id,v.id,'active',p.name
FROM products p JOIN product_variants v ON v.product_id=p.id WHERE v.id='variant_falling_in_love_standard'
ON CONFLICT(id) DO NOTHING;

INSERT INTO inventory_levels(id,variant_id,location_id,on_hand_quantity,reserved_quantity,safety_stock_quantity)
SELECT 'inventory_falling_in_love_main',id,'location_main',10,0,0 FROM product_variants WHERE id='variant_falling_in_love_standard'
ON CONFLICT(id) DO NOTHING;

INSERT INTO inventory_movements(id,variant_id,location_id,movement_type,quantity_delta,reference_type,reference_id,reason,actor_admin_user_id)
SELECT 'inventory_falling_in_love_launch',id,'location_main','receipt',10,'catalog_launch','product_falling_in_love',
       'Stoc inițial fizic de 10 exemplare confirmat explicit de administrator.','admin_avyrontech_gmail'
FROM product_variants WHERE id='variant_falling_in_love_standard'
ON CONFLICT(id) DO NOTHING;

INSERT INTO product_collections(collection_id,product_id,sort_order)
SELECT c.id,p.id,102 FROM collections c CROSS JOIN products p
WHERE c.id IN ('collection_all','collection_crank','collection_gift') AND p.id='product_falling_in_love'
ON CONFLICT(collection_id,product_id) DO NOTHING;

INSERT INTO product_scenes(product_id,scene,accent,occasion)
SELECT id,'garden','#e9b5b1','Pentru iubirea care se regăsește în lucrurile mici.' FROM products WHERE id='product_falling_in_love'
ON CONFLICT(product_id) DO NOTHING;

-- Gallery follows the existing six-slot media convention; related views are interleaved.
WITH media(id,source_url,label,width,height,checksum,file_size,origin,slot,usage,sort_order,is_primary) AS (VALUES
  ('media_falling_in_love_card', '/produse/falling-in-love/card.webp', 'Cutiuță muzicală Can’t Help Falling in Love, vedere de prezentare', 640, 640, '0ae4887772a5f5281e4b1b5a908e2fa2098fcec4321051e536430a9ef27c20f7', 105090, 'ImageGen, referințe 1, 2 și 4', '01_hero', 'hero', 0, 1),
  ('media_falling_in_love_1', '/produse/falling-in-love/1.webp', 'Cutiuța muzicală în decor romantic cu trandafir', 640, 576, '0ea4cdd12493b9e67c683b21421cdb50417d817c47ec9170aefede3d4b507e10', 83312, 'ImageGen, referințe 2 și 3', '02_decor', 'product', 10, 0),
  ('media_falling_in_love_2', '/produse/falling-in-love/2.webp', 'Cutiuța deschisă și închisă, patru perspective', 640, 576, '67cf8ec7a7dd349aca1fcac2410d52216aa390e6e6b95a313639c808e594b800', 55844, 'Fotografie 2 furnizată de administrator', NULL, 'product', 20, 0),
  ('media_falling_in_love_3', '/produse/falling-in-love/3.webp', 'Cutiuța închisă, cu gravură ornamentală pe capac', 640, 576, 'f9a015250810c647ee7f264dfa532ca9659cf23869fb28d17f4f8fcb3449ba85', 99880, 'ImageGen, referințe 2 și 4', '03_closed', 'detail', 30, 0),
  ('media_falling_in_love_4', '/produse/falling-in-love/4.webp', 'Dimensiuni produs: 6,4 × 5 × 4,2 cm', 640, 576, 'fa6651d4db19b598c570666baf4a53a1970c9d95634ebedb3385cd8d698fc1aa', 44864, 'Fotografie 4 furnizată de administrator', '04_dimensions', 'detail', 40, 0),
  ('media_falling_in_love_5', '/produse/falling-in-love/5.webp', 'Mecanismul metalic și manivela, detaliu', 640, 576, '9f491ea1c592446f7ccc11fa793a47e09cdab27cd919ced8a7d136ea8c295918', 122210, 'ImageGen, referințe 1, 2 și 4', '05_mechanism', 'detail', 50, 0),
  ('media_falling_in_love_6', '/produse/falling-in-love/6.webp', 'Cutiuța muzicală pe un raft, lângă cărți', 640, 576, '716d219d93addcf386c2ddc4f2a5d867b5fa501c6695cc87a189b5eccde81277', 79786, 'ImageGen, referințe 2 și 5', '06_melody', 'product', 60, 0),
  ('media_falling_in_love_7', '/produse/falling-in-love/7.webp', 'Cutiuța cu inimă gravată, într-un decor de dar', 640, 576, '0315ba839fbada09411f2683bdbf6959be9b4d3219c6d17623411a77b87eceb4', 65276, 'Fotografie 1 furnizată de administrator', NULL, 'product', 70, 0)
)
INSERT INTO product_media(id,product_id,media_type,source_url,alt_text,mime_type,width,height,checksum_sha256,file_size_bytes,original_filename,slot_code,title,usage_type,sort_order,is_primary,rights_status,marketing_approved,public_access,status,file_format)
SELECT m.id,p.id,'image',m.source_url,m.label,'image/webp',m.width,m.height,m.checksum,m.file_size,m.origin,m.slot,m.label,m.usage,m.sort_order,m.is_primary,'cleared',1,1,'active','webp'
FROM media m CROSS JOIN products p WHERE p.id='product_falling_in_love'
ON CONFLICT(id) DO NOTHING;

-- Social preview and product ambient image remain visible in the media library without entering the product gallery.
INSERT INTO product_media(id,product_id,media_type,source_url,alt_text,mime_type,width,height,checksum_sha256,file_size_bytes,title,usage_type,sort_order,is_primary,rights_status,marketing_approved,public_access,status,file_format)
SELECT 'media_falling_in_love_social',id,'image','/partajare/produs-cutiuta-muzicala-cant-help-falling-in-love.jpg','Previzualizare socială Can’t Help Falling in Love','image/jpeg',1200,630,'0267f809f21f90325c644c4574a0d8899c4a18ab797e61c89f0f4bd53bd6db25',120177,'Previzualizare socială Can’t Help Falling in Love','social',100,0,'cleared',1,1,'active','jpg' FROM products WHERE id='product_falling_in_love'
ON CONFLICT(id) DO NOTHING;

INSERT INTO product_media(id,product_id,media_type,source_url,alt_text,mime_type,width,height,checksum_sha256,file_size_bytes,title,usage_type,sort_order,is_primary,rights_status,marketing_approved,public_access,status,file_format)
SELECT 'media_falling_in_love_scene',id,'image','/produse/falling-in-love/scene-1600.webp','Fundal cinematic romantic al paginii produsului','image/webp',1600,900,'198a24d1e78fdff2ba1f1b2671321b4d048c0d22310892e71abb2760460dbb87',118500,'Fundal cinematic romantic al paginii produsului','story',100,0,'cleared',1,1,'active','webp' FROM products WHERE id='product_falling_in_love'
ON CONFLICT(id) DO NOTHING;

INSERT INTO audit_log(id,actor_label,action,entity_type,entity_id,after_json,metadata_json)
SELECT 'catalog_falling_in_love_launch','Administrator · confirmare explicită','product.create','product',p.id,
       json_object('sku','CM-FALLING-IN-LOVE','priceBani',11900,'referenceBani',14500,'initialStock',10,'collection','emotion'),
       '{"photos":"reference and generated product photography","audioEnabled":false,"marketplacesPublished":false}'
FROM products p WHERE p.id='product_falling_in_love'
ON CONFLICT(id) DO NOTHING;

UPDATE schema_metadata SET value='145',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
