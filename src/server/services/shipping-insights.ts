import { toAdminOrderStatus } from "@/lib/order-status";
import type { AdminShippingInsights, AdminShippingShipment } from "@/lib/admin-contracts";
import { smartShipCarrierName, smartShipShipmentAudit } from "./commerce-admin-insights";
import { getSmartShipTracking, smartShipTrackingUrl } from "@/server/integrations/smartship";
import { digestHex, type CommerceEnv } from "@/server/integrations/provider-runtime";

type DbRow = Record<string, string | number | null>;

const SUMMARY_SQL = `SELECT COUNT(*) AS total,
  COALESCE(SUM(status='label_created'),0) AS labels,
  COALESCE(SUM(status IN ('picked_up','in_transit')),0) AS in_transit,
  COALESCE(SUM(status='delivered'),0) AS delivered,
  COALESCE(SUM(status IN ('exception','returned')),0) AS exceptions,
  COALESCE(SUM(status='cancelled'),0) AS cancelled,
  COALESCE(SUM(status IN ('label_created','picked_up','in_transit')
    AND julianday('now')-julianday(updated_at)>2),0) AS stale,
  ROUND(AVG(CASE WHEN delivered_at IS NOT NULL AND shipped_at IS NOT NULL
    THEN (julianday(delivered_at)-julianday(shipped_at))*24 END),1) AS delivery_hours
  FROM shipments WHERE provider='smartship' AND awb IS NOT NULL`;

const QUOTES_SQL = `SELECT COUNT(*) AS quotes_30d,
  COALESCE(SUM(selected_at IS NOT NULL),0) AS selected_30d,
  ROUND(AVG(amount_bani)/100.0,2) AS average_quote_ron
  FROM shipping_quotes WHERE provider='smartship'
    AND julianday(created_at)>=julianday('now')-30`;

function mapSummary(
  summary: Record<string, unknown>,
  quotes: Record<string, unknown>,
): AdminShippingInsights["summary"] {
  const count = (key: string) => Number(summary[key] ?? 0);
  return {
    total: count("total"),
    labels: count("labels"),
    inTransit: count("in_transit"),
    delivered: count("delivered"),
    exceptions: count("exceptions"),
    cancelled: count("cancelled"),
    stale: count("stale"),
    averageDeliveryHours: summary.delivery_hours == null ? null : count("delivery_hours"),
    quotes30d: Number(quotes.quotes_30d ?? 0),
    selectedQuotes30d: Number(quotes.selected_30d ?? 0),
    averageQuoteRon: quotes.average_quote_ron == null ? null : Number(quotes.average_quote_ron),
  };
}

export async function getAdminShippingSummary(db: D1Database) {
  const [summary, quotes] = await db.batch<DbRow>([
    db.prepare(SUMMARY_SQL),
    db.prepare(QUOTES_SQL),
  ]);
  return mapSummary(summary.results[0] ?? {}, quotes.results[0] ?? {});
}

export async function getAdminShippingInsightsData(db: D1Database): Promise<AdminShippingInsights> {
  const [summaryResult, quoteResult, shipmentResult, eventResult, courierResult] =
    await db.batch<DbRow>([
      db.prepare(SUMMARY_SQL),
      db.prepare(QUOTES_SQL),
      db.prepare(`WITH ${smartShipShipmentAudit}
        SELECT s.id,s.order_id,o.order_number,s.awb,s.status,s.tracking_url,
        ${smartShipCarrierName} AS courier_name,s.created_at,s.updated_at,s.delivered_at
      FROM shipments s JOIN orders o ON o.id=s.order_id
      LEFT JOIN shipping_quotes q ON q.id=o.shipping_quote_id
      LEFT JOIN shipment_audit a ON a.entity_id=s.id AND a.position=1
      WHERE s.provider='smartship' AND s.awb IS NOT NULL
      ORDER BY CASE WHEN s.status IN ('label_created','picked_up','in_transit','exception') THEN 0 ELSE 1 END,
        s.updated_at DESC LIMIT 20`),
      db.prepare(`SELECT e.shipment_id,e.status,e.description,e.location,e.occurred_at
      FROM shipment_events e JOIN shipments s ON s.id=e.shipment_id
      WHERE s.provider='smartship' AND s.id IN (
        SELECT id FROM shipments WHERE provider='smartship' AND awb IS NOT NULL
        ORDER BY CASE WHEN status IN ('label_created','picked_up','in_transit','exception')
          THEN 0 ELSE 1 END, updated_at DESC LIMIT 20
      )
      ORDER BY e.occurred_at DESC LIMIT 100`),
      db.prepare(`WITH ${smartShipShipmentAudit} SELECT ${smartShipCarrierName} AS name, COUNT(*) AS count
      FROM shipments s JOIN orders o ON o.id=s.order_id
      LEFT JOIN shipping_quotes q ON q.id=o.shipping_quote_id
      LEFT JOIN shipment_audit a ON a.entity_id=s.id AND a.position=1
      WHERE s.provider='smartship' AND s.awb IS NOT NULL
      GROUP BY name
      ORDER BY count DESC, name ASC LIMIT 10`),
    ]);
  const summary = summaryResult.results[0] ?? {};
  const eventsByShipment = new Map<string, AdminShippingShipment["events"]>();
  for (const event of eventResult.results) {
    const id = String(event.shipment_id ?? "");
    const entries = eventsByShipment.get(id) ?? [];
    if (entries.length >= 5) continue;
    entries.push({
      status: String(event.status ?? ""),
      description: String(event.description ?? ""),
      location: String(event.location ?? ""),
      occurredAt: String(event.occurred_at ?? ""),
    });
    eventsByShipment.set(id, entries);
  }
  return {
    summary: mapSummary(summary, quoteResult.results[0] ?? {}),
    couriers: courierResult.results.map((row) => ({
      name: String(row.name ?? "Curier necunoscut"),
      count: Number(row.count ?? 0),
    })),
    shipments: shipmentResult.results.map((row) => ({
      id: String(row.id ?? ""),
      orderId: String(row.order_id ?? ""),
      orderNumber: String(row.order_number ?? ""),
      awb: String(row.awb ?? ""),
      status: String(row.status ?? ""),
      trackingUrl: smartShipTrackingUrl(row.tracking_url),
      courier: String(row.courier_name || "SmartShip"),
      createdAt: String(row.created_at ?? ""),
      updatedAt: String(row.updated_at ?? ""),
      deliveredAt: row.delivered_at == null ? null : String(row.delivered_at),
      events: eventsByShipment.get(String(row.id ?? "")) ?? [],
    })),
  };
}

export async function refreshSmartShipTracking(
  env: CommerceEnv,
  shipmentId: string,
  actorId: string | null,
) {
  const shipment = await env.DB.prepare(
    `SELECT id,order_id,awb,status,updated_at FROM shipments
     WHERE id=?1 AND provider='smartship' AND awb IS NOT NULL`,
  )
    .bind(shipmentId)
    .first<{ id: string; order_id: string; awb: string; status: string; updated_at: string }>();
  if (!shipment) throw new Error("Expedierea SmartShip nu există în magazin.");
  const tracking = await getSmartShipTracking(env, shipment.awb);
  if (
    shipment.status === "returned" ||
    (shipment.status === "delivered" && !["delivered", "returned"].includes(tracking.status))
  ) {
    tracking.status = shipment.status;
    tracking.refused = false;
  }
  const now = new Date().toISOString();
  const eventStatements = await Promise.all(
    tracking.events.map(async (event) => {
      const providerEventId = await digestHex(
        "SHA-256",
        `${shipment.id}|${event.date}|${event.eventId}|${event.description}|${event.locality}`,
      );
      return env.DB.prepare(
        `INSERT OR IGNORE INTO shipment_events
       (id,shipment_id,provider_event_id,status,description,location,occurred_at)
       VALUES(?1,?2,?3,?4,?5,?6,?7)`,
      ).bind(
        crypto.randomUUID(),
        shipment.id,
        providerEventId,
        "smartship_event",
        event.description,
        event.locality,
        event.date,
      );
    }),
  );
  const order = await env.DB.prepare(
    `SELECT id,order_status,fulfillment_status,version,
    (SELECT COUNT(*) FROM shipments WHERE order_id=o.id AND id!=?2 AND status!='cancelled') AS others,
    (SELECT COUNT(*) FROM shipments WHERE order_id=o.id AND id!=?2 AND status NOT IN ('delivered','cancelled')) AS undelivered,
    (SELECT COUNT(*) FROM shipments WHERE order_id=o.id AND id!=?2 AND status NOT IN ('returned','cancelled')) AS unreturned
    FROM orders o WHERE id=?1 AND channel_id='channel_website'`,
  )
    .bind(shipment.order_id, shipment.id)
    .first<{
      id: string;
      order_status: string;
      fulfillment_status: string;
      version: number;
      others: number;
      undelivered: number;
      unreturned: number;
    }>();
  let nextOrder = order?.order_status;
  let nextFulfillment = order?.fulfillment_status;
  const refusal = !!(
    order &&
    tracking.refused &&
    order.others === 0 &&
    !["delivered", "returned"].includes(order.fulfillment_status)
  );
  if (order) {
    if (refusal) {
      nextOrder = "cancelled";
      nextFulfillment = "shipped"; // Refusal is not a physically received return.
    } else if (tracking.status === "returned" && order.unreturned === 0) {
      nextOrder = order.order_status === "cancelled" ? "cancelled" : "completed";
      nextFulfillment = "returned";
    } else if (
      order.order_status !== "cancelled" &&
      tracking.status === "delivered" &&
      order.undelivered === 0
    ) {
      nextOrder = "completed";
      nextFulfillment = "delivered";
    } else if (
      order.order_status !== "cancelled" &&
      tracking.status === "in_transit" &&
      !["returned", "delivered"].includes(order.fulfillment_status)
    ) {
      nextOrder = "processing";
      nextFulfillment = "shipped";
    }
  }
  const changedOrder =
    order && (nextOrder !== order.order_status || nextFulfillment !== order.fulfillment_status);
  // Every dependent write is gated by this exact successful shipment refresh and
  // the order's optimistic version. Provider checks never send customer emails.
  const gate = `EXISTS(SELECT 1 FROM shipments WHERE id=?1 AND updated_at=?2)
    AND EXISTS(SELECT 1 FROM orders WHERE id=?3 AND version=?4)`;
  const guarded = (query: string) =>
    env.DB.prepare(query).bind(shipment.id, now, shipment.order_id, order?.version ?? -1);
  const reconciliation: D1PreparedStatement[] = [];
  if (refusal) {
    for (const tag of ["delivery_refused", "customer_email_suppressed", "review_email_declined"])
      reconciliation.push(
        guarded(`INSERT OR IGNORE INTO order_tags(order_id,tag)
        SELECT ?3,'${tag}' WHERE ${gate}`),
      );
    reconciliation.push(
      guarded(`UPDATE outbox_events SET status='completed',completed_at=?2,
      locked_at=NULL,last_error_code='ORDER_EMAIL_SUPPRESSED' WHERE aggregate_id=?3
      AND status IN ('pending','queued','failed') AND destination LIKE 'customer.%' AND ${gate}`),
    );
  }
  if (order && (refusal || ["in_transit", "delivered", "returned"].includes(tracking.status))) {
    reconciliation.push(
      guarded(`UPDATE inventory_reservations SET status='consumed',updated_at=?2
      WHERE order_id=?3 AND id LIKE 'web_stock_%' AND status='active' AND ${gate}`),
    );
  }
  if (changedOrder) {
    const from = `${order.order_status}/${order.fulfillment_status}`;
    const to = `${nextOrder}/${nextFulfillment}`;
    reconciliation.push(
      env.DB.prepare(
        `INSERT INTO order_events
      (id,order_id,event_type,from_status,to_status,actor_type,actor_id,message,metadata_json)
      SELECT ?5,?3,'shipping.status.reconciled',?6,?7,'system','smartship',?8,?9 WHERE ${gate}`,
      ).bind(
        shipment.id,
        now,
        shipment.order_id,
        order.version,
        crypto.randomUUID(),
        from,
        to,
        refusal
          ? "Refuzată la primire; returul fizic rămâne neconfirmat. E-mailuri suspendate."
          : "Status comandă sincronizat cu expedierea SmartShip.",
        JSON.stringify({ shipmentId: shipment.id, refused: refusal }),
      ),
    );
    reconciliation.push(
      env.DB.prepare(
        `UPDATE orders SET order_status=?5,fulfillment_status=?6,
      version=version+1,updated_at=?2,
      completed_at=CASE WHEN ?5='completed' THEN COALESCE(completed_at,?2) ELSE completed_at END,
      cancelled_at=CASE WHEN ?5='cancelled' THEN COALESCE(cancelled_at,?2) ELSE cancelled_at END
      WHERE id=?3 AND version=?4 AND ${gate}`,
      ).bind(shipment.id, now, shipment.order_id, order.version, nextOrder!, nextFulfillment!),
    );
  }
  const [refreshResult] = await env.DB.batch([
    env.DB.prepare(
      `UPDATE shipments SET status=?2,tracking_url=COALESCE(?3,tracking_url),
       shipped_at=CASE WHEN ?2='in_transit'
         THEN COALESCE(shipped_at,?4) ELSE shipped_at END,
       delivered_at=CASE WHEN ?2='delivered' THEN COALESCE(delivered_at,?4)
         ELSE delivered_at END,updated_at=?4,tracking_checked_at=?4 WHERE id=?1 AND status=?5 AND updated_at=?6 RETURNING id`,
    ).bind(
      shipment.id,
      tracking.status,
      tracking.trackingUrl,
      now,
      shipment.status,
      shipment.updated_at,
    ),
    ...eventStatements,
    ...reconciliation,
    env.DB.prepare(
      `INSERT INTO audit_log(id,actor_admin_user_id,action,entity_type,entity_id,before_json,
       after_json,metadata_json) VALUES(?1,?2,'shipping.smartship_tracking.refresh',
       'shipment',?3,?4,?5,?6)`,
    ).bind(
      crypto.randomUUID(),
      actorId,
      shipment.id,
      JSON.stringify({ status: shipment.status }),
      JSON.stringify({ status: tracking.status, checkedAt: now }),
      JSON.stringify({ awb: shipment.awb, eventsReceived: tracking.events.length }),
    ),
  ]);
  if (!refreshResult.results.length)
    throw new Error("Expedierea a fost actualizată între timp. Reîncarcă trackingul.");
  const finalOrder = await env.DB.prepare(
    "SELECT order_status,fulfillment_status,version,EXISTS(SELECT 1 FROM order_tags WHERE order_id=orders.id AND tag='delivery_refused') AS delivery_refused FROM orders WHERE id=?1",
  )
    .bind(shipment.order_id)
    .first<{
      order_status: string;
      fulfillment_status: string;
      version: number;
      delivery_refused: number;
    }>();
  if (
    finalOrder?.fulfillment_status === "delivered" &&
    finalOrder.order_status !== "cancelled" &&
    !finalOrder.delivery_refused
  ) {
    const { issuePostDeliveryReferral } = await import("./referrals");
    const { awardMagicStarsForDeliveredOrder } = await import("./magic-rewards");
    const result = await issuePostDeliveryReferral(env.DB, shipment.order_id, { invite: false });
    await awardMagicStarsForDeliveredOrder(env.DB, shipment.order_id);
    if (result.advocateReward) {
      const { sendReferralReward } = await import("../integrations/resend");
      await sendReferralReward(env, { orderId: shipment.order_id, ...result.advocateReward }).catch(
        () => console.warn("referral.reward_notification_failed"),
      );
    }
  }
  return {
    refused: !!finalOrder?.delivery_refused,
    orderState: finalOrder
      ? {
          status: toAdminOrderStatus({
            orderStatus: finalOrder.order_status,
            fulfillmentStatus: finalOrder.fulfillment_status,
          }),
          fulfillmentStatus: finalOrder.fulfillment_status,
          version: finalOrder.version,
        }
      : null,
    shipmentId: shipment.id,
    status: tracking.status,
    checkedAt: now,
    eventsReceived: tracking.events.length,
  };
}

export async function enqueueTrackingChecks(env: CommerceEnv) {
  const shipments = await env.DB.prepare(
    `SELECT s.id FROM shipments s JOIN orders o ON o.id=s.order_id
    WHERE s.provider='smartship' AND s.awb IS NOT NULL AND o.channel_id='channel_website'
    AND o.fulfillment_status NOT IN ('returned','delivered')
    AND (o.order_status!='cancelled' OR EXISTS(SELECT 1 FROM order_tags WHERE order_id=o.id AND tag='delivery_refused'))
    AND s.status IN ('label_created','picked_up','in_transit','exception')
    AND (s.tracking_checked_at IS NULL OR julianday(s.tracking_checked_at)<julianday('now','-50 minutes'))
    ORDER BY s.tracking_checked_at,s.created_at,s.id LIMIT 50`,
  ).all<{ id: string }>();
  if (shipments.results.length)
    await env.COMMERCE_EVENTS.sendBatch(
      shipments.results.map(({ id }) => ({
        body: { version: 7, type: "shipping.tracking", shipmentId: id },
      })),
    );
}

export async function checkCustomerShipment(env: CommerceEnv, shipmentId: string) {
  const shipment = await env.DB.prepare(
    `UPDATE shipments SET tracking_checked_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
    WHERE id=?1 AND provider='smartship' AND awb IS NOT NULL AND status IN ('label_created','picked_up','in_transit','exception')
    AND (tracking_checked_at IS NULL OR julianday(tracking_checked_at)<julianday('now','-50 minutes'))
    AND EXISTS(SELECT 1 FROM orders WHERE id=shipments.order_id AND channel_id='channel_website'
      AND fulfillment_status NOT IN ('returned','delivered')
      AND (order_status!='cancelled' OR EXISTS(SELECT 1 FROM order_tags WHERE order_id=orders.id AND tag='delivery_refused'))) RETURNING order_id`,
  )
    .bind(shipmentId)
    .first<{ order_id: string }>();
  if (!shipment) return;
  await refreshSmartShipTracking(env, shipmentId, null);
  const { enqueueOrderEmails } = await import("../queue/order-email");
  await enqueueOrderEmails(env, shipment.order_id);
}
