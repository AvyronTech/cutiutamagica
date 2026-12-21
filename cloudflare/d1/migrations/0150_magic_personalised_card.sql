-- A fully configured A6 card is a separate atelier service, preserving the existing 25 RON catalogue cards.
INSERT INTO service_offerings(id,slug,name,short_description,customer_visible,status,metadata_json)
VALUES('magic-personalised-card','felicitare-personalizata-magic','Felicitare personalizată','Felicitare A6 creată în Magic Digital Experiences și imprimată pentru cutiuța aleasă.',1,'active',json_object('instruction','Tipărește configurația A6 salvată pe linia serviciului și include-o lângă exemplarul indicat.','extraMagic',json_object('physical',0)));
INSERT INTO billing_prices(id,service_offering_id,code,label,unit_amount_bani,status)
VALUES('magic-personalised-card-ron','magic-personalised-card','CM-MAGIC-CARD-A6','Felicitare personalizată A6',4500,'active');
UPDATE schema_metadata SET value='150',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
