import { SAMEDAY_EAWB_PROVIDER, SAMEDAY_TRACKING_URL } from "@/lib/sameday-eawb";
import { z } from "zod";

export const samedayAwbInput = z
  .object({
    orderId: z.string().uuid(),
    awb: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9][A-Z0-9-]{4,39}$/),
    handover: z.enum(["easybox", "courier"]).default("easybox"),
    originLocker: z.string().trim().max(200).default(""),
    verifiedRouteAndAmount: z.literal(true),
  })
  .refine(
    (data) =>
      data.handover === "easybox" ? data.originLocker.length >= 2 : data.originLocker === "",
    "Verifică modalitatea de predare și lockerul de origine.",
  );

export async function registerSamedayAwb(
  db: D1Database,
  raw: z.input<typeof samedayAwbInput>,
  adminId: string,
) {
  const { orderId, awb, originLocker, handover } = samedayAwbInput.parse(raw);
  const route = handover === "easybox" ? "easybox_easybox" : "courier_easybox";
  const shipmentId = crypto.randomUUID();
  const result = await db.batch([
    db
      .prepare(
        `INSERT INTO shipments(id,order_id,provider,external_shipment_id,awb,status,tracking_url)
      SELECT ?1,o.id,?2,?3,?3,'label_created',?4 FROM orders o
      JOIN order_addresses a ON a.order_id=o.id AND a.address_type='shipping'
      WHERE o.id=?5 AND o.channel_id='channel_website' AND o.shipping_option_requested='easybox'
       AND a.pickup_point_provider='sameday' AND a.pickup_point_id IS NOT NULL
       AND o.order_status IN ('pending','confirmed','processing')
       AND NOT EXISTS(SELECT 1 FROM order_tags t WHERE t.order_id=o.id AND t.tag='studio_payment_unconfirmed')
       AND ((o.payment_method_requested='card' AND o.payment_status='paid' AND o.paid_bani=o.total_bani)
        OR (o.payment_method_requested='cash_on_delivery' AND o.payment_status='unpaid' AND o.paid_bani=0))
       AND NOT EXISTS(SELECT 1 FROM shipments s WHERE
         (s.order_id=o.id AND s.awb IS NOT NULL) OR (s.awb=?3 AND s.provider IN (?2,'smartship')))
       AND NOT EXISTS(SELECT 1 FROM smartship_awb_requests r WHERE r.order_id=o.id)
      ON CONFLICT DO NOTHING`,
      )
      .bind(shipmentId, SAMEDAY_EAWB_PROVIDER, awb, SAMEDAY_TRACKING_URL, orderId),
    db
      .prepare(
        `INSERT INTO order_events(id,order_id,event_type,actor_type,actor_id,message,metadata_json)
      SELECT ?1,s.order_id,'shipping.awb.recorded','admin',?2,'AWB înregistrat din SAMEDAY eAWB',
        json_object('awb',s.awb,'originLocker',?3,'route',?5,'destinationLockerId',a.pickup_point_id,
          'rambursBani',CASE o.payment_method_requested WHEN 'cash_on_delivery' THEN o.total_bani ELSE 0 END)
      FROM shipments s JOIN orders o ON o.id=s.order_id
      JOIN order_addresses a ON a.order_id=o.id AND a.address_type='shipping' WHERE s.id=?4`,
      )
      .bind(crypto.randomUUID(), adminId, originLocker || null, shipmentId, route),
    db
      .prepare(
        `INSERT INTO audit_log(id,actor_admin_user_id,action,entity_type,entity_id,after_json)
      SELECT ?1,?2,'shipping.sameday_awb.record','shipment',id,
        json_object('orderId',order_id,'awb',awb,'originLocker',?3,'route',?5) FROM shipments WHERE id=?4`,
      )
      .bind(crypto.randomUUID(), adminId, originLocker || null, shipmentId, route),
  ]);
  if (result[0].meta.changes !== 1) {
    const existing = await db
      .prepare(
        `SELECT s.order_id,(SELECT after_json FROM audit_log WHERE entity_id=s.id AND action='shipping.sameday_awb.record' ORDER BY created_at DESC LIMIT 1) AS recorded FROM shipments s WHERE s.provider=?1 AND s.external_shipment_id=?2`,
      )
      .bind(SAMEDAY_EAWB_PROVIDER, awb)
      .first<{ order_id: string; recorded: string | null }>();
    if (existing?.order_id === orderId) {
      const recorded = JSON.parse(existing.recorded ?? "{}");
      if (
        (recorded.route ?? "easybox_easybox") !== route ||
        (recorded.originLocker ?? "") !== originLocker
      )
        throw new Error("AWB-ul are deja altă predare înregistrată.");
    }
    if (existing?.order_id !== orderId) {
      if (existing) throw new Error("Acest AWB este deja asociat altei comenzi.");
      throw new Error(
        "Verifică plata, lockerul din comandă și eventualele AWB-uri sau cereri SmartShip existente.",
      );
    }
  }
  return { awb, trackingUrl: SAMEDAY_TRACKING_URL };
}
