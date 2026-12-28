// Rank before applying the inbox limit. A dismissed reminder must not revive an older copy.
// The monitor emits keys of the form marketing-agent:<blocker>:YYYY-MM-DD.
export const visibleNotifications = `(
 SELECT * FROM (
   SELECT id, notification_type, severity, title, message, action_url, created_at,
     read_at, dismissed_at, deduplication_key,
     ROW_NUMBER() OVER (
       PARTITION BY CASE
         WHEN entity_id='agent_marketing_orders' AND entity_type='ai_agent'
           AND deduplication_key GLOB 'marketing-agent:*:????-??-??'
         THEN substr(deduplication_key,1,length(deduplication_key)-11)
         ELSE 'id:' || id END
       ORDER BY created_at DESC, id DESC
     ) AS reminder_rank
   FROM admin_notifications
   WHERE (expires_at IS NULL OR julianday(expires_at)>julianday('now'))
     AND CASE
       WHEN entity_type='order' AND id='invoice-workflow/issue/'||entity_id THEN NOT EXISTS (
         SELECT 1 FROM order_invoice_workflows w JOIN invoices i ON i.id=w.invoice_id AND i.order_id=w.order_id
         WHERE w.order_id=admin_notifications.entity_id AND w.status='issued'
           AND i.invoice_type='invoice' AND i.status IN ('issued','paid')
       )
       WHEN entity_type='order' AND id='sameday-cod-check/'||entity_id THEN NOT EXISTS (
         SELECT 1 FROM orders o JOIN payment_attempts p ON p.order_id=o.id
         WHERE o.id=admin_notifications.entity_id AND o.payment_status='paid'
           AND o.paid_bani=o.total_bani AND p.amount_bani=o.total_bani AND p.currency=o.currency
           AND p.payment_method='cash_on_delivery' AND p.status='captured'
       )
       WHEN entity_type='integration' AND entity_id='sameday' AND id GLOB 'sameday-sync:*' THEN NOT EXISTS (
         SELECT 1 FROM operational_settings s WHERE s.key='sameday.status_sync'
           AND json_type(s.value_json,'$.lastError')='null'
           AND json_extract(s.value_json,'$.checkedAt')>unixepoch(admin_notifications.created_at)
           AND json_extract(s.value_json,'$.end')>=json_extract(s.value_json,'$.checkedAt')
       )
       ELSE 1 END
 ) WHERE reminder_rank=1 AND dismissed_at IS NULL
)`;
