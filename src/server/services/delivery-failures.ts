import { ProviderError } from "../integrations/provider-runtime";

export async function registerManualDeliveryFailure(
  db: D1Database,
  orderId: string,
  reason: "refused" | "uncollected",
  actorId: string,
) {
  const now = new Date().toISOString();
  const row = await db
    .prepare(
      `SELECT o.id,s.id AS shipment_id FROM orders o JOIN shipments s ON s.order_id=o.id
    WHERE o.id=?1 AND o.channel_id='channel_website' AND o.order_status NOT IN ('cancelled','draft') AND o.fulfillment_status='shipped'
    AND s.status NOT IN('draft','cancelled','delivered') AND s.awb IS NOT NULL ORDER BY s.created_at DESC LIMIT 1`,
    )
    .bind(orderId)
    .first<{ id: string; shipment_id: string }>();
  if (!row)
    throw new ProviderError(
      "Comanda trebuie să aibă un colet expediat și fără livrare confirmată.",
      "DELIVERY_FAILURE_INELIGIBLE",
      409,
    );
  const [created] = await db.batch([
    db
      .prepare(
        `INSERT OR IGNORE INTO delivery_failures(order_id,shipment_id,reason,detected_at,updated_at) SELECT ?1,?2,?3,?4,?4 WHERE EXISTS(SELECT 1 FROM orders WHERE id=?1 AND fulfillment_status='shipped' AND order_status NOT IN('cancelled','draft')) RETURNING order_id`,
      )
      .bind(orderId, row.shipment_id, reason, now),
    db
      .prepare(
        `INSERT OR IGNORE INTO order_tags(order_id,tag) SELECT ?1,'delivery_refused' WHERE EXISTS(SELECT 1 FROM delivery_failures WHERE order_id=?1 AND status='pending')`,
      )
      .bind(orderId),
    db
      .prepare(
        `UPDATE outbox_events SET status='completed',completed_at=?2,locked_at=NULL,last_error_code='ORDER_EMAIL_SUPPRESSED' WHERE aggregate_id=?1 AND status IN('pending','queued','failed') AND destination LIKE 'customer.%' AND EXISTS(SELECT 1 FROM delivery_failures WHERE order_id=?1 AND status='pending')`,
      )
      .bind(orderId, now),
    db
      .prepare(
        `INSERT OR IGNORE INTO admin_notifications(id,notification_type,severity,title,message,entity_type,entity_id,deduplication_key,action_url)
      SELECT 'delivery-failure/'||?1,'shipping','warning','Colet refuzat sau neridicat','Verifică returul și aprobă închiderea comenzii.','order',?1,'delivery-failure/'||?1,'/admin/orders?orderId='||?1 WHERE EXISTS(SELECT 1 FROM delivery_failures WHERE order_id=?1 AND status='pending')`,
      )
      .bind(orderId),
    db
      .prepare(
        `INSERT INTO audit_log(id,actor_admin_user_id,action,entity_type,entity_id,after_json) SELECT ?1,?2,'delivery.failure.report','order',?3,?4 WHERE EXISTS(SELECT 1 FROM delivery_failures WHERE order_id=?3 AND detected_at=?5)`,
      )
      .bind(crypto.randomUUID(), actorId, orderId, JSON.stringify({ reason }), now),
  ]);
  return { created: created.results.length === 1 };
}

/** Trendyol reports explicit delivery failures at package level. The provider remains
 * authoritative for the order; administrator approval closes only the internal incident. */
export async function registerTrendyolDeliveryFailure(db: D1Database, orderId: string) {
  await db.batch([
    db
      .prepare(
        `INSERT OR IGNORE INTO delivery_failures(order_id,reason) SELECT ?1,'returned_before_delivery' WHERE EXISTS(SELECT 1 FROM marketplace_packages WHERE order_id=?1 AND status='UnDelivered')`,
      )
      .bind(orderId),
    db
      .prepare(
        `INSERT OR IGNORE INTO admin_notifications(id,notification_type,severity,title,message,entity_type,entity_id,deduplication_key,action_url)
      SELECT 'delivery-failure/'||?1,'shipping','warning','Colet Trendyol nelivrat','Verifică returul și documentele marketplace.','order',?1,'delivery-failure/'||?1,'/admin/orders?orderId='||?1 WHERE EXISTS(SELECT 1 FROM delivery_failures WHERE order_id=?1 AND status='pending')`,
      )
      .bind(orderId),
  ]);
}

export async function reviewDeliveryFailure(
  db: D1Database,
  input: {
    orderId: string;
    approve: boolean;
    outboundCostBani: number | null;
    returnCostBani: number | null;
    costReference: string;
    received: boolean;
    restock: boolean;
  },
  actorId: string,
) {
  const { orderId, approve, received, restock, outboundCostBani, returnCostBani, costReference } =
    input;
  const row = await db
    .prepare(
      `SELECT f.status,f.received_at,f.stock_reconciled_at,o.order_status,o.fulfillment_status,o.version,o.currency,o.channel_id,
    (SELECT COUNT(*) FROM shipments WHERE order_id=o.id AND status NOT IN('cancelled','returned')) AS open_shipments,
    (SELECT COUNT(*) FROM shipments WHERE order_id=o.id AND status='delivered') AS delivered_shipments,
    EXISTS(SELECT 1 FROM invoices WHERE order_id=o.id AND invoice_type='invoice' AND status IN('issued','paid')) AS has_invoice,
    EXISTS(SELECT 1 FROM order_items WHERE order_id=o.id AND (studio_configuration_id IS NOT NULL OR json_extract(personalization_json,'$.source')='admin_manual')) AS personalized
    FROM delivery_failures f JOIN orders o ON o.id=f.order_id WHERE o.id=?1`,
    )
    .bind(orderId)
    .first<{
      status: string;
      received_at: string | null;
      stock_reconciled_at: string | null;
      order_status: string;
      fulfillment_status: string;
      version: number;
      currency: string;
      channel_id: string;
      open_shipments: number;
      delivered_shipments: number;
      has_invoice: number;
      personalized: number;
    }>();
  if (!row || row.status === "resolved")
    throw new ProviderError(
      "Incidentul nu este în așteptare sau aprobat.",
      "DELIVERY_FAILURE_NOT_FOUND",
      409,
    );
  const marketplace = row.channel_id === "channel_trendyol" || row.channel_id === "channel_emag";
  if (
    !marketplace &&
    (approve || received) &&
    (row.delivered_shipments > 0 ||
      row.open_shipments > 1 ||
      row.fulfillment_status === "delivered")
  )
    throw new ProviderError(
      "Comanda are mai multe colete sau o livrare confirmată. Verifică individual coletele înainte de închidere.",
      "DELIVERY_FAILURE_PARTIAL",
      409,
    );
  if ((outboundCostBani !== null || returnCostBani !== null) && !costReference.trim())
    throw new ProviderError(
      "Indică documentul sau referința costurilor confirmate.",
      "DELIVERY_COST_REFERENCE_REQUIRED",
      400,
    );
  if (
    restock &&
    (marketplace ||
      !(received || row.received_at) ||
      row.personalized ||
      !(approve || row.status === "approved"))
  )
    throw new ProviderError(
      "Confirmă primirea fizică și verifică produsele standard înainte de readăugarea în stoc.",
      "DELIVERY_RESTOCK_INELIGIBLE",
      409,
    );
  const now = new Date().toISOString();
  const newStatus = approve ? "approved" : row.status;
  const gated = `EXISTS(SELECT 1 FROM delivery_failures WHERE order_id=?1 AND updated_at=?2)`;
  const b: D1PreparedStatement[] = [
    db
      .prepare(
        `UPDATE delivery_failures SET status=?3,outbound_cost_bani=COALESCE(?4,outbound_cost_bani),return_cost_bani=COALESCE(?5,return_cost_bani),cost_reference=COALESCE(?6,cost_reference),approved_by=CASE WHEN ?3='approved' THEN COALESCE(approved_by,?7) ELSE approved_by END,approved_at=CASE WHEN ?3='approved' THEN COALESCE(approved_at,?2) ELSE approved_at END,received_at=CASE WHEN ?8=1 THEN COALESCE(received_at,?2) ELSE received_at END,updated_at=?2 WHERE order_id=?1 AND status=?9 AND EXISTS(SELECT 1 FROM orders WHERE id=?1 AND version=?10) AND NOT EXISTS(SELECT 1 FROM order_invoice_workflows WHERE order_id=?1 AND status='processing') RETURNING order_id`,
      )
      .bind(
        orderId,
        now,
        newStatus,
        outboundCostBani,
        returnCostBani,
        costReference || null,
        actorId,
        Number(received),
        row.status,
        row.version,
      ),
  ];
  if (!marketplace && (approve || received))
    b.push(
      db
        .prepare(
          `UPDATE orders SET order_status=CASE WHEN ?3=1 THEN 'cancelled' ELSE order_status END,cancelled_at=CASE WHEN ?3=1 THEN COALESCE(cancelled_at,?2) ELSE cancelled_at END,fulfillment_status=CASE WHEN ?4=1 THEN 'returned' ELSE fulfillment_status END,updated_at=?2,version=version+1 WHERE id=?1 AND version=?5 AND ${gated}`,
        )
        .bind(orderId, now, Number(approve), Number(received), row.version),
    );
  if (!marketplace && received)
    b.push(
      db
        .prepare(
          `UPDATE shipments SET status='returned',updated_at=?2 WHERE id=(SELECT shipment_id FROM delivery_failures WHERE order_id=?1) AND status NOT IN('delivered','cancelled') AND ${gated}`,
        )
        .bind(orderId, now),
    );
  // Costs are the actual carrier charge, not the retail checkout tariff. One stable
  // financial entry per leg keeps repeated saves and corrections from inflating sums.
  for (const [leg, cost] of [
    ["outbound", outboundCostBani],
    ["return", returnCostBani],
  ] as const) {
    if (cost === null) continue;
    const recorded = await db
      .prepare(
        `SELECT SUM(CASE direction WHEN 'credit' THEN -amount_bani ELSE amount_bani END) AS amount
      FROM financial_entries WHERE order_id=?1 AND entry_type='shipping' AND currency=?2 AND json_extract(metadata_json,'$.source')='shipping_cost' AND json_extract(metadata_json,'$.leg')=?3`,
      )
      .bind(orderId, row.currency, leg)
      .first<{ amount: number | null }>();
    if (recorded?.amount != null) {
      if (recorded.amount !== cost)
        throw new ProviderError(
          "Costul acestei etape este în registrul Livrare. Corectează înregistrarea existentă înainte de închiderea incidentului.",
          "DELIVERY_COST_CONFLICT",
          409,
        );
      continue;
    }
    b.push(
      db
        .prepare(
          `INSERT INTO financial_entries(id,order_id,entry_type,direction,amount_bani,currency,occurred_at,external_id,metadata_json)
      SELECT 'delivery-failure/'||?1||'/'||?3,?1,'shipping','debit',?4,?5,?2,?6,json_object('source','delivery_failure','leg',?3) WHERE ${gated} AND NOT EXISTS(SELECT 1 FROM financial_entries WHERE order_id=?1 AND entry_type='shipping' AND json_extract(metadata_json,'$.source')='shipping_cost' AND json_extract(metadata_json,'$.leg')=?3)
      ON CONFLICT(id) DO UPDATE SET amount_bani=excluded.amount_bani,external_id=excluded.external_id,metadata_json=excluded.metadata_json`,
        )
        .bind(orderId, now, leg, cost, row.currency, costReference),
    );
  }
  if (restock && !row.stock_reconciled_at) {
    b.push(
      db
        .prepare(
          `UPDATE inventory_reservations SET status='released',updated_at=?2 WHERE order_id=?1 AND id LIKE 'web_stock_%' AND status='active' AND ${gated}`,
        )
        .bind(orderId, now),
    );
    b.push(
      db
        .prepare(
          `UPDATE inventory_levels SET on_hand_quantity=on_hand_quantity+(SELECT COALESCE(SUM(r.quantity),0) FROM inventory_reservations r WHERE r.order_id=?1 AND r.id LIKE 'web_stock_%' AND r.status='consumed' AND NOT EXISTS(SELECT 1 FROM inventory_movements m WHERE m.id='delivery-return/'||r.id) AND r.variant_id=inventory_levels.variant_id AND r.location_id=inventory_levels.location_id),version=version+1,updated_at=?2
      WHERE ${gated} AND EXISTS(SELECT 1 FROM inventory_reservations r WHERE r.order_id=?1 AND r.id LIKE 'web_stock_%' AND r.status='consumed' AND NOT EXISTS(SELECT 1 FROM inventory_movements m WHERE m.id='delivery-return/'||r.id) AND r.variant_id=inventory_levels.variant_id AND r.location_id=inventory_levels.location_id)`,
        )
        .bind(orderId, now),
    );
    b.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO inventory_movements(id,variant_id,location_id,movement_type,quantity_delta,reference_type,reference_id,reason,actor_admin_user_id)
      SELECT 'delivery-return/'||id,variant_id,location_id,'return',quantity,'order',?1,'Colet refuzat, primit și verificat',?3 FROM inventory_reservations WHERE order_id=?1 AND id LIKE 'web_stock_%' AND status='consumed' AND ${gated}`,
        )
        .bind(orderId, now, actorId),
    );
    b.push(
      db
        .prepare(
          `UPDATE delivery_failures SET stock_reconciled_at=?2 WHERE order_id=?1 AND ${gated}`,
        )
        .bind(orderId, now),
    );
  }
  if (approve)
    b.push(
      db
        .prepare(
          `UPDATE admin_notifications SET read_at=COALESCE(read_at,?2),dismissed_at=?2 WHERE id='delivery-failure/'||?1 AND ${gated}`,
        )
        .bind(orderId, now),
    );
  if (approve && row.has_invoice)
    b.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO admin_notifications(id,notification_type,severity,title,message,entity_type,entity_id,deduplication_key,action_url)
    SELECT 'delivery-fiscal/'||?1,'integration','warning','Retur: document fiscal existent','Verifică stornarea și eventualele încasări în Oblio; comanda are o factură emisă.','order',?1,'delivery-fiscal/'||?1,'/admin/orders?orderId='||?1 WHERE ${gated}`,
        )
        .bind(orderId, now),
    );
  b.push(
    db
      .prepare(
        `INSERT INTO audit_log(id,actor_admin_user_id,action,entity_type,entity_id,after_json) SELECT ?3,?4,'delivery.failure.review','order',?1,?5 WHERE ${gated}`,
      )
      .bind(
        orderId,
        now,
        crypto.randomUUID(),
        actorId,
        JSON.stringify({
          approve,
          received,
          restock,
          outboundCostBani,
          returnCostBani,
          costReference,
        }),
      ),
  );
  const [result] = await db.batch(b);
  if (!result.results.length)
    throw new ProviderError(
      "Comanda a fost actualizată între timp. Reîncarcă fișa.",
      "ORDER_VERSION_CONFLICT",
      409,
    );
  return { ok: true };
}

export async function readDeliveryFailures(
  db: D1Database,
  days: 7 | 30 | 90 = 30,
  orderId?: string,
) {
  const [summary, rows] = await db.batch([
    db
      .prepare(
        `SELECT COUNT(*) AS count,SUM(f.status='pending') AS pending,SUM(f.reason='refused') AS refused,SUM(f.reason='uncollected') AS uncollected,
      SUM(CASE WHEN f.outbound_cost_bani IS NULL OR f.return_cost_bani IS NULL THEN 1 ELSE 0 END) AS missingCosts,
      COALESCE(SUM(f.outbound_cost_bani),0) AS outboundBani,COALESCE(SUM(f.return_cost_bani),0) AS returnBani
      FROM delivery_failures f WHERE f.status!='resolved' AND datetime(f.detected_at)>=datetime('now',?1)`,
      )
      .bind(`-${days} days`),
    db
      .prepare(
        `SELECT f.*,o.order_number,o.currency,o.fulfillment_status,o.order_status,o.channel_id,s.awb,EXISTS(SELECT 1 FROM invoices WHERE order_id=o.id AND status IN('issued','paid') AND invoice_type='invoice') AS has_invoice
      FROM delivery_failures f JOIN orders o ON o.id=f.order_id LEFT JOIN shipments s ON s.id=f.shipment_id
      WHERE f.status!='resolved' AND ((?2 IS NOT NULL AND f.order_id=?2) OR (?2 IS NULL AND (f.status='pending' OR datetime(f.detected_at)>=datetime('now',?1)))) ORDER BY f.status='pending' DESC,f.detected_at DESC LIMIT 50`,
      )
      .bind(`-${days} days`, orderId ?? null),
  ]);
  return {
    summary: summary.results[0] as {
      count: number;
      pending: number;
      refused: number;
      uncollected: number;
      missingCosts: number;
      outboundBani: number;
      returnBani: number;
    },
    rows: rows.results as Array<{
      order_id: string;
      order_number: string;
      channel_id: string;
      currency: string;
      reason: string;
      status: string;
      awb: string | null;
      received_at: string | null;
      stock_reconciled_at: string | null;
      outbound_cost_bani: number | null;
      return_cost_bani: number | null;
      cost_reference: string | null;
      fulfillment_status: string;
      has_invoice: number;
      detected_at: string;
    }>,
  };
}
