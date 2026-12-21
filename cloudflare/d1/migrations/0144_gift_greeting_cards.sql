-- A printed atelier greeting card is an independent billable service line.
INSERT INTO service_offerings(id,slug,name,short_description,customer_visible,status,metadata_json)
VALUES('gift-greeting-card','felicitare-atelier','Felicitare de atelier','Felicitare tipărită cu modelul și mesajul alese înainte de plată.',1,'active',json_object('instruction','Tipărește modelul și mesajul din fișa cadoului. Include felicitarea în colet fără documente cu preț.'));
INSERT INTO billing_prices(id,service_offering_id,code,label,unit_amount_bani,status)
VALUES('gift-greeting-card-ron','gift-greeting-card','CM-GIFT-CARD','Felicitare de atelier',2500,'active');
UPDATE schema_metadata SET value='144',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
