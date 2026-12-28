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
   WHERE expires_at IS NULL OR julianday(expires_at)>julianday('now')
 ) WHERE reminder_rank=1 AND dismissed_at IS NULL
)`;
