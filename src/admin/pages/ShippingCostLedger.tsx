import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getAdminShippingCosts, saveAdminShippingCost } from "@/lib/shipping-costs.functions";
import { easyboxPack, shippingLegLabels, type ShippingCostInput } from "@/lib/shipping-costs";
import TransportCostList from "./TransportCostList";
const field =
  "w-full min-h-10 rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-white";
const money = (value: number, currency = "RON") =>
  new Intl.NumberFormat("ro-RO", { style: "currency", currency }).format(value / 100);

export default function ShippingCostLedger() {
  const load = useServerFn(getAdminShippingCosts);
  const save = useServerFn(saveAdminShippingCost);
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["admin", "shipping-costs"],
    queryFn: () => load(),
    staleTime: 30_000,
  });
  const [shipmentId, setShipmentId] = useState("shared");
  const selectedTransport = useRef<HTMLLabelElement>(null);
  const [edit, setEdit] = useState<ShippingCostInput | null>(null);
  const [packMode, setPackMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draftId, setDraftId] = useState(() => crypto.randomUUID());
  const shipment = query.data?.shipments.find((row) => row.id === shipmentId);
  const eligible = shipment?.route === "easybox_easybox" && shipment.status !== "cancelled";
  const allocated = eligible && packMode;
  const rows =
    query.data?.entries.filter(
      (row) =>
        row.details.shipmentId === (shipmentId === "shared" ? "" : shipmentId) ||
        (row.details.source === "delivery_failure" && row.order_id === shipment?.order_id),
    ) ?? [];
  return (
    <section
      className="glass-card space-y-3 rounded-xl p-3 sm:p-4"
      aria-label="Registrul costurilor de transport"
    >
      <h2 className="text-base font-semibold text-white">Costuri reale pe expediere</h2>
      <p className="text-xs text-slate-300">
        Înregistrează suma efectivă, inclusiv TVA, din factură, chitanță sau confirmarea
        furnizorului. Poți adăuga etape de preluare, predare, retur și alte servicii. Fiecare
        poziție are propria referință justificativă.
      </p>
      <aside className="space-y-2 rounded-xl border border-cyan-300/20 bg-cyan-300/5 p-3 text-xs leading-5 text-slate-300">
        <h3 className="font-semibold text-cyan-100">SAMEDAY · easybox → easybox</h3>
        <p className="text-sm text-white">
          {easyboxPack.size} expedieri × {money(easyboxPack.unitBani)} ={" "}
          {money(easyboxPack.size * easyboxPack.unitBani)}
        </p>
        <p>
          easybox → curier și curier → easybox se facturează separat. Introdu costul documentat
          pentru fiecare AWB. Tariful clientului nu stabilește costul expedierii.
        </p>
        {query.data?.packs.length ? (
          <details>
            <summary className="cursor-pointer text-cyan-200">Alocări pe pachet</summary>
            {query.data.packs.map((pack) => (
              <p
                key={pack.code}
                className="mt-2 flex flex-wrap justify-between gap-1 border-t border-cyan-300/15 pt-2"
              >
                <strong className="break-all">{pack.code}</strong>
                <span>
                  {pack.used} din {easyboxPack.size} alocate ·{" "}
                  {money(pack.used * easyboxPack.unitBani)}
                </span>
              </p>
            ))}
          </details>
        ) : query.data ? (
          <p>Nu există alocări confirmate în registru.</p>
        ) : null}
      </aside>
      {query.data?.totals.map((row) => (
        <p key={String(row.currency)} className="text-sm text-white">
          Cost net confirmat în registru · {money(Number(row.total_bani), String(row.currency))} ·{" "}
          {Number(row.positions)} poziții
        </p>
      ))}
      {query.isError && (
        <p role="alert" className="text-rose-200">
          Registrul nu a putut fi încărcat.{" "}
          <button onClick={() => query.refetch()} className="underline">
            Reîncearcă
          </button>
        </p>
      )}
      <TransportCostList
        onSelect={(id) => {
          setShipmentId(id);
          setPackMode(false);
          setEdit(null);
          setDraftId(crypto.randomUUID());
          selectedTransport.current?.scrollIntoView({ block: "start" });
        }}
      />
      <label ref={selectedTransport} className="block scroll-mt-4 text-xs text-slate-300">
        Expediere
        <select
          className={field}
          value={shipmentId}
          onChange={(event) => {
            setShipmentId(event.target.value);
            setPackMode(false);
            setEdit(null);
            setDraftId(crypto.randomUUID());
          }}
        >
          <option value="">Alege AWB-ul · ultimele 100 de expedieri</option>
          <option value="shared">Cost comun · abonament / document nealocat</option>
          {query.data?.shipments.map((row) => (
            <option key={String(row.id)} value={String(row.id)}>
              {String(row.order_number)} · {String(row.awb)} · {String(row.provider)}
            </option>
          ))}
        </select>
      </label>
      {(shipment || shipmentId === "shared") && (
        <>
          {shipment && (
            <p className="text-xs text-cyan-200">
              {eligible
                ? "easybox → easybox · eligibil pentru alocare din pachet după confirmare"
                : shipment.route === "courier_easybox"
                  ? "Curier → easybox · cost separat, fără alocare din pachet"
                  : "Tarif separat · fără alocare din pachet"}
            </p>
          )}
          {shipment && (
            <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3 text-slate-300">
              <div>
                <dt>Transport facturat clientului</dt>
                <dd className="mt-1 text-base text-white">
                  {money(Number(shipment.shipping_bani), String(shipment.currency))}
                </dd>
                <dd>Valoare pe comandă</dd>
              </div>
              <div>
                <dt>Costuri confirmate · acest AWB</dt>
                <dd className="mt-1 text-base text-white">
                  {shipment.confirmed_cost_bani != null
                    ? money(Number(shipment.confirmed_cost_bani))
                    : "De completat"}
                </dd>
                <dd>{Number(shipment.cost_count)} poziții justificative</dd>
              </div>
              {shipment.portal_displayed_bani != null && (
                <div>
                  <dt>Valoare afișată în portal</dt>
                  <dd>{money(Number(shipment.portal_displayed_bani))}</dd>
                  <dd className="text-amber-200">Verifică suma din documentul furnizorului</dd>
                </div>
              )}
              {shipment.provider_billed_bani != null && (
                <div>
                  <dt>Sumă comunicată la emiterea AWB</dt>
                  <dd>{money(Number(shipment.provider_billed_bani))}</dd>
                  <dd>Reconciliere cu factura furnizorului</dd>
                </div>
              )}
            </dl>
          )}
          <div className="space-y-2">
            {rows.map((row) => (
              <article
                key={String(row.id)}
                className="rounded-lg border border-white/10 p-3 text-xs text-slate-300"
              >
                <div className="flex flex-wrap justify-between gap-2">
                  <strong className="text-white">
                    {row.direction === "credit" ? "Corecție −" : "Cost "}
                    {money(Number(row.amount_bani), String(row.currency))} ·{" "}
                    {row.details.service || shippingLegLabels[row.details.leg ?? "other"]}
                  </strong>
                  {row.details.source === "shipping_cost" && (
                    <button
                      className="min-h-8 px-2 text-cyan-200 underline"
                      onClick={() => {
                        setPackMode(Boolean(row.details.samedayPack));
                        setEdit({
                          ...row.details,
                          id: String(row.id),
                          version: row.details.version ?? 1,
                        } as ShippingCostInput);
                      }}
                    >
                      Corectează
                    </button>
                  )}
                </div>
                <p>
                  {String(row.external_id || "Referință lipsă")}{" "}
                  {row.details.documentLine && `· poziția ${row.details.documentLine}`} ·{" "}
                  {String(row.occurred_at).slice(0, 10)}
                </p>
                {row.details.samedayPack && (
                  <p className="break-all text-cyan-200">Pachet · {row.details.samedayPack}</p>
                )}
                {row.details.origin && (
                  <p>
                    {row.details.origin} → {row.details.destination}
                  </p>
                )}
                {row.details.note && <p>{row.details.note}</p>}
                {row.document_filename && (
                  <a
                    className="inline-flex min-h-8 items-center text-cyan-200 underline"
                    href={`/api/v1/admin/documents/${encodeURIComponent(String(row.document_id))}/content`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Deschide {String(row.document_filename)}
                  </a>
                )}
                {row.details.source === "delivery_failure" && (
                  <p>Gestionat în fișa incidentului de livrare.</p>
                )}
              </article>
            ))}
          </div>
          <details
            key={shipmentId + (edit?.id ?? draftId)}
            open={edit ? true : undefined}
            className="rounded-lg border border-white/10 p-3"
          >
            <summary className="cursor-pointer text-sm font-medium text-cyan-200">
              {edit ? "Corectează poziția" : "Adaugă un cost justificat"}
            </summary>
            <form
              className="mt-3 grid gap-3 sm:grid-cols-2"
              onSubmit={async (event) => {
                event.preventDefault();
                if (busy) return;
                const data = new FormData(event.currentTarget);
                const amount = String(data.get("amount")).replace(",", ".");
                if (!/^\d+(\.\d{1,2})?$/.test(amount)) {
                  toast.error("Introdu suma în lei, cu maximum două zecimale.");
                  return;
                }
                setBusy(true);
                try {
                  await save({
                    data: {
                      id: edit?.id ?? draftId,
                      version: edit?.version ?? 0,
                      shipmentId: shipmentId === "shared" ? "" : shipmentId,
                      ...(allocated ? { samedayPack: String(data.get("samedayPack") ?? "") } : {}),
                      supplier: String(data.get("supplier")),
                      service: String(data.get("service")),
                      leg: allocated
                        ? "outbound"
                        : (String(data.get("leg")) as ShippingCostInput["leg"]),
                      origin: String(data.get("origin")),
                      destination: String(data.get("destination")),
                      amountBani: Math.round(Number(amount) * 100),
                      direction: allocated
                        ? "debit"
                        : (String(data.get("direction")) as ShippingCostInput["direction"]),
                      documentReference: String(data.get("documentReference")),
                      documentLine: String(data.get("documentLine")),
                      documentId: String(data.get("documentId") || ""),
                      occurredOn: String(data.get("occurredOn")),
                      note: String(data.get("note") || ""),
                    },
                  });
                  setEdit(null);
                  setPackMode(false);
                  setDraftId(crypto.randomUUID());
                  await Promise.all([
                    client.invalidateQueries({ queryKey: ["admin", "shipping-costs"] }),
                    client.invalidateQueries({ queryKey: ["admin", "courier-activity"] }),
                    client.invalidateQueries({ queryKey: ["admin", "business-hub"] }),
                    client.invalidateQueries({ queryKey: ["admin", "analytics"] }),
                    client.invalidateQueries({ queryKey: ["admin", "dashboard"] }),
                  ]);
                  toast.success("Cost înregistrat în evidența financiară.");
                } catch (error) {
                  toast.error(
                    error instanceof Error ? error.message : "Costul nu a putut fi salvat.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              {eligible && (!edit || (edit.leg === "outbound" && edit.direction === "debit")) && (
                <div className="space-y-2 sm:col-span-2">
                  <label className="flex items-center gap-2 text-sm text-cyan-100">
                    <input
                      type="checkbox"
                      checked={allocated}
                      onChange={(event) => setPackMode(event.target.checked)}
                    />
                    Alocă o expediere din pachetul SAMEDAY
                  </label>
                  {allocated && (
                    <>
                      <label className="block text-xs text-slate-300">
                        Identificator unic al pachetului
                        <input
                          className={field}
                          name="samedayPack"
                          list="sameday-packs"
                          defaultValue={edit?.samedayPack}
                          placeholder="Ex. FACT123/LOT1"
                          minLength={2}
                          maxLength={80}
                          pattern="[a-zA-Z0-9][a-zA-Z0-9._\/\-]{1,79}"
                          required
                        />
                        <datalist id="sameday-packs">
                          {query.data?.packs
                            .filter((p) => p.used < easyboxPack.size)
                            .map((p) => (
                              <option key={p.code} value={p.code}>
                                {easyboxPack.size - p.used} disponibile în registru
                              </option>
                            ))}
                        </datalist>
                      </label>
                      <p className="text-xs text-slate-400">
                        Folosește același cod pentru cele cinci AWB-uri și o poziție distinctă
                        pentru fiecare. Nu înregistra din nou suma totală drept cost comun.
                      </p>
                    </>
                  )}
                </div>
              )}
              {(
                [
                  ["supplier", "Furnizor", 120],
                  ["service", "Serviciul exact / tipul transportului", 160],
                  ["origin", "Predare / origine", 200],
                  ["destination", "Ridicare / destinație", 200],
                  ["documentReference", "Factura / chitanța / confirmarea furnizorului", 160],
                  ["documentLine", "Poziția unică din document / alocare", 80],
                ] as const
              ).map(([name, label, max]) => (
                <label key={name} className="text-xs text-slate-300">
                  {label}
                  <input
                    className={field}
                    name={name}
                    maxLength={max}
                    minLength={name === "documentLine" ? 1 : 2}
                    key={name === "supplier" || name === "service" ? String(allocated) : name}
                    readOnly={allocated && (name === "supplier" || name === "service")}
                    defaultValue={
                      allocated && name === "supplier"
                        ? "SAMEDAY"
                        : allocated && name === "service"
                          ? "Pachet easybox → easybox"
                          : String(edit?.[name] ?? "")
                    }
                    required
                  />
                </label>
              ))}
              <label className="text-xs text-slate-300">
                Etapă
                <select
                  key={String(allocated)}
                  name="leg"
                  className={field}
                  disabled={allocated}
                  defaultValue={allocated ? "outbound" : (edit?.leg ?? "outbound")}
                >
                  {Object.entries(shippingLegLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-slate-300">
                Tip înregistrare
                <select
                  key={String(allocated)}
                  disabled={allocated}
                  name="direction"
                  className={field}
                  defaultValue={allocated ? "debit" : (edit?.direction ?? "debit")}
                >
                  <option value="debit">Cost</option>
                  <option value="credit">Reducere / storno furnizor</option>
                </select>
              </label>
              <label className="text-xs text-slate-300">
                Sumă totală cu TVA · RON
                <input
                  name="amount"
                  inputMode="decimal"
                  className={field}
                  key={String(allocated)}
                  readOnly={allocated}
                  defaultValue={
                    allocated
                      ? (easyboxPack.unitBani / 100).toFixed(2).replace(".", ",")
                      : edit
                        ? String(edit.amountBani / 100)
                        : ""
                  }
                  required
                />
              </label>
              <label className="text-xs text-slate-300">
                Data documentului
                <input
                  name="occurredOn"
                  type="date"
                  className={field}
                  defaultValue={edit?.occurredOn ?? ""}
                  required
                />
              </label>
              <label className="text-xs text-slate-300">
                Document justificativ din arhivă
                <select name="documentId" className={field} defaultValue={edit?.documentId ?? ""}>
                  <option value="">Referință verificată · fișier de asociat ulterior</option>
                  {query.data?.documents.map((row) => (
                    <option key={String(row.id)} value={String(row.id)}>
                      {String(row.filename)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-slate-300">
                Detalii / abonament / justificarea corecției
                <textarea
                  name="note"
                  className={field}
                  defaultValue={edit?.note ?? ""}
                  maxLength={1000}
                  rows={2}
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="min-h-10 rounded-lg bg-cyan-300 px-4 font-semibold text-slate-950 disabled:opacity-50"
              >
                {busy ? "Se salvează…" : "Confirmă și salvează costul"}
              </button>
              {edit && (
                <button
                  type="button"
                  className="text-slate-300"
                  onClick={() => {
                    setEdit(null);
                    setPackMode(false);
                  }}
                >
                  Renunță la corecție
                </button>
              )}
            </form>
          </details>
        </>
      )}
      <p className="text-xs text-slate-400">
        Registrul afișează ultimele 300 de poziții financiare. O sumă zero se introduce numai dacă
        este confirmată de document. Totalurile se actualizează la salvare.
      </p>
    </section>
  );
}
