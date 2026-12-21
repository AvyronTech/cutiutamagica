import { deliverOrderConfirmation } from "./order-email";
import {
  isScheduledMaintenanceMessage,
  processScheduledMaintenance,
  type ScheduledMaintenanceMessage,
} from "./scheduled-maintenance";
import { safeErrorMetadata } from "@/server/security/logging";
import {
  isAvyronQueueMessage,
  processAvyronSync,
  type AvyronQueueMessage,
} from "@/server/queue/avyron-sync-consumer";
import {
  EmailDeliveryUncertainError,
  sendOrderOwnerNotification,
  sendOrderShippedNotification,
  sendReturnAcknowledgementForId,
  sendReturnOwnerNotification,
} from "@/server/integrations/resend";
import {
  isSeoCheckMessage,
  isSeoScheduleMessage,
  type SeoCheckMessage,
  type SeoScheduleMessage,
} from "./seo-check-message";
import type { CommerceEnv } from "@/server/integrations/provider-runtime";
import {
  isTrendyolPoll,
  processTrendyolPoll,
  type TrendyolPollMessage,
} from "../services/trendyol-sync";

interface CommerceNotificationQueueMessage {
  version: 1;
  outboxId: string;
}

interface OrderEmailQueueMessage {
  version: 2;
  type: "order.email";
  orderId: string;
}

interface TransactionalEmailQueueMessage {
  version: 3;
  type: "order.shipped" | "return.email";
  entityId: string;
}

type CommerceQueueMessage =
  | CommerceNotificationQueueMessage
  | OrderEmailQueueMessage
  | TransactionalEmailQueueMessage
  | AvyronQueueMessage
  | TrendyolPollMessage
  | ScheduledMaintenanceMessage
  | SeoCheckMessage
  | SeoScheduleMessage
  | {
      version: 7;
      type:
        | "marketplace.owner_email"
        | "customer.confirmation"
        | "customer.review"
        | "customer.shipped";
      orderId: string;
    }
  | { version: 7; type: "marketplace.invoice" | "invoice.automatic"; orderId: string }
  | { version: 7; type: "shipping.tracking"; shipmentId: string }
  | { version: 7; type: "emag.poll" }
  | { version: 8; type: "social.native"; postId: string }
  | { version: 8; type: "social.calendar_sync"; channel: "facebook" | "instagram" | "threads" };

type OutboxRow = Record<string, string | number | null>;

function isCommerceQueueMessage(value: unknown): value is CommerceNotificationQueueMessage {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return candidate.version === 1 && typeof candidate.outboxId === "string";
}

function isOrderEmailQueueMessage(value: unknown): value is OrderEmailQueueMessage {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    candidate.version === 2 &&
    candidate.type === "order.email" &&
    typeof candidate.orderId === "string"
  );
}

function isTransactionalEmailQueueMessage(value: unknown): value is TransactionalEmailQueueMessage {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    candidate.version === 3 &&
    (candidate.type === "order.shipped" || candidate.type === "return.email") &&
    typeof candidate.entityId === "string"
  );
}

async function settleEmailTasks(
  tasks: Array<Promise<unknown>>,
  label: string,
  entityId: string,
): Promise<"ack" | "retry"> {
  const results = await Promise.allSettled(tasks);
  const failures = results.filter((result) => result.status === "rejected");
  for (const failure of failures) {
    if (failure.status === "rejected") console.error(label, { entityId, error: failure.reason });
  }
  return failures.some(
    (failure) =>
      failure.status === "rejected" && !(failure.reason instanceof EmailDeliveryUncertainError),
  )
    ? "retry"
    : "ack";
}

function parseNotificationPayload(payload: string): {
  type: string;
  severity: string;
  title: string;
  message: string;
  actionUrl: string | null;
} | null {
  try {
    const value = JSON.parse(payload) as Record<string, unknown>;
    if (typeof value.title !== "string" || typeof value.message !== "string") return null;
    return {
      type: typeof value.type === "string" ? value.type : "system",
      severity: typeof value.severity === "string" ? value.severity : "info",
      title: value.title,
      message: value.message,
      actionUrl: typeof value.actionUrl === "string" ? value.actionUrl : null,
    };
  } catch {
    return null;
  }
}

async function markFailed(
  db: D1Database,
  outboxId: string,
  code: string,
  message: string,
): Promise<void> {
  await db
    .prepare(
      `
    UPDATE outbox_events
    SET status = 'failed',
        attempt_count = attempt_count + 1,
        last_error_code = ?1,
        last_error_message = ?2,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = ?3 AND status != 'completed'
  `,
    )
    .bind(code, message.slice(0, 500), outboxId)
    .run();
}

async function processMessage(db: D1Database, outboxId: string): Promise<"ack" | "retry"> {
  const row = await db
    .prepare(
      `
    SELECT id, aggregate_type, aggregate_id, event_type, destination, payload_json, status
    FROM outbox_events
    WHERE id = ?1
  `,
    )
    .bind(outboxId)
    .first<OutboxRow>();

  if (!row || row.status === "completed") return "ack";
  if (row.aggregate_type === "order") {
    const accepted = await db
      .prepare(
        `SELECT 1 AS accepted FROM orders WHERE id=?1 AND order_status!='cancelled'
       AND (payment_method_requested!='card' OR (payment_status='paid' AND paid_bani=total_bani))`,
      )
      .bind(row.aggregate_id)
      .first<{ accepted: number }>();
    // A provisional card checkout must never appear as a new accepted order.
    // Leave the outbox pending; the captured-payment webhook queues it again.
    if (!accepted) return "ack";
  }
  if (row.destination !== "admin.notification") {
    await markFailed(db, outboxId, "ADAPTER_NOT_CONFIGURED", `Destination: ${row.destination}`);
    return "ack";
  }

  const notification = parseNotificationPayload(String(row.payload_json ?? ""));
  if (!notification) {
    await markFailed(
      db,
      outboxId,
      "INVALID_NOTIFICATION_PAYLOAD",
      "Payload incomplet sau invalid.",
    );
    return "ack";
  }

  const notificationId = crypto.randomUUID();
  const [notificationResult] = await db.batch<OutboxRow>([
    db
      .prepare(
        `
      INSERT OR IGNORE INTO admin_notifications (
        id, notification_type, severity, title, message, entity_type,
        entity_id, deduplication_key, action_url
      ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
    `,
      )
      .bind(
        notificationId,
        notification.type,
        notification.severity,
        notification.title,
        notification.message,
        row.aggregate_type,
        row.aggregate_id,
        `outbox:${outboxId}`,
        notification.actionUrl,
      ),
    db
      .prepare(
        `
      UPDATE outbox_events
      SET status = 'completed',
          attempt_count = attempt_count + 1,
          completed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
          last_error_code = NULL,
          last_error_message = NULL,
          updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
      WHERE id = ?1 AND status != 'completed'
    `,
      )
      .bind(outboxId),
  ]);

  return notificationResult.success ? "ack" : "retry";
}

export async function consumeCommerceEvents(batch: MessageBatch<unknown>, env: Env): Promise<void> {
  for (const message of batch.messages) {
    const calendar = message.body as {
      version?: number;
      type?: string;
      channel?: "facebook" | "instagram" | "threads";
    } | null;
    if (
      calendar?.version === 8 &&
      calendar.type === "social.calendar_sync" &&
      calendar.channel &&
      ["facebook", "instagram", "threads"].includes(calendar.channel)
    ) {
      try {
        await (
          await import("../services/native-social")
        ).processNativeCalendarSync(env, calendar.channel);
      } catch (error) {
        console.error("social.calendar_failed", safeErrorMetadata(error));
      }
      message.ack();
      continue;
    }
    const native = message.body as { version?: number; type?: string; postId?: string } | null;
    if (
      native?.version === 8 &&
      native.type === "social.native" &&
      typeof native.postId === "string" &&
      /^[a-f0-9-]{36}$/.test(native.postId)
    ) {
      try {
        const { processNativeSocial } = await import("../services/native-social");
        await processNativeSocial(env, native.postId);
      } catch (error) {
        console.error("social.native_failed", safeErrorMetadata(error));
      }
      message.ack();
      continue;
    }

    if (isSeoScheduleMessage(message.body)) {
      try {
        const { scheduleSeoHealth } = await import("../services/seo-health-monitor");
        await scheduleSeoHealth(env);
        message.ack();
      } catch (error) {
        console.error("seo.schedule_failed", safeErrorMetadata(error));
        message.ack();
      }
      continue;
    }
    if (isSeoCheckMessage(message.body)) {
      try {
        const { processSeoCheck } = await import("../services/seo-health-monitor");
        await processSeoCheck(env, message.body);
        message.ack();
      } catch (error) {
        console.error("seo.check_failed", safeErrorMetadata(error));
        // One queue attempt; expired leases are recovered by the next bounded scheduler run.
        message.ack();
      }
      continue;
    }
    const work = message.body as {
      version?: unknown;
      type?: unknown;
      orderId?: unknown;
      shipmentId?: unknown;
      serial?: unknown;
      deliveryId?: unknown;
    } | null;
    if (work?.version === 7) {
      try {
        if (
          work.type === "cart.recovery" &&
          typeof work.deliveryId === "string" &&
          /^[a-f0-9-]{36}$/.test(work.deliveryId)
        ) {
          const { processCartRecovery } = await import("../services/cart-recovery");
          await processCartRecovery(env, work.deliveryId);
          message.ack();
          continue;
        }
        if (
          work.type === "workshop.print" &&
          typeof work.serial === "string" &&
          /^[a-f0-9]{32}$/.test(work.serial)
        ) {
          const { runWorkshopPrint } = await import("../services/workshop-print-tasks");
          await runWorkshopPrint(env, work.serial);
        } else if (work.type === "invoice.automatic" && typeof work.orderId === "string") {
          const { processAutomaticInvoice } = await import("../services/order-invoice-workflow");
          await processAutomaticInvoice(env as CommerceEnv, work.orderId);
        } else if (work.type === "marketplace.invoice" && typeof work.orderId === "string") {
          const { processMarketplaceInvoice } = await import("../services/marketplace-invoices");
          await processMarketplaceInvoice(env as CommerceEnv, work.orderId);
        } else if (
          (work.type === "marketplace.owner_email" ||
            work.type === "customer.confirmation" ||
            work.type === "customer.review" ||
            work.type === "customer.shipped") &&
          typeof work.orderId === "string"
        ) {
          const { deliverOrderEmail } = await import("./order-email");
          await deliverOrderEmail(env, work.orderId, work.type);
        } else if (work.type === "shipping.tracking" && typeof work.shipmentId === "string") {
          const { checkCustomerShipment } = await import("../services/shipping-insights");
          await checkCustomerShipment(env, work.shipmentId);
        } else if (work.type === "emag.poll") {
          const { pollEmagOrders } = await import("../services/emag-orders");
          await pollEmagOrders(env as CommerceEnv);
        }
        message.ack();
      } catch (error) {
        console.error("marketplace.sync_failed", safeErrorMetadata(error));
        message.retry({ delaySeconds: 180 });
      }
      continue;
    }
    if (isTrendyolPoll(message.body)) {
      try {
        await processTrendyolPoll(env as CommerceEnv, message.body);
        message.ack();
      } catch (error) {
        console.error("trendyol.sync_failed", safeErrorMetadata(error));
        const backoff = Math.min(900, 30 * 2 ** (message.attempts - 1));
        message.retry({ delaySeconds: backoff + Math.floor(Math.random() * 30) });
      }
      continue;
    }
    if (isScheduledMaintenanceMessage(message.body)) {
      try {
        await processScheduledMaintenance(env, message.body);
        message.ack();
      } catch (error) {
        console.error("maintenance.task_failed", {
          task: message.body.type,
          error: safeErrorMetadata(error),
        });
        message.retry({ delaySeconds: 60 });
      }
      continue;
    }
    if (isAvyronQueueMessage(message.body)) {
      try {
        const result = await processAvyronSync(env, message.body);
        if (result.action === "ack") message.ack();
        else message.retry({ delaySeconds: result.delaySeconds ?? 30 });
      } catch (error) {
        console.error("avyron.sync_queue_failed", {
          message: message.body,
          error: safeErrorMetadata(error),
        });
        message.retry({ delaySeconds: 30 });
      }
      continue;
    }
    if (isOrderEmailQueueMessage(message.body)) {
      const action = await settleEmailTasks(
        [
          deliverOrderConfirmation(env as CommerceEnv, message.body.orderId),
          sendOrderOwnerNotification(env as CommerceEnv, message.body.orderId),
        ],
        "order.email_queue_failed",
        message.body.orderId,
      );
      if (action === "retry") message.retry({ delaySeconds: 60 });
      else message.ack();
      continue;
    }
    if (isTransactionalEmailQueueMessage(message.body)) {
      const body = message.body;
      const tasks =
        body.type === "order.shipped"
          ? [sendOrderShippedNotification(env as CommerceEnv, body.entityId)]
          : [
              sendReturnAcknowledgementForId(env as CommerceEnv, body.entityId),
              sendReturnOwnerNotification(env as CommerceEnv, body.entityId),
            ];
      const action = await settleEmailTasks(
        tasks,
        "transactional.email_queue_failed",
        body.entityId,
      );
      if (action === "retry") message.retry({ delaySeconds: 60 });
      else message.ack();
      continue;
    }
    if (!isCommerceQueueMessage(message.body)) {
      message.ack();
      continue;
    }

    try {
      const result = await processMessage(env.DB, message.body.outboxId);
      if (result === "ack") message.ack();
      else message.retry({ delaySeconds: 30 });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unknown queue error";
      await markFailed(env.DB, message.body.outboxId, "QUEUE_PROCESSING_FAILED", detail).catch(
        () => undefined,
      );
      message.retry({ delaySeconds: 30 });
    }
  }
}

export type { CommerceQueueMessage };
