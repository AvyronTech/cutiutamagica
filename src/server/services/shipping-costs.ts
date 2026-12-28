import { easyboxPack, shippingCostInput, type ShippingCostInput } from "@/lib/shipping-costs";

type Row = Record<string, string | number | null>;
// Do not infer the origin from the recipient locker or a checkout price.
// Older direct eAWBs required a verified origin locker before registration.
const routeSql = `CASE WHEN s.provider='sameday_eawb' AND o.channel_id='channel_website'
  AND o.shipping_option_requested='easybox' AND EXISTS(
    SELECT 1 FROM order_addresses a WHERE a.order_id=o.id AND a.address_type='shipping'
      AND a.pickup_point_provider='sameday' AND a.pickup_point_id IS NOT NULL)
  THEN (SELECT CASE WHEN json_extract(l.after_json,'$.route')='courier_easybox' THEN 'courier_easybox'
      WHEN COALESCE(json_extract(l.after_json,'$.route'),'easybox_easybox')='easybox_easybox'
        AND length(trim(json_extract(l.after_json,'$.originLocker')))>=2 THEN 'easybox_easybox' END
    FROM audit_log l WHERE l.entity_id=s.id AND l.action='shipping.sameday_awb.record'
    ORDER BY l.created_at DESC LIMIT 1) END`;

// These predicates run inside the write so simultaneous requests cannot
// allocate a sixth shipment or charge the same outbound leg twice.
const packGuard = ` AND (json_extract(?7,'$.samedayPack') IS NULL OR (
    (SELECT COUNT(*) FROM financial_entries f WHERE f.entry_type='shipping' AND f.id<>?1
       AND json_extract(f.metadata_json,'$.samedayPack')=json_extract(?7,'$.samedayPack'))<${easyboxPack.size}
    AND NOT EXISTS(SELECT 1 FROM financial_entries f WHERE f.entry_type='shipping' AND f.id<>?1
      AND f.direction='debit' AND json_extract(f.metadata_json,'$.shipmentId')=''
      AND upper(trim(f.external_id))=upper(trim(?6)) AND json_extract(f.metadata_json,'$.supplier')='sameday')
    ))
    AND NOT EXISTS(SELECT 1 FROM financial_entries f WHERE f.entry_type='shipping' AND f.id<>?1 AND ?3='debit'
      AND json_extract(f.metadata_json,'$.samedayPack') IS NOT NULL AND (
        (json_extract(?7,'$.shipmentId')='' AND json_extract(?7,'$.supplier')='sameday' AND upper(trim(f.external_id))=upper(trim(?6))) OR
        (json_extract(?7,'$.leg')='outbound' AND json_extract(f.metadata_json,'$.shipmentId')=json_extract(?7,'$.shipmentId'))))
    AND (json_extract(?7,'$.samedayPack') IS NULL OR NOT EXISTS(
      SELECT 1 FROM financial_entries f WHERE f.entry_type='shipping' AND f.id<>?1 AND f.direction='debit'
      AND json_extract(f.metadata_json,'$.leg')='outbound' AND json_extract(f.metadata_json,'$.shipmentId')=json_extract(?7,'$.shipmentId')))`;

export async function readShippingCosts(db: D1Database) {
  const [shipments, entries, totals, documents, packs] = await db.batch<Row>([
    db.prepare(`SELECT s.id,s.awb,s.provider,s.status,${routeSql} AS route,o.order_number,o.shipping_bani,o.currency,o.id AS order_id,
      (SELECT SUM(CASE f.direction WHEN 'credit' THEN -f.amount_bani ELSE f.amount_bani END) FROM financial_entries f WHERE f.entry_type='shipping' AND f.currency='RON' AND (json_extract(f.metadata_json,'$.shipmentId')=s.id OR (json_extract(f.metadata_json,'$.source')='delivery_failure' AND EXISTS(SELECT 1 FROM delivery_failures df WHERE df.shipment_id=s.id AND df.order_id=f.order_id)))) AS confirmed_cost_bani,
      (SELECT COUNT(*) FROM financial_entries f WHERE f.entry_type='shipping' AND (json_extract(f.metadata_json,'$.shipmentId')=s.id OR (json_extract(f.metadata_json,'$.source')='delivery_failure' AND EXISTS(SELECT 1 FROM delivery_failures df WHERE df.shipment_id=s.id AND df.order_id=f.order_id)))) AS cost_count,
      (SELECT json_extract(a.after_json,'$.portalDisplayedShippingBani') FROM audit_log a WHERE a.entity_id=s.id AND a.action='shipping.sameday_awb.record' ORDER BY a.created_at DESC LIMIT 1) AS portal_displayed_bani,
      (SELECT json_extract(a.metadata_json,'$.providerCostBani') FROM audit_log a WHERE a.entity_id=s.id AND a.action='shipping.awb.issue' ORDER BY a.created_at DESC LIMIT 1) AS provider_billed_bani
      FROM shipments s JOIN orders o ON o.id=s.order_id WHERE s.awb IS NOT NULL ORDER BY s.created_at DESC,s.id LIMIT 100`),
    db.prepare(`SELECT f.id,f.order_id,f.amount_bani,f.currency,f.direction,f.external_id,f.occurred_at,f.metadata_json,o.order_number,s.awb,
      d.filename AS document_filename,d.id AS document_id
      FROM financial_entries f LEFT JOIN orders o ON o.id=f.order_id
      LEFT JOIN shipments s ON s.id=COALESCE(json_extract(f.metadata_json,'$.shipmentId'),(SELECT shipment_id FROM delivery_failures WHERE order_id=f.order_id))
      LEFT JOIN business_documents d ON d.id=json_extract(f.metadata_json,'$.documentId') AND d.status='active'
      WHERE f.entry_type='shipping' ORDER BY f.occurred_at DESC,f.id LIMIT 300`),
    db.prepare(
      `SELECT currency,COUNT(*) AS positions,SUM(CASE direction WHEN 'credit' THEN -amount_bani ELSE amount_bani END) AS total_bani FROM financial_entries WHERE entry_type='shipping' GROUP BY currency`,
    ),
    db.prepare(
      "SELECT id,filename,document_type FROM business_documents WHERE status='active' AND retention_class IN ('business','fiscal','legal_hold') ORDER BY created_at DESC LIMIT 100",
    ),
    db.prepare(`SELECT json_extract(metadata_json,'$.samedayPack') AS code,COUNT(*) AS used FROM financial_entries
      WHERE entry_type='shipping' AND json_extract(metadata_json,'$.samedayPack') IS NOT NULL
      GROUP BY code ORDER BY MAX(occurred_at) DESC LIMIT 100`),
  ]);
  return {
    packs: packs.results.map((r) => ({ code: String(r.code), used: Number(r.used) })),
    shipments: shipments.results.map((row) => ({
      id: String(row.id),
      awb: String(row.awb),
      provider: String(row.provider ?? ""),
      route: row.route == null ? null : String(row.route),
      status: String(row.status),
      order_number: String(row.order_number),
      order_id: String(row.order_id),
      shipping_bani: Number(row.shipping_bani),
      currency: String(row.currency),
      confirmed_cost_bani: row.confirmed_cost_bani == null ? null : Number(row.confirmed_cost_bani),
      cost_count: Number(row.cost_count),
      portal_displayed_bani:
        row.portal_displayed_bani == null ? null : Number(row.portal_displayed_bani),
      provider_billed_bani:
        row.provider_billed_bani == null ? null : Number(row.provider_billed_bani),
    })),
    totals: totals.results.map((row) => ({
      currency: String(row.currency),
      positions: Number(row.positions),
      total_bani: Number(row.total_bani),
    })),
    documents: documents.results.map((row) => ({
      id: String(row.id),
      filename: String(row.filename),
    })),
    entries: entries.results.map((row) => ({
      id: String(row.id),
      order_id: row.order_id == null ? null : String(row.order_id),
      amount_bani: Number(row.amount_bani),
      currency: String(row.currency),
      direction: String(row.direction),
      external_id: row.external_id == null ? null : String(row.external_id),
      occurred_at: String(row.occurred_at),
      order_number: row.order_number == null ? null : String(row.order_number),
      awb: row.awb == null ? null : String(row.awb),
      document_filename: row.document_filename == null ? null : String(row.document_filename),
      document_id: row.document_id == null ? null : String(row.document_id),
      details: JSON.parse(String(row.metadata_json)) as Partial<ShippingCostInput> & {
        source?: string;
      },
    })),
  };
}

export async function saveShippingCost(db: D1Database, raw: ShippingCostInput, actorId: string) {
  const input = shippingCostInput.parse(raw);
  const shipment = await db
    .prepare(
      `SELECT s.order_id,s.awb,s.status,${routeSql} AS route FROM shipments s JOIN orders o ON o.id=s.order_id WHERE s.id=?1 AND s.awb IS NOT NULL AND o.currency='RON'`,
    )
    .bind(input.shipmentId)
    .first<{ order_id: string; awb: string; route: string | null; status: string }>();
  if (input.shipmentId && !shipment) throw new Error("Selectează un AWB înregistrat în magazin.");
  if (input.samedayPack) {
    if (
      shipment?.route !== "easybox_easybox" ||
      shipment.status === "cancelled" ||
      !shipment.awb.trim()
    )
      throw new Error(
        "Pachetul este valabil doar pentru un AWB SAMEDAY easybox → easybox confirmat.",
      );
    if (
      input.amountBani !== easyboxPack.unitBani ||
      input.leg !== "outbound" ||
      input.direction !== "debit" ||
      input.supplier.toUpperCase() !== "SAMEDAY"
    )
      throw new Error("O alocare din pachet acoperă doar expedierea SAMEDAY de 11,99 lei.");
  }
  if (input.documentId) {
    const document = await db
      .prepare(
        "SELECT id FROM business_documents WHERE id=?1 AND status='active' AND retention_class IN ('business','fiscal','legal_hold')",
      )
      .bind(input.documentId)
      .first();
    if (!document) throw new Error("Documentul justificativ nu există sau este arhivat.");
  }
  const legacy = await db
    .prepare(
      `SELECT id FROM financial_entries WHERE order_id=?1 AND entry_type='shipping' AND json_extract(metadata_json,'$.source')='delivery_failure' AND json_extract(metadata_json,'$.leg')=?2`,
    )
    .bind(shipment?.order_id ?? null, input.leg)
    .first();
  if (legacy && input.direction === "debit")
    throw new Error(
      "Costul acestei etape este înregistrat în incidentul de livrare. Corectează-l din fișa incidentului pentru a evita dublarea.",
    );
  if (input.direction === "credit") {
    const balance = await db
      .prepare(
        `SELECT COALESCE(SUM(CASE direction WHEN 'credit' THEN -amount_bani ELSE amount_bani END),0) AS total FROM financial_entries WHERE order_id IS ?1 AND entry_type='shipping' AND currency='RON' AND id!=?2 AND json_extract(metadata_json,'$.leg')=?3 AND json_extract(metadata_json,'$.shipmentId')=?4`,
      )
      .bind(shipment?.order_id ?? null, input.id, input.leg, input.shipmentId)
      .first<{ total: number }>();
    if (input.amountBani > (balance?.total ?? 0))
      throw new Error(
        "Corecția depășește costurile înregistrate pentru această etapă. Verifică documentele justificative.",
      );
  }
  const now = new Date().toISOString();
  const details = JSON.stringify({
    ...input,
    supplier: input.supplier.normalize("NFKC").toLocaleLowerCase("ro"),
    source: "shipping_cost",
    version: input.version + 1,
    verifiedBy: actorId,
    verifiedAt: now,
  });
  const prior = await db
    .prepare(
      "SELECT metadata_json,amount_bani,direction,external_id FROM financial_entries WHERE id=?1",
    )
    .bind(input.id)
    .first();
  if (input.version > 0 && prior) {
    const old = JSON.parse(String(prior.metadata_json));
    if (old.leg !== input.leg)
      throw new Error(
        "Păstrează etapa înregistrării existente. Pentru o etapă diferită adaugă o poziție justificativă separată.",
      );
  }
  const statement =
    input.version === 0
      ? db
          .prepare(
            `INSERT INTO financial_entries(id,order_id,entry_type,direction,amount_bani,currency,occurred_at,external_id,metadata_json)
      SELECT ?1,?2,'shipping',?3,?4,'RON',?5,?6,?7 WHERE NOT EXISTS(SELECT 1 FROM financial_entries WHERE id=?1) AND (?3='credit' OR NOT EXISTS(SELECT 1 FROM financial_entries WHERE order_id=?2 AND entry_type='shipping' AND json_extract(metadata_json,'$.source')='delivery_failure' AND json_extract(metadata_json,'$.leg')=?8))${packGuard}`,
          )
          .bind(
            input.id,
            shipment?.order_id ?? null,
            input.direction,
            input.amountBani,
            input.occurredOn + "T12:00:00Z",
            input.documentReference,
            details,
            input.leg,
          )
      : db
          .prepare(
            `UPDATE financial_entries SET direction=?3,amount_bani=?4,occurred_at=?5,external_id=?6,metadata_json=?7
      WHERE id=?1 AND order_id IS ?2 AND entry_type='shipping' AND json_extract(metadata_json,'$.source')='shipping_cost'
      AND json_extract(metadata_json,'$.version')=?8 AND json_extract(metadata_json,'$.shipmentId')=?9${packGuard}`,
          )
          .bind(
            input.id,
            shipment?.order_id ?? null,
            input.direction,
            input.amountBani,
            input.occurredOn + "T12:00:00Z",
            input.documentReference,
            details,
            input.version,
            input.shipmentId,
          );
  try {
    const [result] = await db.batch([
      statement,
      db
        .prepare(
          `INSERT INTO audit_log(id,actor_admin_user_id,action,entity_type,entity_id,before_json,after_json)
        SELECT ?1,?2,'shipping.cost.save','financial_entry',?3,?4,?5 WHERE changes()=1`,
        )
        .bind(crypto.randomUUID(), actorId, input.id, JSON.stringify(prior), details),
      db
        .prepare(
          `UPDATE delivery_failures SET outbound_cost_bani=CASE WHEN ?3='outbound' THEN (SELECT SUM(CASE direction WHEN 'credit' THEN -amount_bani ELSE amount_bani END) FROM financial_entries WHERE order_id=?1 AND entry_type='shipping' AND json_extract(metadata_json,'$.leg')='outbound') ELSE outbound_cost_bani END,
        return_cost_bani=CASE WHEN ?3='return' THEN (SELECT SUM(CASE direction WHEN 'credit' THEN -amount_bani ELSE amount_bani END) FROM financial_entries WHERE order_id=?1 AND entry_type='shipping' AND json_extract(metadata_json,'$.leg')='return') ELSE return_cost_bani END,updated_at=?2
        WHERE order_id=?1 AND shipment_id=?4 AND EXISTS(SELECT 1 FROM financial_entries WHERE id=?5 AND json_extract(metadata_json,'$.verifiedAt')=?2)`,
        )
        .bind(shipment?.order_id ?? null, now, input.leg, input.shipmentId, input.id),
    ]);
    if (result.meta.changes === 1) return { saved: true };
    const current = await db
      .prepare("SELECT metadata_json FROM financial_entries WHERE id=?1")
      .bind(input.id)
      .first<{ metadata_json: string }>();
    if (current) {
      const saved = JSON.parse(current.metadata_json);
      if (
        saved.source === "shipping_cost" &&
        saved.version === input.version + 1 &&
        saved.samedayPack === input.samedayPack &&
        Object.keys(input).every(
          (key) =>
            key === "version" ||
            saved[key] ===
              (key === "supplier"
                ? input.supplier.normalize("NFKC").toLocaleLowerCase("ro")
                : input[key as keyof ShippingCostInput]),
        )
      )
        return { saved: true };
    }
    if (!current || input.samedayPack)
      throw new Error(
        "Verifică disponibilitatea pachetului de 5 expedieri, costul deja alocat AWB-ului și documentele comune. Reîncarcă registrul.",
      );
    throw new Error(
      "Înregistrarea a fost modificată între timp. Reîncarcă registrul înainte de salvare.",
    );
  } catch (error) {
    if (error instanceof Error && /UNIQUE constraint/.test(error.message))
      throw new Error(
        "Linia acestui document este deja înregistrată. Deschide costul existent sau verifică numărul poziției.",
      );
    throw error;
  }
}
