export type MarginEvidence = {
  amount: number | null;
  state: "confirmed" | "estimated" | "missing";
  source: string;
};
export type MarginInput = {
  id: string;
  number: string;
  channel: string;
  currency: string;
  total: number;
  refunded: number;
  discount: number;
  shipping: number;
  cancelled: boolean;
  lines: { sku: string; quantity: number; cost: number | null; type: string }[];
  ledger: {
    id: string;
    reference: string | null;
    type: string;
    direction: string;
    amount: number;
    source: string | null;
    leg: string | null;
    shipmentId: string | null;
    category: string | null;
  }[];
  shipments: { id: string; awb: string | null; estimate: number | null }[];
  failure: { outbound: number | null; returned: number | null } | null;
  returned?: boolean;
  commissions: { type: string; amount: number | null }[];
};
const evidence = (amount: number | null, source: string, estimated = false): MarginEvidence => ({
  amount,
  source,
  state: amount === null ? "missing" : estimated ? "estimated" : "confirmed",
});
const sum = (rows: MarginInput["ledger"]) =>
  rows.reduce((n, r) => n + (r.direction === "credit" ? -r.amount : r.amount), 0);
export function calculateOrderMargin(input: MarginInput) {
  const sold = !input.cancelled;
  const revenue = evidence(
    sold ? input.total - input.refunded : 0,
    "Valoarea comenzii după reduceri și rambursări; include transportul facturat",
  );
  const shippingCharged = evidence(
    input.shipping,
    "Transport facturat inițial clientului; rambursările sunt scăzute din venitul total",
  );
  const references = (entries: MarginInput["ledger"]) =>
    entries.map((r) => r.reference ?? r.id).join(", ");
  const products = input.lines.filter((line) => line.type !== "service");
  const knownProducts = products.filter((line) => line.cost !== null);
  const productCost = !sold
    ? evidence(0, "Fără vânzare; eventualele pierderi de marfă nu se presupun")
    : evidence(
        knownProducts.length || !products.length
          ? knownProducts.reduce((n, l) => n + l.cost! * l.quantity, 0)
          : null,
        "Cost istoric pe linie de comandă",
        knownProducts.length !== products.length,
      );
  const consumables = input.ledger.filter(
    (r) =>
      r.type === "cost" &&
      ["packaging", "consumables", "packaging_consumables"].includes(r.category ?? ""),
  );
  const packaging = evidence(
    consumables.length ? sum(consumables) : null,
    "Registrul financiar · consumabile și ambalaj alocate explicit" +
      (consumables.length ? ` · ${references(consumables)}` : ""),
    consumables.length > 0 &&
      !consumables.some((r) => r.category === "packaging_consumables") &&
      new Set(consumables.map((r) => r.category)).size < 2,
  );
  const feeRows = input.ledger.filter((r) => r.type === "fee");
  const commissionKnown = input.commissions.filter((r) => r.amount !== null);
  // Revenue comes from the order, never from the marketplace's net settlement. Prefer its itemised commission over an overlapping ledger fee.
  const fees = commissionKnown.length
    ? evidence(
        commissionKnown.reduce((n, r) => n + (r.type === "Return" ? -r.amount! : r.amount!), 0),
        "Anexă Trendyol · comision (decontul net nu este scăzut din nou)",
        commissionKnown.length !== input.commissions.length || feeRows.length > 0,
      )
    : evidence(
        feeRows.length ? sum(feeRows) : null,
        "Registrul financiar · comisioane alocate comenzii" +
          (feeRows.length ? ` · ${references(feeRows)}` : ""),
      );
  const shippingRows = input.ledger.filter((r) => r.type === "shipping");
  const distinct = shippingRows.filter(
    (r) =>
      r.source !== "delivery_failure" ||
      !shippingRows.some((other) => other.source === "shipping_cost" && other.leg === r.leg),
  );
  const outbound = distinct.filter((r) => r.leg !== "return"),
    returns = distinct.filter((r) => r.leg === "return");
  const transport = evidence(
    outbound.length ? sum(outbound) : (input.failure?.outbound ?? null),
    "Registrul financiar / cost confirmat pe etapa dus" +
      (outbound.length ? ` · ${references(outbound)}` : "") +
      (input.shipments.length
        ? ` · AWB ${input.shipments
            .map((s) => s.awb)
            .filter(Boolean)
            .join(", ")}`
        : ""),
  );
  if (outbound.length || transport.amount !== null || input.shipments.length) {
    const unrecorded = input.shipments.filter(
      (s) =>
        !outbound.some((r) => r.shipmentId === s.id) &&
        !(input.shipments.length === 1 && transport.amount !== null),
    );
    const estimates = unrecorded.filter((s) => s.estimate !== null);
    if (unrecorded.length) {
      transport.amount =
        transport.amount !== null || estimates.length
          ? (transport.amount ?? 0) + estimates.reduce((n, s) => n + s.estimate!, 0)
          : null;
      transport.state = transport.amount === null ? "missing" : "estimated";
      transport.source += "; AWB fără cost confirmat";
    }
  }
  const returnCost = evidence(
    returns.length
      ? sum(returns)
      : (input.failure?.returned ?? (input.failure || input.returned ? null : 0)),
    input.failure || input.returned || returns.length
      ? "Registrul financiar / cost confirmat pe etapa retur" +
          (returns.length ? ` · ${references(returns)}` : "")
      : "Nu există incident sau cost de retur înregistrat",
  );
  const other = input.ledger.filter(
    (r) =>
      r.type === "cost" &&
      !["packaging", "consumables", "packaging_consumables"].includes(r.category ?? ""),
  );
  // Unclassified costs could duplicate historical COGS. Make the uncertainty explicit and avoid subtracting them twice.
  const rows = [
    { label: "Venit net al comenzii", ...revenue },
    { label: "Transport facturat inițial clientului", ...shippingCharged },
    {
      label: "Reduceri aplicate (deja scăzute)",
      ...evidence(input.discount, "Comandă · discount_bani"),
    },
    { label: "Rambursări (deja scăzute)", ...evidence(input.refunded, "Comandă · refunded_bani") },
    { label: "Cost produse vândute", ...productCost },
    { label: "Consumabile și ambalaj", ...packaging },
    { label: "Comisioane", ...fees },
    { label: "Cost curier (dus / servicii asociate)", ...transport },
    { label: "Cost retur/refuz", ...returnCost },
  ];
  if (other.length)
    rows.push({
      label: "Costuri neclasificate (neincluse în subtotal)",
      ...evidence(sum(other), "Registrul financiar · " + references(other), true),
    });
  const reconciliation = input.ledger.filter(
    (r) => r.type === "adjustment" && r.source === "courier_cod_variance",
  );
  if (reconciliation.length)
    rows.push({
      label: "Alte costuri de operare · diferență de reconciliat",
      ...evidence(
        -sum(reconciliation),
        "Diferență de ramburs față de factura comenzii (semn pozitiv = surplus). În așteptarea reconciliării; exclusă din marjă · " +
          references(reconciliation),
        true,
      ),
    });
  const costs = [productCost, packaging, fees, transport, returnCost];
  const complete =
    costs.every((c) => c.state === "confirmed") &&
    other.length === 0 &&
    reconciliation.length === 0;
  return {
    id: input.id,
    number: input.number,
    channel: input.channel,
    currency: input.currency,
    sold,
    rows,
    complete,
    partial: revenue.amount! - costs.reduce((n, c) => n + (c.amount ?? 0), 0),
    unclassified: other.length,
    sku: products.length && new Set(products.map((l) => l.sku)).size === 1 ? products[0].sku : null,
  };
}
export type OrderMargin = ReturnType<typeof calculateOrderMargin>;
