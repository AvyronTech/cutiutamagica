import { useMemo, useState } from "react";
import { TrendPlot, type ActivityBucket } from "@/admin/OrderActivityPlot";
import {
  dashboardIntervals,
  useDashboardOrderTrend,
  type DashboardOrderSource,
} from "@/admin/use-dashboard-order-trend";
import { formatCount, formatMoney, type AnalyticsDays } from "@/lib/analytics-report";

type Metric = "orders" | "value";
type Trend = NonNullable<ReturnType<typeof useDashboardOrderTrend>["data"]>;
const selectStyle =
  "min-h-10 w-full rounded-lg border border-slate-600 bg-[#0d1727] px-2 text-sm text-slate-100 sm:w-auto";
function buildBuckets(trend: Trend, days: AnalyticsDays, currency: string) {
  const size = days === 90 ? 7 : 1;
  const buckets: ActivityBucket[] = [];
  const start = Date.parse(trend.period.from);
  const dayAt = (offset: number) =>
    new Date(start + offset * 86_400_000).toISOString().slice(0, 10);
  for (let offset = 0; offset < days; offset += size) {
    buckets.push({
      from: dayAt(offset),
      to: dayAt(Math.min(offset + size, days) - 1),
      orders: 0,
      value: 0,
    });
  }
  for (const row of trend.rows) {
    const day = (Date.parse(row.day) - start) / 86_400_000;
    const bucket = buckets[Math.floor(day / size)];
    if (!bucket) continue;
    bucket.orders += row.registered - row.cancelled;
    if (row.currency === currency) bucket.value += row.ordered;
  }
  return buckets;
}

export default function DashboardOrderTrend() {
  const [days, setDays] = useState<AnalyticsDays>(30);
  const [source, setSource] = useState<DashboardOrderSource>("all");
  const [metric, setMetric] = useState<Metric>("orders");
  const [currency, setCurrency] = useState("RON");
  const query = useDashboardOrderTrend(days, source);
  const currencies = [...new Set(query.data?.rows.map((row) => row.currency) ?? [])].sort();
  const selectedCurrency = currencies.includes(currency) ? currency : (currencies[0] ?? "RON");
  const buckets = useMemo(
    () => (query.data ? buildBuckets(query.data, days, selectedCurrency) : []),
    [query.data, days, selectedCurrency],
  );
  const summary = query.data?.rows.reduce(
    (total, row) => ({
      orders: total.orders + row.registered - row.cancelled,
      delivered: total.delivered + row.delivered,
      cancelled: total.cancelled + row.cancelled,
      returned: total.returned + row.returned,
      currencyOrders:
        total.currencyOrders +
        (row.currency === selectedCurrency ? row.registered - row.cancelled : 0),
      currencyValue: total.currencyValue + (row.currency === selectedCurrency ? row.ordered : 0),
    }),
    { orders: 0, delivered: 0, cancelled: 0, returned: 0, currencyOrders: 0, currencyValue: 0 },
  );
  const seriesId = `${days}-${source}-${metric}-${selectedCurrency}`;

  return (
    <section
      className="glass-card min-w-0 rounded-2xl p-3 sm:p-4"
      aria-label="Evoluția comenzilor"
      aria-busy={query.isFetching}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
        <h2 className="text-base font-semibold text-white">Evoluția comenzilor</h2>
        <div className="grid w-full grid-cols-[minmax(0,.8fr)_minmax(0,1.35fr)_minmax(0,1fr)] items-center gap-1.5 sm:flex sm:w-auto sm:flex-wrap">
          <select
            aria-label="Intervalul graficului"
            className={selectStyle}
            value={days}
            onChange={(event) => setDays(Number(event.target.value) as AnalyticsDays)}
          >
            {dashboardIntervals.map(({ days, label }) => (
              <option key={days} value={days}>
                {label}
              </option>
            ))}
          </select>
          <select
            aria-label="Sursa comenzilor"
            className={selectStyle}
            value={source}
            onChange={(event) => setSource(event.target.value as DashboardOrderSource)}
          >
            <option value="all">Toate sursele</option>
            <option value="website">Magazin online</option>
            <option value="marketplaces">Marketplace-uri</option>
          </select>
          <select
            aria-label="Indicatorul graficului"
            className={selectStyle}
            value={metric}
            onChange={(event) => setMetric(event.target.value as Metric)}
          >
            <option value="orders">Comenzi</option>
            <option value="value">Valoare</option>
          </select>
          {metric === "value" && currencies.length > 1 && (
            <select
              aria-label="Moneda graficului"
              className={selectStyle}
              value={selectedCurrency}
              onChange={(event) => setCurrency(event.target.value)}
            >
              {currencies.map((code) => (
                <option key={code}>{code}</option>
              ))}
            </select>
          )}
        </div>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {[
          ["Comenzi neanulate", summary?.orders],
          ["Livrate", summary?.delivered],
          ["Anulate", summary?.cancelled],
          ["Returnate", summary?.returned],
        ].map(([label, amount]) => (
          <div
            key={label}
            className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 rounded-lg border border-white/10 bg-white/[.035] px-2 py-1"
          >
            <dt className="order-2 text-[11px] leading-5 text-slate-300">{label}</dt>
            <dd className="text-base font-semibold tabular-nums text-white">
              {typeof amount === "number" ? formatCount(amount) : "—"}
            </dd>
          </div>
        ))}
      </dl>
      {query.isError && !query.data ? (
        <div
          role="alert"
          className="mt-3 flex min-h-28 flex-wrap items-center gap-2 text-sm text-rose-200"
        >
          Graficul nu a putut fi încărcat.
          <button type="button" className={selectStyle} onClick={() => void query.refetch()}>
            Reîncearcă
          </button>
        </div>
      ) : query.isPending ? (
        <div
          role="status"
          className="mt-3 grid min-h-28 place-items-center rounded-lg border border-white/10 text-xs text-slate-300"
        >
          Se încarcă comenzile…
        </div>
      ) : !query.data?.rows.length ? (
        <p
          role="status"
          className="mt-3 grid min-h-28 place-items-center rounded-lg border border-white/10 px-2 text-center text-xs text-slate-300"
        >
          Nicio comandă pentru intervalul și sursa selectate.
        </p>
      ) : (
        <TrendPlot key={seriesId} buckets={buckets} metric={metric} currency={selectedCurrency} />
      )}
      <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-[11px] text-slate-400">
        <p>
          {days === 90 ? "Pe intervale de 7 zile" : "Pe zile"} · UTC ·{" "}
          {metric === "value" ? `Valoare netă în ${selectedCurrency}` : "După data înregistrării"}
        </p>
        {summary && summary.currencyOrders > 0 && (
          <p>
            Medie netă / comandă{" "}
            <strong className="whitespace-nowrap font-medium tabular-nums text-slate-200">
              {formatMoney(summary.currencyValue / summary.currencyOrders, selectedCurrency)}
            </strong>
          </p>
        )}
      </div>
    </section>
  );
}
