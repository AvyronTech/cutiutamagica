import {
  EmailDeliveryUncertainError,
  sendOrderOwnerNotification,
  sendOrderShippedNotification,
  sendOrderReviewInvitation,
} from "../integrations/resend";
import type { CommerceEnv } from "../integrations/provider-runtime";
import { safeErrorMetadata } from "../security/logging";

const destinations = "'marketplace.owner_email','customer.shipped','customer.review'";
export type OrderEmailDestination =
  "marketplace.owner_email" | "customer.shipped" | "customer.review";

// The hourly dispatcher recovers events committed while the queue was unavailable.
export async function enqueueOrderEmails(env: CommerceEnv, orderId?: string) {
  try {
    const rows = await env.DB.prepare(
      `SELECT aggregate_id,destination FROM outbox_events WHERE
      destination IN (${destinations}) AND status='pending' AND available_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now')
      AND (?1 IS NULL OR aggregate_id=?1) ORDER BY available_at,id LIMIT 25`,
    )
      .bind(orderId ?? null)
      .all<{ aggregate_id: string; destination: OrderEmailDestination }>();
    if (rows.results.length)
      await env.COMMERCE_EVENTS.sendBatch(
        rows.results.map((row) => ({
          body: { version: 7, type: row.destination, orderId: row.aggregate_id },
        })),
      );
    if (!orderId)
      await env.DB.prepare(
        `UPDATE outbox_events SET status='dead_letter',last_error_code='EMAIL_DELIVERY_UNCERTAIN'
      WHERE destination IN (${destinations}) AND status='processing' AND locked_at < strftime('%Y-%m-%dT%H:%M:%fZ','now','-15 minutes')`,
      ).run();
  } catch (error) {
    console.error("order.email_queue_failed", safeErrorMetadata(error));
  }
}

export async function deliverOrderEmail(
  env: CommerceEnv,
  orderId: string,
  destination: OrderEmailDestination,
) {
  const claim = await env.DB.prepare(
    `UPDATE outbox_events SET status='processing',attempt_count=attempt_count+1,
    locked_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE aggregate_id=?1 AND destination=?2
    AND status='pending' AND available_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now') RETURNING id`,
  )
    .bind(orderId, destination)
    .first<{ id: string }>();
  if (!claim) return;
  const { id } = claim;
  try {
    const send = {
      "marketplace.owner_email": sendOrderOwnerNotification,
      "customer.shipped": sendOrderShippedNotification,
      "customer.review": sendOrderReviewInvitation,
    }[destination];
    await send(env, orderId);
  } catch (error) {
    const uncertain = error instanceof EmailDeliveryUncertainError;
    await env.DB.prepare(
      `UPDATE outbox_events SET status=CASE WHEN ?1 OR attempt_count>=5 THEN 'dead_letter' ELSE 'pending' END,
      last_error_code=?2, locked_at=NULL WHERE id=?3 AND status='processing'`,
    )
      .bind(uncertain ? 1 : 0, uncertain ? "EMAIL_DELIVERY_UNCERTAIN" : "EMAIL_SEND_FAILED", id)
      .run();
    if (!uncertain) throw error;
    return;
  }
  await env.DB.prepare(
    `UPDATE outbox_events SET status='completed',completed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),
    locked_at=NULL,last_error_code=NULL WHERE id=?1 AND status='processing'`,
  )
    .bind(id)
    .run();
}
