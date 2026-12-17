-- Activate forward-only fiscal automation; historical invoices remain reconciled manually.
CREATE TABLE invoice_workflow_settings (
  id INTEGER PRIMARY KEY CHECK(id=1),
  enabled_at TEXT NOT NULL,
  issue_lease_token TEXT,
  issue_lease_until_ms INTEGER NOT NULL DEFAULT 0
);
INSERT INTO invoice_workflow_settings(id,enabled_at) VALUES(1,strftime('%Y-%m-%dT%H:%M:%fZ','now'));

-- Administrator authorized transmission for both marketplaces; actual order import and
-- provider verification remain required. Do not replay older invoice deliveries.
INSERT INTO marketplace_invoice_settings(provider,enabled_at,updated_at)
SELECT 'emag',enabled_at,enabled_at FROM invoice_workflow_settings WHERE id=1
ON CONFLICT(provider) DO UPDATE SET enabled_at=COALESCE(marketplace_invoice_settings.enabled_at,excluded.enabled_at),updated_at=excluded.updated_at;
INSERT INTO marketplace_invoice_settings(provider,enabled_at,updated_at)
SELECT 'trendyol',enabled_at,enabled_at FROM invoice_workflow_settings WHERE id=1
ON CONFLICT(provider) DO UPDATE SET enabled_at=COALESCE(marketplace_invoice_settings.enabled_at,excluded.enabled_at),updated_at=excluded.updated_at;

CREATE TABLE order_invoice_workflows (
  order_id TEXT PRIMARY KEY REFERENCES orders(id),
  trigger_event TEXT NOT NULL CHECK(trigger_event IN ('payment','delivery','marketplace_order')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','processing','issued','review','closed')),
  invoice_id TEXT REFERENCES invoices(id),
  error_code TEXT,
  email_status TEXT NOT NULL DEFAULT 'pending' CHECK(email_status IN ('pending','sending','sent','review','not_applicable')),
  spv_status TEXT NOT NULL DEFAULT 'pending' CHECK(spv_status IN ('pending','processing','accepted','review')),
  spv_checked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX order_invoice_workflows_queue ON order_invoice_workflows(status,updated_at);

CREATE TABLE delivery_failures (
  order_id TEXT PRIMARY KEY REFERENCES orders(id),
  shipment_id TEXT REFERENCES shipments(id),
  reason TEXT NOT NULL CHECK(reason IN ('refused','uncollected','returned_before_delivery')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','resolved','historical')),
  outbound_cost_bani INTEGER CHECK(outbound_cost_bani>=0),
  return_cost_bani INTEGER CHECK(return_cost_bani>=0),
  cost_reference TEXT,
  approved_by TEXT REFERENCES admin_users(id),
  approved_at TEXT,
  received_at TEXT,
  stock_reconciled_at TEXT,
  detected_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
-- Record known historical refusals without reopening, reissuing or backdating orders.
INSERT INTO delivery_failures(order_id,shipment_id,reason,status,detected_at,updated_at)
SELECT o.id,(SELECT s.id FROM shipments s WHERE s.order_id=o.id ORDER BY s.created_at DESC LIMIT 1),'refused',
 CASE WHEN o.order_status='cancelled' THEN 'historical' ELSE 'pending' END,t.created_at,t.created_at
FROM order_tags t JOIN orders o ON o.id=t.order_id
WHERE t.tag='delivery_refused' AND o.fulfillment_status!='delivered';
CREATE INDEX delivery_failures_status ON delivery_failures(status,detected_at DESC);
UPDATE schema_metadata SET value='140',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';
