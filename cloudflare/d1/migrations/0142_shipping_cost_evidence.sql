-- One supplier document line can be booked once, including across shipments.
CREATE UNIQUE INDEX financial_shipping_evidence_unique ON financial_entries(
 lower(trim(json_extract(metadata_json,'$.supplier'))),upper(trim(external_id)),lower(trim(json_extract(metadata_json,'$.documentLine')))
) WHERE entry_type='shipping' AND json_extract(metadata_json,'$.source')='shipping_cost';
CREATE INDEX financial_shipping_shipment ON financial_entries(json_extract(metadata_json,'$.shipmentId'))
 WHERE entry_type='shipping';
UPDATE schema_metadata SET value='142',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
