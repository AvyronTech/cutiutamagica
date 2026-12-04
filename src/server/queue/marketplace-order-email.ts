import { EmailDeliveryUncertainError, sendOrderOwnerNotification } from "../integrations/resend";
import type { CommerceEnv } from "../integrations/provider-runtime";
import { safeErrorMetadata } from "../security/logging";

const destination = "marketplace.owner_email";

// The D1 trigger commits the event with the order. The hourly sweep also covers
// manual imports and a queue outage immediately after the import transaction.
export async function enqueueMarketplaceOrderEmails(env: CommerceEnv, orderId?: string) {
  try {
    const query = env.DB.prepare(`SELECT aggregate_id FROM outbox_events WHERE
      destination=? AND status='pending' ${orderId ? "AND aggregate_id=?" : ""}
      ORDER BY created_at,id LIMIT 25`);
    const rows = await query
      .bind(...(orderId ? [destination, orderId] : [destination]))
      .all<{ aggregate_id: string }>();
    if (rows.results.length)
      await env.COMMERCE_EVENTS.sendBatch(
        rows.results.map((row) => ({
          body: { version: 7, type: "marketplace.owner_email", orderId: row.aggregate_id },
        })),
      );
    if (!orderId) {
      // A terminated send may already have reached the provider. Flag it for reconciliation.
      await env.DB.prepare(
        `UPDATE outbox_events SET status='dead_letter',last_error_code='EMAIL_DELIVERY_UNCERTAIN'
        WHERE destination=? AND status='processing' AND locked_at < strftime('%Y-%m-%dT%H:%M:%fZ','now','-15 minutes')`,
      )
        .bind(destination)
        .run();
    }
  } catch (error) {
    console.error("marketplace.email_queue_failed", safeErrorMetadata(error));
  }
}

export async function deliverMarketplaceOrderEmail(env: CommerceEnv, orderId: string) {
  const id = "marketplace-email:" + orderId;
  const claim = await env.DB.prepare(
    `UPDATE outbox_events SET status='processing',
    attempt_count=attempt_count+1,locked_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
    WHERE id=? AND destination=? AND status='pending'`,
  )
    .bind(id, destination)
    .run();
  if (!claim.meta.changes) return;
  try {
    await sendOrderOwnerNotification(env, orderId);
  } catch (error) {
    const uncertain = error instanceof EmailDeliveryUncertainError;
    await env.DB.prepare(
      `UPDATE outbox_events SET status=CASE WHEN ? OR attempt_count>=5 THEN 'dead_letter' ELSE 'pending' END,
      last_error_code=?, locked_at=NULL WHERE id=? AND status='processing'`,
    )
      .bind(uncertain ? 1 : 0, uncertain ? "EMAIL_DELIVERY_UNCERTAIN" : "EMAIL_SEND_FAILED", id)
      .run();
    if (!uncertain) throw error;
    return;
  }
  await env.DB.prepare(
    `UPDATE outbox_events SET status='completed',completed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),
    locked_at=NULL,last_error_code=NULL WHERE id=? AND status='processing'`,
  )
    .bind(id)
    .run();
}
