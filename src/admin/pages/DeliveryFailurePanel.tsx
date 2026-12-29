import { useWorkspaceActive } from "@/admin/workspace-activity";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  getDeliveryFailures,
  reportDeliveryFailure,
  saveDeliveryFailure,
} from "@/lib/delivery-invoice.functions";

const inputClass =
  "min-h-10 w-full rounded-lg border border-slate-600 bg-[#0d1727] px-2 text-sm text-white";
const money = (bani: number) =>
  new Intl.NumberFormat("ro-RO", { style: "currency", currency: "RON" }).format(bani / 100);
const reasonLabels: Record<string, string> = {
  refused: "Refuzat la primire",
  uncollected: "Neridicat din locker",
  returned_before_delivery: "Retur înainte de livrare",
};
type Incident = Awaited<ReturnType<typeof getDeliveryFailures>>["rows"][number];

function IncidentForm({ row }: { row: Incident }) {
  const save = useServerFn(saveDeliveryFailure);
  const client = useQueryClient();
  const [outbound, setOutbound] = useState(
    row.outbound_cost_bani == null ? "" : String(row.outbound_cost_bani / 100),
  );
  const [returned, setReturned] = useState(
    row.return_cost_bani == null ? "" : String(row.return_cost_bani / 100),
  );
  const [reference, setReference] = useState(row.cost_reference ?? "");
  const [received, setReceived] = useState(Boolean(row.received_at));
  const [restock, setRestock] = useState(false);
  const mutation = useMutation({
    mutationFn: (approve: boolean) =>
      save({
        data: {
          orderId: row.order_id,
          approve,
          received,
          restock,
          outboundCostBani: outbound === "" ? null : Math.round(Number(outbound) * 100),
          returnCostBani: returned === "" ? null : Math.round(Number(returned) * 100),
          costReference: reference,
        },
      }),
    onSuccess: () => {
      toast.success("Incidentul a fost actualizat.");
      void client.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Nu s-a putut salva incidentul."),
  });
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate(false);
      }}
    >
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-slate-300">
          Transport dus (lei)
          <input
            type="number"
            min="0"
            max="10000"
            step="0.01"
            value={outbound}
            onChange={(e) => setOutbound(e.target.value)}
            placeholder="Necunoscut"
            className={inputClass}
          />
        </label>
        <label className="text-xs text-slate-300">
          Transport retur (lei)
          <input
            type="number"
            min="0"
            max="10000"
            step="0.01"
            value={returned}
            onChange={(e) => setReturned(e.target.value)}
            placeholder="Necunoscut"
            className={inputClass}
          />
        </label>
      </div>
      <label className="block text-xs text-slate-300">
        Referință factură curier / decont
        <input
          value={reference}
          onChange={(e) => setReference(e.target.value)}
          maxLength={200}
          className={inputClass}
          placeholder="AWB sau document confirmat"
        />
      </label>
      <label className="flex items-center gap-2 text-xs text-slate-300">
        <input
          type="checkbox"
          checked={received}
          disabled={Boolean(row.received_at)}
          onChange={(e) => setReceived(e.target.checked)}
        />{" "}
        Am primit fizic coletul în atelier
      </label>
      {received &&
        !row.stock_reconciled_at &&
        row.status !== "historical" &&
        row.channel_id === "channel_website" && (
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={restock}
              onChange={(e) => setRestock(e.target.checked)}
            />{" "}
            Produsele standard sunt verificate și pot reveni în stoc
          </label>
        )}
      {row.stock_reconciled_at && <p className="text-xs text-emerald-300">Stoc reconciliat.</p>}
      {row.has_invoice === 1 && (
        <p className="text-xs text-amber-200">
          Există factură emisă. Verifică storno și încasarea în Oblio.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          disabled={mutation.isPending}
          className="rounded-lg border border-slate-500 px-3 py-2 text-xs text-white"
        >
          Salvează detaliile
        </button>
        {row.status === "pending" && (
          <button
            type="button"
            disabled={mutation.isPending}
            className="rounded-lg bg-amber-200 px-3 py-2 text-xs font-semibold text-slate-900"
            onClick={() => {
              if (window.confirm(`Aprobi închiderea comenzii ${row.order_number}?`))
                mutation.mutate(true);
            }}
          >
            Aprobă închiderea
          </button>
        )}
      </div>
    </form>
  );
}

export default function DeliveryFailurePanel({ orderId }: { orderId?: string }) {
  const load = useServerFn(getDeliveryFailures);
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const queryActive = useWorkspaceActive();
  const query = useQuery({
    enabled: queryActive,
    queryKey: ["admin", "delivery-failures", days, orderId],
    queryFn: () => load({ data: { days, orderId } }),
    staleTime: 15_000,
  });
  if (query.isError)
    return (
      <p role="alert" className="text-sm text-rose-200">
        Incidentele nu au putut fi încărcate.{" "}
        <button onClick={() => void query.refetch()} className="underline">
          Reîncearcă
        </button>
      </p>
    );
  if (!query.data)
    return <p className="text-xs text-slate-400">Se încarcă incidentele de livrare…</p>;
  const { summary, rows } = query.data;
  const visible = orderId ? rows.filter((row) => row.order_id === orderId) : rows;
  if (orderId && !visible.length) return null;
  return (
    <section className="glass-card space-y-3 rounded-xl p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-white">Colete refuzate și neridicate</h2>
        {!orderId && (
          <select
            aria-label="Interval incidente de livrare"
            value={days}
            className="rounded-lg border border-slate-600 bg-[#0d1727] p-2 text-sm text-white"
            onChange={(e) => setDays(Number(e.target.value) as 7 | 30 | 90)}
          >
            <option value={7}>7 zile</option>
            <option value={30}>30 zile</option>
            <option value={90}>90 zile</option>
          </select>
        )}
      </div>
      {!orderId && (
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ["Incidente", summary.count ?? 0],
            ["Așteaptă aprobare", summary.pending ?? 0],
            ["Cost dus confirmat", money(summary.outboundBani ?? 0)],
            ["Cost retur confirmat", money(summary.returnBani ?? 0)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg bg-[#0d1727] p-2">
              <dt className="text-xs text-slate-400">{label}</dt>
              <dd className="text-sm font-semibold text-white">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {!orderId && (
        <p className="text-xs text-slate-300">
          Refuzate: {summary.refused ?? 0} · Neridicate: {summary.uncollected ?? 0} · Pierdere
          logistică cunoscută: {money((summary.outboundBani ?? 0) + (summary.returnBani ?? 0))} ·{" "}
          {summary.missingCosts ?? 0} incidente cu costuri incomplete. Sumele necunoscute nu sunt
          estimate.
        </p>
      )}
      {visible.map((row) => (
        <details
          key={row.order_id}
          open={orderId ? true : undefined}
          className="rounded-lg border border-slate-700 p-3"
        >
          <summary className="cursor-pointer text-sm text-white">
            {row.order_number} · {reasonLabels[row.reason] ?? row.reason} ·{" "}
            <span className={row.status === "pending" ? "text-amber-200" : "text-emerald-300"}>
              {row.status === "pending"
                ? "Așteaptă aprobare"
                : row.status === "historical"
                  ? "Închisă anterior"
                  : "Închidere aprobată"}
            </span>
            <span className="block text-xs text-slate-400">
              {row.awb ? `AWB ${row.awb} · ` : ""}
              {new Date(row.detected_at).toLocaleString("ro-RO")}
            </span>
          </summary>
          <div className="mt-3">
            <IncidentForm
              key={`${row.order_id}:${row.status}:${row.received_at}:${row.stock_reconciled_at}`}
              row={row}
            />
          </div>
        </details>
      ))}
      {!visible.length && (
        <p className="text-xs text-slate-400">Niciun incident înregistrat în interval.</p>
      )}
    </section>
  );
}

export function ManualFailureAction({ orderId }: { orderId: string }) {
  const report = useServerFn(reportDeliveryFailure);
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: (reason: "refused" | "uncollected") => report({ data: { orderId, reason } }),
    onSuccess: () => {
      toast.success("Incident în așteptarea aprobării.");
      void client.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (e) =>
      toast.error(e instanceof Error ? e.message : "Nu s-a putut înregistra incidentul."),
  });
  return (
    <details className="mt-2 rounded-lg border border-slate-700 p-2">
      <summary className="cursor-pointer text-xs text-amber-200">
        Raportează un colet refuzat sau neridicat
      </summary>
      <div className="mt-2 flex flex-wrap gap-2">
        {(
          [
            ["refused", "Refuzat"],
            ["uncollected", "Neridicat"],
          ] as const
        ).map(([reason, label]) => (
          <button
            type="button"
            key={reason}
            disabled={mutation.isPending}
            className="rounded border border-amber-400/40 px-2 py-2 text-xs text-amber-200"
            onClick={() => {
              if (window.confirm("Confirmi statusul verificat la curier?")) mutation.mutate(reason);
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </details>
  );
}
