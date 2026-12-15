INSERT OR IGNORE INTO audit_log(id,actor_label,action,entity_type,entity_id,channel_id,before_json,after_json)
SELECT 'retire-esteto-0131','Administrare magazin','integration.channel.disable','sales_channel',id,id,
       json_object('status',status,'connectionMode',connection_mode),
       json_object('status','disabled','connectionMode','disabled')
FROM sales_channels
WHERE code='esteto' AND status<>'disabled';

UPDATE integration_accounts
SET status='disabled',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE provider='esteto' AND channel_id='channel_esteto' AND status<>'disabled';

UPDATE provider_configurations
SET status='disabled',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE provider='esteto' AND status<>'disabled';

UPDATE sales_channels
SET status='disabled',connection_mode='disabled',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE code='esteto' AND (status<>'disabled' OR connection_mode<>'disabled');

UPDATE schema_metadata
SET value='131',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE key='schema_version';
