import {
  EmailDeliveryUncertainError,
  EmailQuotaDeferred,
  sendOrderOwnerNotification,
  sendOrderConfirmation,
  sendOrderShippedNotification,
  sendOrderReviewInvitation,
} from "../integrations/resend";
import type { CommerceEnv } from "../integrations/provider-runtime";
import { safeErrorMetadata } from "../security/logging";

import { serviceStages } from "../services/email-monitoring";
import { sendServiceEmail } from "../services/customer-service-email";

const orderHandlers = {
  "marketplace.owner_email": sendOrderOwnerNotification,
  "customer.confirmation": sendOrderConfirmation,
  "customer.shipped": sendOrderShippedNotification,
  "customer.review": sendOrderReviewInvitation,
};
export type OrderEmailDestination = keyof typeof orderHandlers | keyof typeof serviceStages;
const keys = [...Object.keys(orderHandlers), ...Object.keys(serviceStages)];
export function isOrderEmailDestination(type: unknown): type is OrderEmailDestination {
  return typeof type === "string" && keys.includes(type);
}
const destinations = keys.map((k) => "'" + k + "'").join(",");

export async function enqueueWorkshopEmail(env: CommerceEnv, serial: string) {
  try {
    const row = await env.DB.prepare(
      "SELECT i.order_id FROM product_serials s JOIN order_items i ON i.id=s.order_item_id WHERE s.id=?1 AND i.studio_configuration_id IS NOT NULL",
    )
      .bind(serial)
      .first<{ order_id: string }>();
    if (row) await enqueueOrderEmails(env, row.order_id);
  } catch (error) {
    console.error("studio.email_queue_failed", safeErrorMetadata(error));
  }
}

// The hourly dispatcher recovers events committed while the queue was unavailable.
export async function enqueueOrderEmails(env: CommerceEnv, orderId?: string) {
  try {
    const rows = await env.DB.prepare(
      `SELECT aggregate_id,destination FROM outbox_events WHERE
      destination IN (${destinations}) AND status='pending' AND available_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now')
      AND (?1 IS NULL OR aggregate_id=?1)
      ORDER BY CASE WHEN destination='customer.confirmation' THEN 0 ELSE 1 END,available_at,id LIMIT 25`,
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

/** Legacy messages already in the queue can predate the durable confirmation job. */
export async function deliverOrderConfirmation(env: CommerceEnv, orderId: string) {
  const job = await env.DB.prepare("SELECT 1 FROM outbox_events WHERE id=?1")
    .bind(`customer-email:confirmation:${orderId}`)
    .first();
  if (job) await deliverOrderEmail(env, orderId, "customer.confirmation");
  else await sendOrderConfirmation(env, orderId);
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
  let outcome: Awaited<ReturnType<typeof sendOrderConfirmation>> | void;
  try {
    outcome =
      destination in serviceStages
        ? await sendServiceEmail(env, orderId, destination as keyof typeof serviceStages)
        : await orderHandlers[destination as keyof typeof orderHandlers](env, orderId);
  } catch (error) {
    if (error instanceof EmailQuotaDeferred) {
      await env.DB.prepare(
        `UPDATE outbox_events SET status='pending',available_at=?2,
        attempt_count=attempt_count-1,locked_at=NULL,last_error_code='EMAIL_QUOTA_DEFERRED'
        WHERE id=?1 AND status='processing'`,
      )
        .bind(id, error.retryAt)
        .run();
      return;
    }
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
  if (typeof outcome === "object") {
    await env.DB.prepare(
      `UPDATE outbox_events SET status='pending',available_at=?2,
      attempt_count=attempt_count-1,locked_at=NULL,last_error_code=NULL WHERE id=?1 AND status='processing'`,
    )
      .bind(id, outcome.availableAt)
      .run();
    return;
  }
  const status =
    outcome === "carrier_missing"
      ? "EMAIL_CARRIER_NOT_CONFIRMED"
      : outcome === "skipped"
        ? "EMAIL_SKIPPED"
        : null;
  await env.DB.prepare(
    `UPDATE outbox_events SET status='completed',completed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),
    locked_at=NULL,last_error_code=?2 WHERE id=?1 AND status='processing'`,
  )
    .bind(id, status)
    .run();
}
