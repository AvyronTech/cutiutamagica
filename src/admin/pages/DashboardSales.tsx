import { ArrowUpRight, Clock3, AlertTriangle } from "lucide-react";
import { AdminLink } from "@/admin/access";
import type {
  AdminDashboardData,
  AdminOrderStatus,
  AdminChannelMetric,
} from "@/lib/admin-contracts";
import { formatCount, formatMoney } from "@/lib/analytics-report";
import { orderMoment } from "@/admin/order-insights";

const statusStyle: Record<AdminOrderStatus, string> = {
  Nouă: "text-violet-200",
  Procesare: "text-amber-200",
  Expediată: "text-sky-200",
  Livrată: "text-emerald-300",
  Returnată: "text-orange-300",
  Anulată: "text-rose-300",
};
const palette: Record<string, string> = {
  website: "#b9a2ff",
  trendyol: "#ffb478",
  emag: "#62daf5",
  vinted: "#5de1b8",
  olx: "#92d882",
  okazii: "#f9a8d4",
  google_merchant: "#93b5ff",
};
const color = (code: string) => palette[code] ?? "#a5b2ca";
const modes: Record<string, string> = {
  direct: "Comenzile intră direct în magazin",
  local_collector: "Import de pe Mac",
  scheduled: "Import automat",
  paused: "Import automat oprit",
};
const share = (n: number, total: number) =>
  total ? (n / total).toLocaleString("ro-RO", { style: "percent", maximumFractionDigits: 1 }) : "—";
const panel = "glass-card min-w-0 rounded-2xl p-4 sm:p-5";
const action =
  "inline-flex items-center gap-1 text-xs font-medium text-violet-200 hover:text-white";
const heading = "flex flex-wrap items-center justify-between gap-2";
function ChannelBreakdown({ channels }: { channels: AdminChannelMetric[] }) {
  const selling = channels.filter((c) => c.ordersCount > 0);
  const total = selling.reduce((sum, c) => sum + c.validOrdersCount, 0);
  const direct = selling.find((c) => c.code === "website")?.validOrdersCount ?? 0;
  let offset = 0;
  const segments = selling
    .filter((c) => c.validOrdersCount > 0)
    .map((c) => {
      const start = offset;
      offset += c.validOrdersCount;
      return color(c.code) + " " + (100 * start) / total + "% " + (100 * offset) / total + "%";
    });
  const issues = channels.filter((c) => c.syncError || c.openSyncFailures > 0);
  return (
    <section className={panel}>
      <div className={heading}>
        <h2 className="text-lg font-semibold text-white">Canale de vânzare</h2>
        <AdminLink to="/admin/platforms" className={action}>
          Administrează <ArrowUpRight size={14} />
        </AdminLink>
      </div>
      <p className="mt-1 text-xs text-slate-400">Distribuția comenzilor valide · Tot istoricul</p>
      {total > 0 ? (
        <div className="my-5 flex flex-wrap items-center justify-center gap-5 rounded-xl border border-white/5 bg-[#0b1424]/50 px-3 py-5 sm:gap-8">
          <div
            className="grid size-32 shrink-0 place-items-center rounded-full p-3"
            style={{ background: "conic-gradient(" + segments.join(",") + ")" }}
          >
            <div className="grid size-full content-center rounded-full bg-[#101a2b] text-center">
              <strong className="text-2xl font-semibold tabular-nums text-white">
                {formatCount(total)}
              </strong>
              <span className="text-[11px] text-slate-300">Comenzi Valide</span>
            </div>
          </div>
          <dl className="grid gap-3 text-xs text-slate-300">
            {(
              [
                ["Magazin propriu", direct],
                ["Alte canale", total - direct],
              ] as const
            ).map(([label, count]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className="mt-0.5 flex items-baseline gap-2 tabular-nums">
                  <strong className="text-xl font-semibold text-white">
                    {share(count, total)}
                  </strong>
                  <span>
                    {count} {count === 1 ? "comandă" : "comenzi"}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ) : (
        <p className="my-6 text-sm text-slate-300">Nu există comenzi valide în istoric.</p>
      )}
      {selling.length > 0 && (
        <table className="mt-4 w-full table-fixed text-left text-xs tabular-nums text-slate-200">
          <thead className="text-[11px] text-slate-400">
            <tr>
              <th scope="col" className="font-medium">
                Canal
              </th>
              <th scope="col" className="w-20 text-right font-medium sm:w-24">
                Comenzi Valide
              </th>
              <th scope="col" className="w-16 text-right font-medium">
                Pondere
              </th>
            </tr>
          </thead>
          <tbody>
            {selling.map((c) => (
              <tr key={c.id} className="border-b border-white/10 last:border-b-0">
                <th scope="row" className="py-4 pr-1 font-medium">
                  <span className="flex items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ background: color(c.code) }}
                    />
                    {c.name}
                  </span>
                </th>
                <td className="text-right text-sm font-semibold text-white">
                  {formatCount(c.validOrdersCount)}
                </td>
                <td className="text-right">{share(c.validOrdersCount, total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {issues.length > 0 && (
        <p className="mt-3 flex items-center gap-2 text-xs text-amber-200">
          <AlertTriangle size={15} />
          Verifică sincronizarea pentru {issues.map((c) => c.name).join(", ")}.
        </p>
      )}
      {channels.length > 0 && (
        <details className="mt-4 border-t border-white/10 pt-4 text-xs text-slate-300">
          <summary className="cursor-pointer font-medium text-violet-200">
            Sincronizarea canalelor
          </summary>
          <ul className="mt-3 space-y-3">
            {channels.map((c) => (
              <li key={c.id} className="break-words leading-5">
                <strong className="font-semibold text-white">{c.name}</strong>
                {!c.ordersCount && " · Fără comenzi"}
                {c.syncMode && <p>{modes[c.syncMode]}</p>}
                {c.lastSyncAt && <p>Ultima sincronizare · {orderMoment(c.lastSyncAt)}</p>}
                {c.syncError && <p className="text-amber-200">{c.syncError}</p>}
                {c.openSyncFailures > 0 && (
                  <p className="text-amber-200">Erori nerezolvate · {c.openSyncFailures}</p>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

import { useAdminPreferences } from "@/admin/admin-preferences";
export default function DashboardSales({
  data,
  isLoading,
}: {
  data?: AdminDashboardData;
  isLoading: boolean;
}) {
  const { recent } = useAdminPreferences();
  if (!data)
    return (
      <p role="status" className="py-6 text-center text-sm text-slate-300">
        {isLoading ? "Se încarcă vânzările…" : "Datele despre vânzări nu sunt disponibile."}
      </p>
    );
  return (
    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.22fr)_minmax(0,1fr)]">
      <section className={panel}>
        <div className={heading}>
          <h2 className="text-lg font-semibold text-white">Comenzi recente</h2>
          <AdminLink to="/admin/orders" className={action}>
            Vezi toate ({formatCount(data.stats.ordersTotal)}) <ArrowUpRight size={14} />
          </AdminLink>
        </div>
        <p className="mt-1 text-xs text-slate-400">Toate canalele · Ora României</p>
        <div className="mt-2 divide-y divide-white/10">
          {data.recentOrders.slice(0, recent).map((order) => (
            <AdminLink
              key={order.id}
              to="/admin/orders"
              orderId={order.id}
              className="group -mx-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 rounded-lg px-2 py-3 transition-colors hover:bg-white/5"
            >
              <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                <strong className="truncate text-sm font-semibold text-white group-hover:text-violet-200">
                  {order.customer}
                </strong>
                <span
                  className="text-[11px] font-medium"
                  style={{ color: color(order.channelCode) }}
                >
                  {order.platform}
                </span>
              </span>
              <span className="text-right text-sm font-semibold tabular-nums text-white">
                {formatMoney(order.total, order.currency)}
              </span>
              <span className="truncate text-xs text-slate-400" title={order.products}>
                {order.orderNumber} · {order.products}
              </span>
              <span
                className={
                  "inline-flex items-center justify-end gap-1.5 text-xs " +
                  statusStyle[order.status]
                }
              >
                <span className="size-1.5 rounded-full bg-current" />
                {order.status}
              </span>
              <time
                dateTime={order.placedAt}
                className="col-span-2 inline-flex items-center gap-1.5 text-xs tabular-nums text-slate-300"
              >
                <Clock3 size={12} aria-hidden="true" />
                {orderMoment(order.placedAt)}
              </time>
            </AdminLink>
          ))}
          {!data.recentOrders.length && (
            <p className="py-10 text-center text-sm text-slate-400">
              Nu există încă nicio comandă.
            </p>
          )}
        </div>
      </section>
      <ChannelBreakdown channels={data.channels} />
    </div>
  );
}
