import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getDashboardOrderTrend } from "@/lib/analytics.functions";
import { formatDay, formatMoney, type AnalyticsDays } from "@/lib/analytics-report";
import { useWorkspaceActive } from "@/admin/workspace-activity";

const selectStyle =
  "min-h-8 max-w-full rounded-lg border border-slate-600 bg-[#0d1727] px-2 text-xs text-slate-200 focus-visible:outline-2 focus-visible:outline-amber-200";
export default function DashboardOrderTrend() {
  const fetchTrend = useServerFn(getDashboardOrderTrend);
  const active = useWorkspaceActive();
  const reduced = useReducedMotion();
  const [days, setDays] = useState<AnalyticsDays>(30);
  const [source, setSource] = useState<"all" | "website" | "marketplaces">("all");
  const [metric, setMetric] = useState<"orders" | "value">("orders");
  const [currency, setCurrency] = useState("RON");
  const [point, setPoint] = useState<number | null>(null);
  const query = useQuery({
    queryKey: ["admin", "order-trend", days, source],
    queryFn: () => fetchTrend({ data: { days, source } }),
    enabled: active,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  const currencies = [...new Set(query.data?.rows.map((r) => r.currency) ?? [])];
  const selectedCurrency = currencies.includes(currency) ? currency : (currencies[0] ?? "RON");
  const rows = useMemo(() => {
    if (!query.data) return [];
    const result = [];
    for (
      let day = new Date(query.data.period.from);
      day.toISOString().slice(0, 10) <= query.data.period.endDay;
      day.setUTCDate(day.getUTCDate() + 1)
    ) {
      const key = day.toISOString().slice(0, 10);
      const daily = query.data.rows.filter(
        (r) => r.day === key && (metric === "orders" || r.currency === selectedCurrency),
      );
      result.push({
        day: key,
        orders: daily.reduce((n, r) => n + r.registered - r.cancelled, 0),
        value: daily.reduce((n, r) => n + r.ordered, 0),
      });
    }
    return result;
  }, [query.data, metric, selectedCurrency]);
  const total = query.data?.rows.reduce((n, r) => n + r.registered - r.cancelled, 0) ?? 0;
  const delivered = query.data?.rows.reduce((n, r) => n + r.delivered, 0) ?? 0;
  const cancelled = query.data?.rows.reduce((n, r) => n + r.cancelled, 0) ?? 0;
  const values = rows.map((r) => (metric === "orders" ? r.orders : r.value));
  const maximum = Math.max(1, ...values);
  const coordinates = rows.map((r, i) => ({
    x: 10 + (i * 580) / Math.max(1, rows.length - 1),
    y: 98 - (values[i] * 82) / maximum,
  }));
  const path = coordinates.map((p, i) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" ");
  const focused = point == null ? null : rows[point];
  const display = (value: number) =>
    metric === "value" ? formatMoney(value, selectedCurrency) : `${value} comenzi`;
  return (
    <section
      className="glass-card min-w-0 rounded-2xl p-4 md:p-5"
      aria-label="Evoluția comenzilor"
      aria-busy={query.isFetching}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-white">Evoluția comenzilor</h2>
        <div className="flex flex-wrap gap-1.5">
          <select
            aria-label="Intervalul graficului"
            className={selectStyle}
            value={days}
            onChange={(e) => {
              setDays(Number(e.target.value) as AnalyticsDays);
              setPoint(null);
            }}
          >
            {[7, 30, 90].map((d) => (
              <option key={d} value={d}>
                {d} zile
              </option>
            ))}
          </select>
          <select
            aria-label="Sursa comenzilor"
            className={selectStyle}
            value={source}
            onChange={(e) => {
              setSource(e.target.value as typeof source);
              setPoint(null);
            }}
          >
            <option value="all">Toate sursele</option>
            <option value="website">Magazin online</option>
            <option value="marketplaces">Marketplace-uri</option>
          </select>
          <select
            aria-label="Indicatorul graficului"
            className={selectStyle}
            value={metric}
            onChange={(e) => {
              setMetric(e.target.value as typeof metric);
              setPoint(null);
            }}
          >
            <option value="orders">Comenzi</option>
            <option value="value">Valoare</option>
          </select>
          {metric === "value" && currencies.length > 1 && (
            <select
              aria-label="Moneda graficului"
              className={selectStyle}
              value={selectedCurrency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              {currencies.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          )}
        </div>
      </div>
      <div
        className="mt-3 grid grid-cols-3 gap-3 text-xs text-slate-400"
        role="status"
        aria-live="polite"
      >
        {[
          ["Comenzi neanulate", total],
          ["Livrate", delivered],
          ["Anulate / refuzate", cancelled],
        ].map(([label, value]) => (
          <div key={label}>
            <strong className="mr-2 text-lg font-semibold tabular-nums text-white">
              {query.data ? value : "—"}
            </strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
      {query.isError ? (
        <div className="mt-3 flex h-28 items-center gap-3 text-sm text-rose-200" role="alert">
          Graficul nu a putut fi încărcat.
          <button className={selectStyle} onClick={() => void query.refetch()}>
            Reîncearcă
          </button>
        </div>
      ) : (
        <div className="relative mt-2 h-28" data-dashboard-order-chart>
          {query.isPending ? (
            <div className="flex h-full items-center text-xs text-slate-400" role="status">
              Se încarcă comenzile…
            </div>
          ) : (
            <svg
              className="h-full w-full overflow-visible"
              viewBox="0 0 600 112"
              preserveAspectRatio="none"
              role="group"
              aria-label={`Comenzi pe zile · ${days} zile, UTC. Folosește Tab pentru valorile zilnice.`}
            >
              {[16, 57, 98].map((y) => (
                <line
                  key={y}
                  x1="10"
                  x2="590"
                  y1={y}
                  y2={y}
                  stroke="#334155"
                  strokeDasharray="3 5"
                />
              ))}
              <motion.path
                key={`${days}-${source}-${metric}-${selectedCurrency}`}
                d={path}
                fill="none"
                stroke="#eac28c"
                strokeWidth="2.5"
                vectorEffect="non-scaling-stroke"
                initial={reduced ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: reduced ? 0 : 0.65, ease: "easeOut" }}
              />
              {coordinates.map((p, i) => (
                <circle
                  key={rows[i].day}
                  cx={p.x}
                  cy={p.y}
                  r="5"
                  fill="transparent"
                  stroke={point === i ? "#eac28c" : "transparent"}
                  strokeWidth="2"
                  tabIndex={0}
                  role="img"
                  aria-label={`${formatDay(rows[i].day)}: ${display(values[i])}`}
                  onFocus={() => setPoint(i)}
                  onBlur={() => setPoint(null)}
                  onMouseEnter={() => setPoint(i)}
                  onMouseLeave={() => setPoint(null)}
                >
                  <title>
                    {formatDay(rows[i].day)} · {display(values[i])}
                  </title>
                </circle>
              ))}
            </svg>
          )}
        </div>
      )}
      <div className="mt-1 flex min-h-4 items-center justify-between gap-2 text-[10px] text-slate-400">
        <span>
          {focused
            ? `${formatDay(focused.day)} · ${display(metric === "orders" ? focused.orders : focused.value)}`
            : rows.length
              ? `${formatDay(rows[0].day)} — ${formatDay(rows[rows.length - 1].day)} · UTC`
              : "Fără date încărcate"}
        </span>
        <span>
          {query.data && !query.data.rows.length
            ? "Nicio comandă în interval."
            : metric === "value"
              ? "Include transportul; scade rambursările."
              : "Fără anulări și plăți card neconfirmate."}
        </span>
      </div>
    </section>
  );
}
