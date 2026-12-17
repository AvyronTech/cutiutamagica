import { ProviderError, type CommerceEnv } from "../integrations/provider-runtime";
import { syncPaidInvoiceCollection } from "./oblio-payment-sync";

/** An administrator confirms the actual collection from the carrier portal. This records
 * receipt from the customer, not settlement of the carrier's bank transfer. */
export async function confirmCodCollection(
  env: CommerceEnv,
  orderId: string,
  amountBani: number,
  actorId: string,
) {
  const row = await env.DB.prepare(
    `SELECT o.total_bani,o.currency,o.payment_status,o.paid_bani,s.awb,s.provider
    FROM orders o JOIN shipments s ON s.order_id=o.id AND s.status='delivered' AND s.awb IS NOT NULL
    WHERE o.id=?1 AND o.channel_id='channel_website' AND o.order_status='completed' AND o.fulfillment_status='delivered' AND o.payment_method_requested='cash_on_delivery'
    AND o.refunded_bani=0 AND NOT EXISTS(SELECT 1 FROM delivery_failures WHERE order_id=o.id AND status!='resolved')
    AND NOT EXISTS(SELECT 1 FROM shipments other WHERE other.order_id=o.id AND other.id!=s.id AND other.status!='cancelled') LIMIT 1`,
  )
    .bind(orderId)
    .first<{
      total_bani: number;
      currency: string;
      payment_status: string;
      paid_bani: number;
      awb: string;
      provider: string;
    }>();
  if (!row || row.total_bani !== amountBani || row.currency !== "RON" || amountBani <= 0)
    throw new ProviderError(
      "Suma încasată și AWB-ul trebuie să coincidă cu comanda livrată. Verifică diferențele la curier.",
      "COD_CONFIRMATION_MISMATCH",
      409,
    );
  const id = `cod-confirmation/${orderId}`;
  if (row.payment_status === "paid" && row.paid_bani === amountBani) {
    const existing = await env.DB.prepare(
      "SELECT 1 FROM payment_attempts WHERE id=?1 AND status='captured' AND amount_bani=?2",
    )
      .bind(id, amountBani)
      .first();
    if (!existing)
      throw new ProviderError(
        "Comanda are deja o altă încasare.",
        "COD_CONFIRMATION_CONFLICT",
        409,
      );
  } else {
    if (row.payment_status !== "unpaid" || row.paid_bani !== 0)
      throw new ProviderError(
        "Verifică plata existentă înainte de confirmare.",
        "COD_CONFIRMATION_CONFLICT",
        409,
      );
    const now = new Date().toISOString();
    const [claimed] = await env.DB.batch([
      env.DB.prepare(
        `INSERT OR IGNORE INTO payment_attempts(id,order_id,provider,payment_method,external_payment_id,idempotency_key,status,amount_bani,currency,provider_metadata_json,created_at,updated_at)
        SELECT ?1,o.id,'courier_cod','cash_on_delivery',?2,?1,'captured',?3,o.currency,json_object('source','admin_carrier_confirmation','settlement','pending','carrier',?4),?5,?5 FROM orders o
        WHERE o.id=?6 AND o.payment_status='unpaid' AND o.paid_bani=0 AND o.order_status='completed' AND o.fulfillment_status='delivered' AND o.total_bani=?3 RETURNING id`,
      ).bind(id, row.awb, amountBani, row.provider, now, orderId),
      env.DB.prepare(
        `UPDATE orders SET payment_status='paid',paid_bani=total_bani,version=version+1,updated_at=?2 WHERE id=?1 AND payment_status='unpaid' AND EXISTS(SELECT 1 FROM payment_attempts WHERE id=?3 AND status='captured' AND created_at=?2)`,
      ).bind(orderId, now, id),
      env.DB.prepare(
        `INSERT OR IGNORE INTO order_events(id,order_id,event_type,to_status,actor_type,actor_id,message,metadata_json) SELECT 'payment/'||?1,?2,'payment.captured','paid','admin',?3,'Ramburs confirmat la curier; viramentul rămâne de reconciliat.',json_object('awb',?4,'amountBani',?5) WHERE EXISTS(SELECT 1 FROM payment_attempts WHERE id=?1 AND created_at=?6)`,
      ).bind(id, orderId, actorId, row.awb, amountBani, now),
    ]);
    if (!claimed.results.length)
      throw new ProviderError(
        "Încasarea a fost actualizată între timp. Reîncarcă fișa.",
        "COD_CONFIRMATION_CONFLICT",
        409,
      );
  }
  await syncPaidInvoiceCollection(env, orderId).catch(() =>
    console.warn("invoice.cod_collection_sync_pending"),
  );
  return { ok: true };
}
