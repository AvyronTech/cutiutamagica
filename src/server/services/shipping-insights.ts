import { verifiedCarrierShipmentsSql } from "./invoice-eligibility";
import { safeErrorMetadata } from "@/server/security/logging";
import { toAdminOrderStatus } from "@/lib/order-status";
import type { AdminShippingInsights, AdminShippingShipment } from "@/lib/admin-contracts";
import { smartShipCarrierName, smartShipShipmentAudit } from "./commerce-admin-insights";
import { getSmartShipTracking, smartShipTrackingUrl } from "@/server/integrations/smartship";
import { samedayCredentials } from "@/server/integrations/sameday";
import { getSamedayTracking, syncSamedayStatuses } from "./sameday-sync";
import { SAMEDAY_EAWB_PROVIDER } from "@/lib/sameday-eawb";
import { digestHex, ProviderError, type CommerceEnv } from "@/server/integrations/provider-runtime";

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
  return refreshCarrierTracking(env, shipmentId, actorId, "smartship");
}

export async function refreshCarrierTracking(
  env: CommerceEnv,
  shipmentId: string,
  actorId: string | null,
  expectedProvider?: "smartship" | typeof SAMEDAY_EAWB_PROVIDER,
) {
  const shipment = await env.DB.prepare(
    `SELECT id,order_id,awb,status,updated_at,provider FROM shipments
     WHERE id=?1 AND provider IN ('smartship','sameday_eawb') AND awb IS NOT NULL
     AND (?2 IS NULL OR provider=?2)`,
  )
    .bind(shipmentId, expectedProvider ?? null)
    .first<{
      id: string;
      order_id: string;
      awb: string;
      status: string;
      updated_at: string;
      provider: "smartship" | typeof SAMEDAY_EAWB_PROVIDER;
    }>();
  if (!shipment) throw new Error("Expedierea nu există în magazin.");
  const direct = shipment.provider === SAMEDAY_EAWB_PROVIDER;
  const carrierName = direct ? "SAMEDAY Easybox" : "SmartShip";
  const sameday = direct ? await getSamedayTracking(env, shipment.awb) : null;
  if (sameday) {
    const order = await env.DB.prepare(
      `SELECT total_bani,payment_method_requested FROM orders WHERE id=?1`,
    )
      .bind(shipment.order_id)
      .first<{ total_bani: number; payment_method_requested: string }>();
    const expected = order?.payment_method_requested === "cash_on_delivery" ? order.total_bani : 0;
    if (!order || (sameday.expectedCodBani !== null && sameday.expectedCodBani !== expected)) {
      await env.DB.prepare(
        `INSERT OR IGNORE INTO admin_notifications(id,notification_type,severity,title,message,entity_type,entity_id,deduplication_key,action_url)
        VALUES(?1,'shipping','warning','SAMEDAY · ramburs diferit','Verifică suma comandată și rambursul din eAWB înainte de reconciliere.','order',?2,?1,'/admin/orders?orderId='||?2)`,
      )
        .bind(`sameday-cod-mismatch/${shipment.id}`, shipment.order_id)
        .run();
      throw new ProviderError(
        "Rambursul SAMEDAY diferă de suma comenzii. Verifică AWB-ul înainte de sincronizare.",
        "SAMEDAY_COD_MISMATCH",
        409,
      );
    }
  }
  const tracking = sameday ?? (await getSmartShipTracking(env, shipment.awb));
  const terminalOrStale =
    shipment.status === "returned" ||
    (shipment.status === "delivered" && !["delivered", "returned"].includes(tracking.status));
  if (
    direct &&
    ((terminalOrStale && shipment.status !== tracking.status) ||
      (tracking.status === "label_created" &&
        !["draft", "label_created"].includes(shipment.status)))
  ) {
    throw new ProviderError(
      "Statusul SAMEDAY este anterior celui înregistrat. Verifică expedierea în eAWB.",
      "SAMEDAY_STALE_STATUS",
      409,
    );
  }
  if (
    shipment.status === "returned" ||
    (shipment.status === "delivered" && !["delivered", "returned"].includes(tracking.status))
  ) {
    tracking.status = shipment.status;
    tracking.refused = false;
    tracking.failureReason = null;
  }
  const now = new Date().toISOString();
  const eventStatements = await Promise.all(
    (direct ? [] : tracking.events).map(async (event) => {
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
        direct ? "sameday_eawb_event" : "smartship_event",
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
  const failure =
    order && !["delivered", "returned"].includes(order.fulfillment_status)
      ? (tracking.failureReason ??
        (tracking.status === "returned" ? "returned_before_delivery" : null))
      : null;
  const refusal = !!(order && failure && order.others === 0);
  if (order) {
    if (refusal) {
      // An administrator must approve closure. A physical return and a refused
      // delivery remain distinct, including while the parcel is still in transit.
      nextOrder = order.order_status === "cancelled" ? "cancelled" : "processing";
      nextFulfillment = tracking.status === "returned" ? "returned" : "shipped";
    } else if (tracking.status === "returned" && order.unreturned === 0) {
      nextOrder =
        order.order_status === "cancelled"
          ? "cancelled"
          : order.fulfillment_status === "delivered"
            ? "completed"
            : "processing";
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
  if (failure && order) {
    reconciliation.push(
      env.DB.prepare(
        `INSERT OR IGNORE INTO delivery_failures(order_id,shipment_id,reason,outbound_cost_bani,cost_reference)
      SELECT ?3,?1,?5,(SELECT CASE WHEN json_type(metadata_json,'$.providerCostBani')='integer' THEN json_extract(metadata_json,'$.providerCostBani') END
        FROM audit_log WHERE entity_id=?1 AND entity_type='shipment' AND action='shipping.awb.issue' ORDER BY created_at DESC LIMIT 1),'AWB '||(SELECT awb FROM shipments WHERE id=?1) WHERE ${gate}`,
      ).bind(shipment.id, now, shipment.order_id, order.version, failure),
    );
    reconciliation.push(
      guarded(`INSERT OR IGNORE INTO admin_notifications(id,notification_type,severity,title,message,entity_type,entity_id,deduplication_key,action_url)
      SELECT 'delivery-failure/'||?3,'shipping','warning','Colet refuzat sau neridicat','Verifică returul și aprobă închiderea comenzii.','order',?3,'delivery-failure/'||?3,'/admin/orders?orderId='||?3 WHERE ${gate}`),
    );
  }
  if (failure) {
    reconciliation.push(
      guarded(
        `INSERT OR IGNORE INTO order_tags(order_id,tag) SELECT ?3,'delivery_refused' WHERE ${gate}`,
      ),
    );
    reconciliation.push(
      guarded(`UPDATE outbox_events SET status='completed',completed_at=?2,
      locked_at=NULL,last_error_code='ORDER_EMAIL_SUPPRESSED' WHERE aggregate_id=?3
      AND status IN ('pending','queued','failed') AND destination LIKE 'customer.%' AND ${gate}`),
    );
  }
  if (
    order &&
    tracking.status === "delivered" &&
    order.undelivered === 0 &&
    order.order_status !== "cancelled"
  ) {
    reconciliation.push(
      guarded(
        `UPDATE delivery_failures SET status='resolved',updated_at=?2 WHERE order_id=?3 AND status='pending' AND ${gate}`,
      ),
    );
    reconciliation.push(
      guarded(
        `DELETE FROM order_tags WHERE order_id=?3 AND tag='delivery_refused' AND EXISTS(SELECT 1 FROM delivery_failures WHERE order_id=?3 AND status='resolved' AND updated_at=?2) AND ${gate}`,
      ),
    );
  }
  if (
    order &&
    tracking.status === "delivered" &&
    order.undelivered === 0 &&
    order.order_status !== "cancelled"
  ) {
    reconciliation.push(
      guarded(
        `UPDATE admin_notifications SET read_at=COALESCE(read_at,?2),dismissed_at=?2 WHERE id='delivery-failure/'||?3 AND EXISTS(SELECT 1 FROM delivery_failures WHERE order_id=?3 AND status='resolved' AND updated_at=?2) AND ${gate}`,
      ),
    );
  }
  if (order && (refusal || ["in_transit", "delivered", "returned"].includes(tracking.status))) {
    reconciliation.push(
      guarded(`UPDATE inventory_reservations SET status='consumed',updated_at=?2
      WHERE order_id=?3 AND id LIKE 'web_stock_%' AND status='active' AND ${gate}`),
    );
  }
  if (sameday && (tracking.status === "in_transit" || tracking.status === "delivered")) {
    const milestone =
      tracking.status === "delivered" ? "sameday_delivery_verified" : "sameday_pickup_verified";
    const occurred = tracking.status === "delivered" ? sameday.deliveredAt : sameday.pickupAt;
    if (occurred) {
      reconciliation.push(
        env.DB.prepare(
          `INSERT OR IGNORE INTO shipment_events(id,shipment_id,provider_event_id,status,description,occurred_at)
        SELECT ?3,?1,?4,?4,?5,?6 WHERE EXISTS(SELECT 1 FROM shipments WHERE id=?1 AND updated_at=?2)`,
        ).bind(
          shipment.id,
          now,
          crypto.randomUUID(),
          milestone,
          tracking.status === "delivered"
            ? "Livrare confirmată prin API SAMEDAY"
            : "Preluare confirmată prin API SAMEDAY",
          occurred,
        ),
      );
    }
  }
  if (
    direct &&
    order &&
    !failure &&
    order.order_status !== "cancelled" &&
    (tracking.status === "in_transit" ||
      (tracking.status === "delivered" && order.undelivered === 0))
  ) {
    const milestone = tracking.status === "delivered" ? "delivered" : "shipped";
    reconciliation.push(
      env.DB.prepare(
        `INSERT INTO outbox_events(id,aggregate_type,aggregate_id,event_type,destination,payload_json,available_at)
      SELECT 'customer-email:'||?5||':'||o.id,'order',o.id,?5,CASE ?5 WHEN 'delivered' THEN 'customer.review' ELSE 'customer.shipped' END,'{}',
        CASE ?5 WHEN 'delivered' THEN strftime('%Y-%m-%dT%H:%M:%fZ',(SELECT MAX(delivered_at) FROM shipments WHERE order_id=o.id AND status='delivered'),'+48 hours') ELSE ?2 END
      FROM orders o WHERE o.id=?3 AND trim(COALESCE(o.customer_email,''))!='' AND ${gate}
        AND NOT EXISTS(SELECT 1 FROM order_tags WHERE order_id=o.id AND (tag IN ('delivery_refused','customer_email_suppressed') OR (?5='delivered' AND tag='review_email_declined')))
      ON CONFLICT(aggregate_type,aggregate_id,event_type,destination) DO UPDATE SET available_at=excluded.available_at,status='pending',last_error_code=NULL,completed_at=NULL
      WHERE outbox_events.last_error_code='EMAIL_CARRIER_NOT_CONFIRMED'`,
      ).bind(shipment.id, now, shipment.order_id, order.version, milestone),
    );
  }
  if (direct && order && tracking.status === "delivered" && order.undelivered === 0) {
    reconciliation.push(
      guarded(`INSERT OR IGNORE INTO admin_notifications(id,notification_type,severity,title,message,entity_type,entity_id,deduplication_key,action_url)
      SELECT 'sameday-cod-check/'||?3,'payment','info','SAMEDAY · verifică încasarea la easybox','Livrarea este confirmată. Confirmă încasarea din portalul SAMEDAY sau din borderoul de ramburs; suma declarată pe AWB nu dovedește plata.','order',?3,'sameday-cod-check/'||?3,'/admin/orders?orderId='||?3
      WHERE ${gate} AND EXISTS(SELECT 1 FROM orders WHERE id=?3 AND payment_method_requested='cash_on_delivery' AND payment_status='unpaid')`),
    );
  }
  if (changedOrder) {
    const from = `${order.order_status}/${order.fulfillment_status}`;
    const to = `${nextOrder}/${nextFulfillment}`;
    reconciliation.push(
      env.DB.prepare(
        `INSERT INTO order_events
      (id,order_id,event_type,from_status,to_status,actor_type,actor_id,message,metadata_json)
      SELECT ?5,?3,'shipping.status.reconciled',?6,?7,'system',?10,?8,?9 WHERE ${gate}`,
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
          : `Status comandă sincronizat cu expedierea ${carrierName}.`,
        JSON.stringify({ shipmentId: shipment.id, refused: refusal }),
        shipment.provider,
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
  // A finalized eMAG order remains shipped until the associated carrier confirms delivery.
  // Marketplace payment and settlement are independent of this reconciliation.
  if (direct && tracking.status === "delivered" && sameday?.deliveredAt) {
    const emagGate = `id=?3 AND channel_id='channel_emag' AND order_status='completed' AND fulfillment_status='shipped'
      AND EXISTS(SELECT 1 FROM emag_order_sources e WHERE e.order_id=orders.id AND e.status=4)
      AND EXISTS(SELECT 1 FROM shipments WHERE id=?1 AND updated_at=?2)
      AND ${verifiedCarrierShipmentsSql("orders")}`;
    reconciliation.push(
      env.DB.prepare(
        `INSERT INTO order_events(id,order_id,event_type,from_status,to_status,actor_type,actor_id,message,metadata_json)
        SELECT ?4,id,'shipping.status.reconciled','completed/shipped','completed/delivered','system','sameday_eawb','Livrare eMAG confirmată prin SAMEDAY.',json_object('shipmentId',?1) FROM orders WHERE ${emagGate}`,
      ).bind(shipment.id, now, shipment.order_id, crypto.randomUUID()),
      env.DB.prepare(
        `UPDATE orders SET fulfillment_status='delivered',completed_at=COALESCE(completed_at,?4),version=version+1,updated_at=?2 WHERE ${emagGate}`,
      ).bind(shipment.id, now, shipment.order_id, sameday.deliveredAt),
    );
  }
  const [refreshResult] = await env.DB.batch([
    env.DB.prepare(
      `UPDATE shipments SET status=?2,tracking_url=COALESCE(?3,tracking_url),
       shipped_at=CASE WHEN ?2='in_transit'
         THEN COALESCE(shipped_at,?7,?4) WHEN ?2='delivered' AND ?7 IS NOT NULL THEN COALESCE(shipped_at,?7) ELSE shipped_at END,
       delivered_at=CASE WHEN ?2='delivered' THEN COALESCE(delivered_at,?8,?4)
         ELSE delivered_at END,updated_at=?4,tracking_checked_at=?4 WHERE id=?1 AND status=?5 AND updated_at=?6 RETURNING id`,
    ).bind(
      shipment.id,
      tracking.status,
      tracking.trackingUrl,
      now,
      shipment.status,
      shipment.updated_at,
      sameday?.pickupAt ?? null,
      sameday?.deliveredAt ?? null,
    ),
    ...eventStatements,
    ...reconciliation,
    env.DB.prepare(
      `INSERT INTO audit_log(id,actor_admin_user_id,action,entity_type,entity_id,before_json,
       after_json,metadata_json) VALUES(?1,?2,?7,
       'shipment',?3,?4,?5,?6)`,
    ).bind(
      crypto.randomUUID(),
      actorId,
      shipment.id,
      JSON.stringify({ status: shipment.status }),
      JSON.stringify({ status: tracking.status, checkedAt: now }),
      JSON.stringify({ awb: shipment.awb, eventsReceived: tracking.events.length }),
      direct ? "shipping.sameday_tracking.refresh" : "shipping.smartship_tracking.refresh",
    ),
  ]);
  if (!refreshResult.results.length)
    throw new Error("Expedierea a fost actualizată între timp. Reîncarcă trackingul.");
  const finalOrder = await env.DB.prepare(
    "SELECT order_status,fulfillment_status,version,channel_id,EXISTS(SELECT 1 FROM order_tags WHERE order_id=orders.id AND tag='delivery_refused') AS delivery_refused FROM orders WHERE id=?1",
  )
    .bind(shipment.order_id)
    .first<{
      order_status: string;
      fulfillment_status: string;
      version: number;
      delivery_refused: number;
      channel_id: string;
    }>();
  if (
    finalOrder?.fulfillment_status === "delivered" &&
    finalOrder.order_status !== "cancelled" &&
    !finalOrder.delivery_refused
  ) {
    const { enqueueAutomaticInvoices } = await import("./order-invoice-workflow");
    await enqueueAutomaticInvoices(env, shipment.order_id).catch(() =>
      console.warn("invoice.delivery_enqueue_failed"),
    );
    if (finalOrder.channel_id === "channel_website") {
      const { issuePostDeliveryReferral } = await import("./referrals");
      const { awardMagicStarsForDeliveredOrder } = await import("./magic-rewards");
      const result = await issuePostDeliveryReferral(env.DB, shipment.order_id, { invite: false });
      await awardMagicStarsForDeliveredOrder(env.DB, shipment.order_id);
      if (result.advocateReward) {
        const { sendReferralReward } = await import("../integrations/resend");
        await sendReferralReward(env, {
          orderId: shipment.order_id,
          ...result.advocateReward,
        }).catch(() => console.warn("referral.reward_notification_failed"));
      }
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
  await syncSamedayStatuses(env).catch((error) =>
    console.error("sameday.status_sync", safeErrorMetadata(error)),
  );
  const shipments = await env.DB.prepare(
    `SELECT s.id FROM shipments s JOIN orders o ON o.id=s.order_id
    WHERE (s.provider='smartship' OR (?1=1 AND s.provider='sameday_eawb')) AND s.awb IS NOT NULL AND (o.channel_id='channel_website' OR (o.channel_id='channel_emag' AND s.provider='sameday_eawb' AND EXISTS(SELECT 1 FROM emag_order_sources e WHERE e.order_id=o.id AND e.status=4)))
    AND o.fulfillment_status NOT IN ('returned','delivered')
    AND (o.order_status!='cancelled' OR EXISTS(SELECT 1 FROM order_tags WHERE order_id=o.id AND tag='delivery_refused'))
    AND s.status IN ('label_created','picked_up','in_transit','exception')
    AND (s.tracking_checked_at IS NULL OR julianday(s.tracking_checked_at)<julianday('now','-50 minutes'))
    ORDER BY s.tracking_checked_at,s.created_at,s.id LIMIT 50`,
  )
    .bind(samedayCredentials(env) ? 1 : 0)
    .all<{ id: string }>();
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
    WHERE id=?1 AND (provider='smartship' OR (?2=1 AND provider='sameday_eawb')) AND awb IS NOT NULL AND status IN ('label_created','picked_up','in_transit','exception')
    AND (tracking_checked_at IS NULL OR julianday(tracking_checked_at)<julianday('now','-50 minutes'))
    AND EXISTS(SELECT 1 FROM orders WHERE id=shipments.order_id AND (channel_id='channel_website' OR (channel_id='channel_emag' AND shipments.provider='sameday_eawb' AND EXISTS(SELECT 1 FROM emag_order_sources e WHERE e.order_id=orders.id AND e.status=4)))
      AND fulfillment_status NOT IN ('returned','delivered')
      AND (order_status!='cancelled' OR EXISTS(SELECT 1 FROM order_tags WHERE order_id=orders.id AND tag='delivery_refused'))) RETURNING order_id,(SELECT channel_id FROM orders WHERE id=shipments.order_id) AS channel_id`,
  )
    .bind(shipmentId, samedayCredentials(env) ? 1 : 0)
    .first<{ order_id: string; channel_id: string }>();
  if (!shipment) return;
  await refreshCarrierTracking(env, shipmentId, null);
  if (shipment.channel_id === "channel_website") {
    const { enqueueOrderEmails } = await import("../queue/order-email");
    await enqueueOrderEmails(env, shipment.order_id);
  }
}
