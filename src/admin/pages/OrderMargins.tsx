import { useWorkspaceActive } from "@/admin/workspace-activity";
import { useContext } from "react";
import { AdminAccessContext } from "@/admin/access-context";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { getOrderMargin, getChannelMargins } from "@/lib/order-margin.functions";
import type { AnalyticsDays } from "@/lib/analytics-report";
const money = (n: number | null, currency: string) =>
  n === null ? "—" : (n / 100).toLocaleString("ro-RO", { style: "currency", currency });
const labels = { website: "Site", emag: "eMAG", trendyol: "Trendyol" };
const states = { confirmed: "Confirmat", estimated: "Estimat / parțial", missing: "Lipsă" };
export function OrderMarginPanel({ id }: { id: string }) {
  const access = useContext(AdminAccessContext);
  const canRead = access.includes("orders.read") && access.includes("dashboard.read");
  const fn = useServerFn(getOrderMargin);
  const q = useQuery({
    queryKey: ["admin", "order-margin", id],
    enabled: canRead,
    queryFn: () => fn({ data: { id } }),
  });
  const d = q.data;
  if (!canRead) return null;
  return (
    <section className="rounded-xl border border-slate-700 p-3 space-y-3 text-slate-200">
      <h3 className="font-semibold text-white">Marjă operațională</h3>
      {q.isPending ? (
        <p>Se calculează…</p>
      ) : q.isError || !d ? (
        <p>Valori indisponibile.</p>
      ) : (
        <>
          <dl className="space-y-2">
            {d.rows.map((r) => (
              <div
                key={r.label}
                className="grid grid-cols-[1fr_auto] gap-1 border-b border-slate-800 pb-2 text-xs"
              >
                <dt>
                  {r.label}
                  <span className="block text-slate-400">{r.source}</span>
                </dt>
                <dd className="text-right text-white">
                  {money(r.amount, d.currency)}
                  <span className="block text-slate-400">{states[r.state]}</span>
                </dd>
              </div>
            ))}
          </dl>
          <p className="font-semibold">
            {d.complete ? "Marjă disponibilă" : "Subtotal parțial"} · {money(d.partial, d.currency)}
          </p>
          {!d.complete && (
            <p className="text-xs text-amber-200">
              Date incomplete. Costurile fără dovadă nu sunt considerate zero.
              {d.unclassified > 0
                ? " Există costuri neclasificate, neincluse pentru a evita dublarea."
                : ""}
            </p>
          )}
        </>
      )}
    </section>
  );
}
export function ChannelMarginPanel({ days, currency }: { days: AnalyticsDays; currency: string }) {
  const fn = useServerFn(getChannelMargins);
  const qActive = useWorkspaceActive();
  const q = useQuery({
    enabled: qActive,
    queryKey: ["admin", "channel-margin", days, currency],
    queryFn: () => fn({ data: { days, currency } }),
  });
  const d = q.data;
  if (!d)
    return (
      <section className="glass-card p-4 rounded-xl">
        Marjă pe canal · {q.isPending ? "Se calculează…" : "Date indisponibile"}
      </section>
    );
  const skus = [...new Set(d.orders.flatMap((o) => (o.sku ? [o.sku] : [])))].filter(
    (s) => new Set(d.orders.filter((o) => o.sku === s).map((o) => o.channel)).size > 1,
  );
  return (
    <section className="glass-card rounded-xl p-4 space-y-3">
      <h2 className="font-semibold text-white">Marjă operațională pe canal</h2>
      <p className="text-sm text-slate-400">
        Cohortă după data comenzii, moneda selectată. Costurile confirmate pentru comenzi
        anulate/refuzate sunt păstrate.
      </p>
      <div className="grid gap-2 sm:grid-cols-3">
        {d.channels.map((c) => (
          <article
            key={c.channel}
            className="rounded border border-slate-700 p-3 text-sm space-y-1"
          >
            <strong>{labels[c.channel as keyof typeof labels]}</strong>
            <p>
              {c.orders} comenzi · {c.sales} vânzări
            </p>
            <p>Marjă completă · {money(c.confirmed, currency)}</p>
            <p>Subtotal disponibil · {money(c.partial, currency)}</p>
            <p className="text-amber-200">{c.incomplete} cu date incomplete</p>
          </article>
        ))}
      </div>
      <details>
        <summary>Comenzi și surse</summary>
        <ul className="space-y-1 mt-2">
          {d.orders.map((o) => (
            <li key={o.id}>
              <Link to="/admin/orders" search={{ orderId: o.id }} className="underline">
                {o.number}
              </Link>{" "}
              · {labels[o.channel as keyof typeof labels]} · {money(o.partial, o.currency)}{" "}
              {o.complete ? "" : "(parțial)"}
            </li>
          ))}
        </ul>
      </details>
      {skus.length > 0 && (
        <details>
          <summary>Compară SKU între canale (comenzi cu un singur SKU)</summary>
          {skus.map((s) => (
            <div key={s} className="my-2">
              <strong>{s}</strong>
              {d.channels.map((c) => {
                const rows = d.orders.filter((o) => o.sku === s && o.channel === c.channel);
                return rows.length ? (
                  <p key={c.channel}>
                    {labels[c.channel as keyof typeof labels]} · {rows.length} comenzi ·{" "}
                    {money(
                      rows.reduce((n, o) => n + o.partial, 0),
                      currency,
                    )}{" "}
                    {rows.some((o) => !o.complete) ? "(parțial)" : ""}
                  </p>
                ) : null;
              })}
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
