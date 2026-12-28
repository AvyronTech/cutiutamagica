import { defaultReportDays } from "@/admin/admin-preferences";
import { useState } from "react";
import {
  BarChart3,
  ChartNoAxesCombined,
  CheckCheck,
  RotateCcw,
  ShoppingBag,
  Wallet,
  XCircle,
} from "lucide-react";
import {
  dashboardIntervals,
  useDashboardOrderTrend,
  type DashboardOrderSource,
} from "@/admin/use-dashboard-order-trend";
import { formatCount, formatMoney, type AnalyticsDays } from "@/lib/analytics-report";
import { rangeLabel, orderSeries, type Indicator } from "@/admin/order-insights";
import OrderTimeline from "./OrderTimeline";

const indicators = [
  { key: "orders", label: "Comenzi Valide", icon: ShoppingBag, color: "#b9a2ff" },
  { key: "value", label: "Valoare netă", icon: Wallet, color: "#62daf5" },
  { key: "delivered", label: "Livrate", icon: CheckCheck, color: "#59e3ba" },
  { key: "cancelled", label: "Anulate", icon: XCircle, color: "#fca5a5" },
  { key: "returned", label: "Returnate", icon: RotateCcw, color: "#f6c177" },
] as const;
const select =
  "min-h-10 max-w-full rounded-lg border border-slate-600/80 bg-[#101a2b] px-2.5 text-xs font-medium text-slate-100";
const group = "inline-flex items-center gap-0.5 rounded-xl border border-white/10 bg-[#0a1424] p-1";
const tab =
  "inline-flex min-h-8 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-1.5 sm:px-2.5 text-xs font-medium text-slate-400 transition-colors hover:text-white aria-pressed:bg-[#29374f] aria-pressed:text-white";
export default function DashboardOrderTrend() {
  const [days, setDays] = useState<AnalyticsDays>(defaultReportDays);
  const [source, setSource] = useState<DashboardOrderSource>("all");
  const [metric, setMetric] = useState<Indicator>("orders");
  const [currency, setCurrency] = useState("RON");
  const [cumulative, setCumulative] = useState(false);
  const [comparison, setComparison] = useState(true);
  const query = useDashboardOrderTrend(days, source);
  const data = query.data;
  const currencies = [
    ...new Set([...(data?.rows ?? []), ...(data?.previousRows ?? [])].map((row) => row.currency)),
  ].sort();
  const code = currencies.includes(currency) ? currency : (currencies[0] ?? "RON");
  const current = data && orderSeries(data.period.startDay, days, data.rows, code);
  const prior =
    data?.previousPeriod &&
    orderSeries(data.previousPeriod.startDay, days, data.previousRows, code);
  const hasPrior = data?.previousRows?.some((r) => r.currency === code);
  const compare = Boolean(comparison && hasPrior);
  const baseline = prior?.total[metric] ?? 0;
  const change =
    compare && baseline > 0 && current ? (current.total[metric] - baseline) / baseline : null;
  const active = indicators.find((i) => i.key === metric)!;
  const fmt = (n: number, key: Indicator) =>
    key === "value" ? formatMoney(n, code) : formatCount(n);
  return (
    <section
      className="glass-card min-w-0 rounded-2xl p-3 sm:p-5"
      aria-label="Evoluția comenzilor"
      aria-busy={query.isFetching}
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-white">Evoluția comenzilor</h2>
          <p className="mt-1 text-xs text-slate-400">
            {current
              ? rangeLabel(current)
              : query.isError
                ? "Interval indisponibil"
                : "Se încarcă intervalul…"}{" "}
            · UTC
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className={group} role="group" aria-label="Intervalul graficului">
            {dashboardIntervals.map((i) => (
              <button
                type="button"
                className={tab}
                key={i.days}
                aria-pressed={i.days === days}
                onClick={() => setDays(i.days)}
              >
                {i.days} zile
              </button>
            ))}
          </div>
          <select
            aria-label="Sursa comenzilor"
            className={select}
            value={source}
            onChange={(e) => setSource(e.target.value as DashboardOrderSource)}
          >
            <option value="all">Toate sursele</option>
            <option value="website">Magazin online</option>
            <option value="marketplaces">Marketplace-uri</option>
          </select>
          {currencies.length > 1 && (
            <select
              aria-label="Moneda comenzilor"
              className={select}
              value={code}
              onChange={(e) => setCurrency(e.target.value)}
            >
              {currencies.map((cur) => (
                <option key={cur}>{cur}</option>
              ))}
            </select>
          )}
        </div>
      </header>
      {query.isError && (
        <div role="alert" className="mt-4 flex flex-wrap items-center gap-2 text-sm text-rose-200">
          {data
            ? "Actualizarea a eșuat. Sunt afișate ultimele date disponibile."
            : "Graficul nu a putut fi încărcat."}
          <button type="button" className={select} onClick={() => void query.refetch()}>
            Reîncearcă
          </button>
        </div>
      )}
      {query.isPending ? (
        <div role="status" className="grid min-h-72 place-items-center text-sm text-slate-400">
          Se încarcă comenzile…
        </div>
      ) : (
        current &&
        prior && (
          <>
            <div
              role="group"
              aria-label="Indicatorul graficului"
              className="mt-4 grid grid-cols-6 gap-1.5 sm:gap-2 md:grid-cols-5"
            >
              {indicators.map(({ key, label, icon: Icon, color }) => {
                const amount = current.total[key],
                  previous = prior.total[key];
                return (
                  <button
                    type="button"
                    key={key}
                    aria-pressed={metric === key}
                    onClick={() => setMetric(key)}
                    className="col-span-2 min-w-0 rounded-xl border border-white/10 bg-[#0d1728]/60 p-2 text-left transition-colors max-md:[&:nth-child(-n+2)]:col-span-3 hover:bg-white/5 sm:p-3 md:col-span-1"
                    style={
                      metric === key
                        ? {
                            borderColor: color + "91",
                            background: "linear-gradient(115deg," + color + "20," + color + "08)",
                          }
                        : undefined
                    }
                  >
                    <span className="flex items-center gap-1 text-[11px] font-medium text-slate-200 min-[385px]:text-xs sm:gap-1.5">
                      <Icon
                        className="shrink-0 max-[375px]:hidden"
                        size={15}
                        style={{ color }}
                        aria-hidden="true"
                      />
                      {label}
                    </span>
                    <span className="mt-1 flex flex-wrap items-baseline gap-1 break-words text-xl sm:mt-2 sm:gap-1.5 font-semibold tracking-tight text-white tabular-nums sm:text-2xl">
                      {key === "value" ? (
                        <>
                          {amount.toLocaleString("ro-RO", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                          <span className="text-xs tracking-normal text-slate-300">{code}</span>
                        </>
                      ) : (
                        fmt(amount, key)
                      )}
                    </span>
                    {compare && (
                      <span className="mt-0.5 block text-[11px] tabular-nums text-slate-400 sm:mt-1">
                        Anterior {fmt(previous, key)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="my-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                <span className="flex items-center gap-2 font-semibold text-slate-100">
                  <span className="size-2.5 rounded-sm" style={{ background: active.color }} />
                  {active.label}
                  {metric === "value" ? " · " + code : ""}
                  {change !== null && (
                    <span
                      className="rounded-md bg-white/5 px-1.5 py-0.5 tabular-nums"
                      style={{ color: active.color }}
                      title="Variație față de perioada anterioară"
                    >
                      {change.toLocaleString("ro-RO", {
                        style: "percent",
                        maximumFractionDigits: 1,
                        signDisplay: "exceptZero",
                      })}
                    </span>
                  )}
                </span>
                {hasPrior ? (
                  <label className="flex cursor-pointer items-center gap-2 text-slate-300">
                    <input
                      className="size-3.5 accent-slate-400"
                      type="checkbox"
                      checked={comparison}
                      onChange={(e) => setComparison(e.target.checked)}
                    />
                    Compară cu {rangeLabel(prior)}
                  </label>
                ) : (
                  <span className="text-slate-400">Fără comenzi în perioada anterioară</span>
                )}
              </div>
              <div className={group} role="group" aria-label="Tipul graficului">
                <button
                  type="button"
                  className={tab}
                  aria-pressed={!cumulative}
                  onClick={() => setCumulative(false)}
                >
                  <BarChart3 size={14} />
                  Zilnic
                </button>
                <button
                  type="button"
                  className={tab}
                  aria-pressed={cumulative}
                  onClick={() => setCumulative(true)}
                >
                  <ChartNoAxesCombined size={14} />
                  Cumulat
                </button>
              </div>
            </div>
            {current.total.orders + current.total.cancelled === 0 && (
              <p role="status" className="mb-3 text-sm text-slate-300">
                Nicio comandă pentru intervalul și sursa selectate.
              </p>
            )}
            <OrderTimeline
              key={[days, source, metric, code, cumulative].join("-")}
              {...{ current, previous: prior, metric, currency: code, cumulative, compare }}
              color={active.color}
              label={active.label}
            />
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/10 pt-3 text-xs text-slate-400">
              <span>
                Medie pe comandă{" "}
                <strong className="ml-1 text-slate-100">
                  {current.average === null ? "—" : formatMoney(current.average, code)}
                </strong>
              </span>
              <span>
                Zile cu comenzi valide{" "}
                <strong className="ml-1 text-slate-100">
                  {current.activeDays} din {days}
                </strong>
              </span>
              <span>
                Rată de anulare{" "}
                <strong className="ml-1 text-slate-100">
                  {current.total.orders + current.total.cancelled
                    ? (
                        current.total.cancelled /
                        (current.total.orders + current.total.cancelled)
                      ).toLocaleString("ro-RO", { style: "percent", maximumFractionDigits: 1 })
                    : "—"}
                </strong>
              </span>
              <details className="basis-full text-xs leading-5">
                <summary className="w-fit cursor-pointer text-violet-200">
                  Cum se calculează indicatorii?
                </summary>
                <p className="mt-1 max-w-4xl">
                  Comenzile valide includ toate comenzile înregistrate, cu excepția celor anulate.
                  Ciornele și încercările de plată cu cardul rămase în așteptare fără plată sunt
                  excluse. Valoarea netă include transportul și scade rambursările. Livrările și
                  retururile reflectă starea actuală a comenzilor, grupate după data plasării.
                  Pentru comenzi recente, starea se mai poate schimba. Comparația se oprește la
                  aceeași oră UTC din ultima zi a fiecărei perioade.
                </p>
              </details>
            </div>
          </>
        )
      )}
    </section>
  );
}
