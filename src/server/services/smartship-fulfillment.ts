import {
  createSmartShipAwb,
  findSmartShipAwbByOrderId,
  getSmartShipAccountOverview,
  quoteSmartShip,
  resolveSmartShipCity,
  smartShipParcelWeightKg,
} from "@/server/integrations/smartship";
import { credential } from "@/server/services/growth-settings";
import { checkoutHomeCourier } from "@/server/services/smartship-couriers";
import type { CommerceEnv } from "@/server/integrations/provider-runtime";
import { ProviderError } from "@/server/integrations/provider-runtime";

type Row = Record<string, string | number | null>;

export class FulfillmentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FulfillmentError";
  }
}

async function orderForAwb(env: CommerceEnv, orderId: string, mode: "issue" | "reconcile") {
  const row = await env.DB.prepare(
    `SELECT o.id,o.order_number,o.order_status,o.payment_status,
            o.payment_method_requested AS payment_method,
            o.shipping_option_requested,o.total_bani,o.customer_name,o.customer_email,
            COALESCE(a.full_name,o.customer_name) AS recipient_name,COALESCE(a.phone_e164,o.customer_phone_e164) AS recipient_phone,o.customer_phone_e164,a.line1,a.city,a.county,a.postal_code,a.sector,
            q.courier_id,q.courier_name,q.own_contract,q.locker_id,
            p.validation_status,p.sender_name,p.sender_address,p.sender_email,p.sender_phone,
            p.sender_city_id,p.sender_sector,p.default_weight_g,p.default_length_cm,
            p.default_width_cm,p.default_height_cm,
            (SELECT COALESCE(SUM(quantity),0) FROM order_items WHERE order_id=o.id AND (item_type='product' OR json_extract(personalization_json,'$.extraMagic.physical')=1)) AS quantity
     FROM orders o
     JOIN order_addresses a ON a.order_id=o.id AND a.address_type='shipping'
     LEFT JOIN shipping_quotes q ON q.id=o.shipping_quote_id AND q.order_id=o.id
     JOIN shipping_policy_configs p ON p.code='RO_STANDARD'
     WHERE o.id=?1 AND o.channel_id='channel_website'
       AND (o.shipping_option_requested='easybox' OR q.provider IN ('smartship','fixed_fallback') OR (
         o.shipping_quote_id IS NULL AND o.shipping_option_requested='home_delivery'
         AND NOT EXISTS (
           SELECT 1 FROM order_tags t WHERE t.order_id=o.id AND t.tag='shipping_quote_required'
         )
       ))`,
  )
    .bind(orderId)
    .first<Row>();
  if (!row) throw new FulfillmentError("Comanda nu are o ofertă SmartShip selectată.");
  if (mode === "issue" && row.shipping_option_requested === "easybox")
    throw new FulfillmentError(
      "Expedierea Easybox se creează în SAMEDAY eAWB, cu predare la locker.",
    );
  if (
    mode === "issue" &&
    !["pending", "confirmed", "processing"].includes(String(row.order_status))
  )
    throw new FulfillmentError("Comanda nu este eligibilă pentru expediere.");
  if (mode === "issue" && row.payment_method === "card" && row.payment_status !== "paid")
    throw new FulfillmentError("Plata online trebuie confirmată înainte de AWB.");
  if (
    mode === "issue" &&
    row.payment_method !== "card" &&
    row.payment_method !== "cash_on_delivery"
  )
    throw new FulfillmentError("Metoda de plată necesită verificare manuală înainte de AWB.");
  if (
    mode === "issue" &&
    (row.validation_status !== "verified" ||
      !row.sender_name ||
      !row.sender_address ||
      !row.sender_phone ||
      !row.sender_city_id ||
      (Number(row.courier_id) <= 0 && row.shipping_option_requested !== "home_delivery") ||
      Number(row.quantity) <= 0)
  )
    throw new FulfillmentError("Oferta sau datele expeditorului SmartShip sunt incomplete.");
  if (!(await credential(env, "smartship")))
    throw new FulfillmentError("Cheia SmartShip nu este configurată.");
  const existing = await env.DB.prepare(
    "SELECT awb FROM shipments WHERE order_id=?1 AND awb IS NOT NULL LIMIT 1",
  )
    .bind(orderId)
    .first<{ awb: string }>();
  if (existing) throw new FulfillmentError(`AWB-ul ${existing.awb} există deja pentru comandă.`);
  return row;
}

async function saveIssued(
  env: CommerceEnv,
  row: Row,
  actorId: string,
  awb: string,
  trackingUrl: string | null,
  providerCostRon: number | null = null,
) {
  const orderId = String(row.id);
  const shipmentId = crypto.randomUUID();
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO shipments(id,order_id,shipping_method_id,provider,external_shipment_id,awb,
        status,tracking_url,parcel_count,weight_g,created_at,updated_at)
       VALUES(?1,?2,?3,'smartship',?4,?4,'label_created',?5,1,?6,?7,?7)`,
    ).bind(
      shipmentId,
      orderId,
      row.shipping_option_requested === "easybox"
        ? "shipping_smartship_locker"
        : "shipping_smartship_home",
      awb,
      trackingUrl,
      smartShipParcelWeightKg(Number(row.default_weight_g), Number(row.quantity)) * 1000,
      now,
    ),
    env.DB.prepare(
      `UPDATE smartship_awb_requests SET status='issued',awb=?2,last_error_code=NULL,updated_at=?3
       WHERE order_id=?1 AND status IN ('issuing','needs_review')`,
    ).bind(orderId, awb, now),
    env.DB.prepare(
      `INSERT INTO order_events(id,order_id,event_type,actor_type,actor_id,message,metadata_json)
       VALUES(?1,?2,'shipping.awb.issued','admin',?3,'AWB SmartShip emis',?4)`,
    ).bind(crypto.randomUUID(), orderId, actorId, JSON.stringify({ awb, shipmentId })),
    env.DB.prepare(
      `INSERT INTO audit_log(id,actor_admin_user_id,action,entity_type,entity_id,after_json,metadata_json)
       VALUES(?1,?2,'shipping.awb.issue','shipment',?3,?4,?5)`,
    ).bind(
      crypto.randomUUID(),
      actorId,
      shipmentId,
      JSON.stringify({ orderId, awb }),
      JSON.stringify({
        provider: "smartship",
        courierId: Number(row.courier_id) || null,
        courier: row.courier_name || null,
        quotedProviderCostBani: row.quoted_provider_cost_bani ?? null,
        providerCostBani:
          providerCostRon != null &&
          Number.isFinite(providerCostRon) &&
          providerCostRon >= 0 &&
          Number.isSafeInteger(Math.round(providerCostRon * 100))
            ? Math.round(providerCostRon * 100)
            : null,
      }),
    ),
  ]);
  return { awb, trackingUrl };
}

export async function issueSmartShipAwb(
  env: CommerceEnv,
  orderId: string,
  actorId: string,
  retryAfterReview = false,
) {
  const row = await orderForAwb(env, orderId, "issue");
  const cityId = await resolveSmartShipCity(env, String(row.county ?? ""), String(row.city));
  const quantity = Number(row.quantity);
  const shipment = {
    sender: {
      name: String(row.sender_name),
      address: String(row.sender_address),
      email: String(row.sender_email ?? ""),
      phone: String(row.sender_phone),
      cityId: Number(row.sender_city_id),
      sector: Number(row.sender_sector ?? 0),
    },
    recipient: {
      name: String(row.recipient_name),
      address: String(row.line1),
      email: String(row.customer_email ?? ""),
      phone: String(row.recipient_phone),
      cityId,
      sector: Number(row.sector ?? 0),
    },
    content: {
      packageContent: "Cutiuțe muzicale",
      parcels: 1,
      weightKg: smartShipParcelWeightKg(Number(row.default_weight_g), quantity),
      lengthCm: Number(row.default_length_cm),
      widthCm: Number(row.default_width_cm),
      heightCm: Number(row.default_height_cm) * quantity,
      cashOnDeliveryRon:
        row.payment_method === "cash_on_delivery" ? Number(row.total_bani) / 100 : 0,
      lockerId: row.shipping_option_requested === "easybox" ? Number(row.locker_id) : undefined,
      orderId: String(row.order_number),
    },
  };
  if (Number(row.courier_id) <= 0) {
    // Fixed customer prices do not require SmartShip at checkout. Resolve the
    // actual courier only when an administrator issues the AWB.
    const offers = await quoteSmartShip(env, shipment);
    const offer = offers
      .filter((candidate) => checkoutHomeCourier(candidate.courierId, candidate.courierName))
      .sort((a, b) => a.costRon - b.costRon)[0];
    if (!offer)
      throw new FulfillmentError(
        "Curierii magazinului nu au returnat o ofertă pentru această adresă.",
      );
    row.courier_id = offer.courierId;
    row.courier_name = offer.courierName;
    row.own_contract = offer.ownContract ? 1 : 0;
    row.quoted_provider_cost_bani = Math.round(offer.costRon * 100);
  }
  let claim: D1Result;
  if (retryAfterReview) {
    const previous = await env.DB.prepare(
      "SELECT status,updated_at FROM smartship_awb_requests WHERE order_id=?1",
    )
      .bind(orderId)
      .first<{ status: string; updated_at: string }>();
    if (
      previous?.status !== "needs_review" ||
      Date.now() - Date.parse(previous.updated_at) < 10 * 60_000
    )
      throw new FulfillmentError("Cererea AWB nu este pregătită pentru o nouă încercare.");
    const existingAtProvider = await findSmartShipAwbByOrderId(env, String(row.order_number));
    if (existingAtProvider)
      return saveIssued(env, row, actorId, existingAtProvider.awb, existingAtProvider.trackingUrl);
    const account = await getSmartShipAccountOverview(env);
    if (!account.balance || account.balance.availableForShipping <= 0)
      throw new FulfillmentError("Creditul SmartShip pentru expediere este insuficient.");
    claim = await env.DB.prepare(
      `UPDATE smartship_awb_requests SET status='issuing',requested_by=?2,last_error_code=NULL,
       updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE order_id=?1 AND status='needs_review' AND updated_at=?3`,
    )
      .bind(orderId, actorId, previous.updated_at)
      .run();
  } else {
    claim = await env.DB.prepare(
      `INSERT INTO smartship_awb_requests(order_id,status,requested_by)
       VALUES(?1,'issuing',?2) ON CONFLICT(order_id) DO NOTHING`,
    )
      .bind(orderId, actorId)
      .run();
  }
  if (claim.meta.changes !== 1)
    throw new FulfillmentError(
      "Emiterea AWB a fost deja inițiată. Verifică starea înainte de o nouă acțiune.",
    );
  try {
    const result = await createSmartShipAwb(env, {
      courierId: Number(row.courier_id),
      useOwnContract: Number(row.own_contract) === 1,
      ...shipment,
    });
    return await saveIssued(env, row, actorId, result.awb, result.trackingUrl, result.costRon);
  } catch (error) {
    await env.DB.prepare(
      `UPDATE smartship_awb_requests SET status='needs_review',last_error_code=?2,
       updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE order_id=?1 AND status='issuing'`,
    )
      .bind(
        orderId,
        error instanceof ProviderError
          ? error.code
          : error instanceof Error
            ? error.name
            : "UNKNOWN",
      )
      .run();
    throw new FulfillmentError(
      "Nu am confirmarea emiterii AWB. Verifică la SmartShip după numărul comenzii; nu relansa emiterea.",
    );
  }
}

export async function reconcileSmartShipAwb(env: CommerceEnv, orderId: string, actorId: string) {
  const row = await orderForAwb(env, orderId, "reconcile");
  const request = await env.DB.prepare(
    "SELECT status FROM smartship_awb_requests WHERE order_id=?1",
  )
    .bind(orderId)
    .first<{ status: string }>();
  const manualHome =
    !request && row.shipping_option_requested === "home_delivery" && row.courier_id == null;
  if (!request && !manualHome) throw new FulfillmentError("Nu există o cerere AWB de verificat.");
  if (
    manualHome &&
    (!["pending", "confirmed", "processing"].includes(String(row.order_status)) ||
      (row.payment_method === "card" && row.payment_status !== "paid") ||
      !["card", "cash_on_delivery"].includes(String(row.payment_method)))
  )
    throw new FulfillmentError("Comanda nu este eligibilă pentru sincronizarea AWB.");
  const result = await findSmartShipAwbByOrderId(env, String(row.order_number));
  if (!result)
    throw new FulfillmentError(
      "SmartShip nu confirmă încă un AWB. Verifică manual înainte de orice reemitere.",
    );
  if (manualHome) {
    const claim = await env.DB.prepare(
      `INSERT INTO smartship_awb_requests(order_id,status,requested_by)
       VALUES(?1,'issuing',?2) ON CONFLICT(order_id) DO NOTHING`,
    )
      .bind(orderId, actorId)
      .run();
    if (claim.meta.changes !== 1)
      throw new FulfillmentError("AWB-ul este deja în curs de sincronizare. Reîncarcă comanda.");
  }
  return saveIssued(env, row, actorId, result.awb, result.trackingUrl);
}
