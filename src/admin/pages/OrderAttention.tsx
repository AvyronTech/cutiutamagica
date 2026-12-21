import { useContext, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AdminAccessContext } from "@/admin/access-context";
import { getAttentionSettings, saveAttentionSettings } from "@/lib/order-attention.functions";
import type { AttentionSettings, OrderAttention } from "@/lib/order-attention";
const labels = {
  dispatch_hours: "Expediere după plata online",
  invoice_hours: "Factură după livrare",
  cod_hours: "Decont ramburs după livrare",
};
const states = { processing: "În procesare", failed: "Eșuat", unconfirmed: "Neconfirmat" };
const reasons = { dispatch: "Expediere", invoice: "Facturare", cod: "Decont ramburs" };
export function AttentionReasons({ items }: { items: OrderAttention[] }) {
  return (
    <ul className="mt-2 space-y-1 text-xs text-amber-200">
      {items.map((item) => (
        <li key={item.kind}>
          <strong>
            {reasons[item.kind]} · {states[item.state]}
          </strong>
          <p>{item.evidence}</p>
          <p>
            Din {new Date(item.since).toLocaleString("ro-RO")} · Deschide fișa pentru verificare.
          </p>
        </li>
      ))}
    </ul>
  );
}
export function AttentionSettingsPanel() {
  const cache = useQueryClient();
  const can = useContext(AdminAccessContext).includes("team.write");
  const load = useServerFn(getAttentionSettings),
    save = useServerFn(saveAttentionSettings);
  const q = useQuery({ queryKey: ["admin", "attention-settings"], queryFn: () => load() });
  const [edit, setEdit] = useState<AttentionSettings | null>(null),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  const value = edit ?? q.data;
  if (!value) return <p>Pragurile nu au fost încărcate.</p>;
  return (
    <details className="rounded border border-slate-700 p-3 text-sm">
      <summary>Praguri operaționale (ore)</summary>
      <p className="my-2 text-slate-400">
        Câmp gol înseamnă fără termen aprobat. Erorile fiscale explicite rămân vizibile.
      </p>
      <div className="grid gap-2 sm:grid-cols-3">
        {(Object.keys(labels) as (keyof AttentionSettings)[]).map((key) => (
          <label key={key}>
            {labels[key]}
            <input
              aria-label={labels[key]}
              type="number"
              min="1"
              max="2160"
              disabled={!can || busy}
              value={value[key] ?? ""}
              onChange={(e) =>
                setEdit({ ...value, [key]: e.target.value === "" ? null : Number(e.target.value) })
              }
              className="block w-full rounded border border-slate-600 bg-slate-900 p-2"
            />
          </label>
        ))}
      </div>
      {can && (
        <button
          type="button"
          className="mt-2 underline"
          disabled={!edit || busy}
          onClick={async () => {
            if (!edit) return;
            setBusy(true);
            try {
              const result = await save({ data: edit });
              cache.setQueryData(["admin", "attention-settings"], result);
              setEdit(null);
              await cache.invalidateQueries({ queryKey: ["admin", "orders"] });
              setMsg("Praguri salvate.");
            } catch {
              setMsg("Verifică pragurile.");
            } finally {
              setBusy(false);
            }
          }}
        >
          Salvează pragurile
        </button>
      )}
      <p role="status">{msg}</p>
    </details>
  );
}
