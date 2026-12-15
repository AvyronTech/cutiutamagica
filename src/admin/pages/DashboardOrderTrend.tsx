import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  dashboardIntervals,
  useDashboardOrderTrend,
  type DashboardOrderSource,
} from "@/admin/use-dashboard-order-trend";
import { formatCount, formatMoney, type AnalyticsDays } from "@/lib/analytics-report";

type Metric = "orders" | "value";
type Trend = NonNullable<ReturnType<typeof useDashboardOrderTrend>["data"]>;
type Bucket = { from: string; to: string; orders: number; value: number };

const selectStyle =
  "min-h-10 w-full rounded-lg border border-slate-600 bg-[#0d1727] px-2 text-sm text-slate-100 sm:w-auto";
const shortDate = new Intl.DateTimeFormat("ro-RO", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const compactNumber = new Intl.NumberFormat("ro-RO", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const formatShortDay = (day: string) => shortDate.format(new Date(`${day}T12:00:00Z`));
const formatBucket = ({ from, to }: Bucket) =>
  from === to ? formatShortDay(from) : `${formatShortDay(from)} – ${formatShortDay(to)}`;

function buildBuckets(trend: Trend, days: AnalyticsDays, currency: string) {
  const size = days === 90 ? 7 : 1;
  const buckets: Bucket[] = [];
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

function TrendPlot({
  buckets,
  metric,
  currency,
}: {
  buckets: Bucket[];
  metric: Metric;
  currency: string;
}) {
  const gradient = useId();
  const reveal = useId();
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const values = buckets.map((bucket) => bucket[metric]);
  const last = buckets.length - 1;
  const latest = values.reduce((latest, value, index) => (value > 0 ? index : latest), -1);
  const focused = picked ?? (latest < 0 ? last : latest);
  const active = hovered ?? focused;
  const top = Math.max(2, Math.ceil(Math.max(...values) / 2) * 2);
  const points = values.map((value, i) => ({
    x: (100 * (i + 0.5)) / buckets.length,
    y: 94 - (88 * value) / top,
  }));
  const path = points.map(({ x, y }, i) => `${i === 0 ? "M" : "L"}${x},${y}`).join(" ");
  const area = `${path} L${points[last].x},94 H${points[0].x} Z`;
  const display = (value: number) =>
    metric === "value"
      ? formatMoney(value, currency)
      : `${formatCount(value)} ${value === 1 ? "comandă" : "comenzi"}`;
  const pick = (index: number) => {
    setHovered(null);
    setPicked(Math.max(0, Math.min(last, index)));
  };
  const handlePointKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const target = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      Home: 0,
      End: last,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(last, target));
    pick(next);
    buttons.current[next]?.focus();
  };
  const stepStyle =
    "grid size-9 shrink-0 place-items-center rounded-lg border border-white/15 bg-white/[.04] text-slate-200 enabled:hover:bg-white/10 disabled:opacity-40";

  return (
    <div className="mt-2.5">
      <div className="flex items-stretch gap-1.5" data-dashboard-order-chart>
        <div
          aria-hidden="true"
          className="flex shrink-0 flex-col justify-between pb-[5px] pt-[3px] text-right text-[11px] tabular-nums text-slate-400"
        >
          {[top, top / 2, 0].map((value) => (
            <span key={value}>{compactNumber.format(value)}</span>
          ))}
        </div>
        <div
          className="relative h-28 min-w-0 flex-1 overflow-hidden rounded-lg border border-white/10 bg-[#0b1525] sm:h-32"
          onPointerLeave={() => setHovered(null)}
        >
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <clipPath id={reveal}>
                <rect className="admin-order-trend-reveal" width="100" height="100" />
              </clipPath>
              <linearGradient id={gradient} x2="0" y2="100%">
                <stop offset="0" stopColor="#e9b86f" stopOpacity=".32" />
                <stop offset="1" stopColor="#e9b86f" stopOpacity=".02" />
              </linearGradient>
            </defs>
            {[6, 50, 94].map((y) => (
              <path
                key={y}
                d={`M0,${y} H100`}
                stroke="#334155"
                strokeWidth="1"
                strokeDasharray="3 5"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <g clipPath={`url(#${reveal})`}>
              <path d={area} fill={`url(#${gradient})`} />
              <path
                d={path}
                fill="none"
                stroke="#f4ce98"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </g>
            <path
              d={`M${points[active].x},6 V94`}
              stroke="#f4ce98"
              strokeOpacity=".65"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0b1525] bg-[#f4ce98] ring-1 ring-amber-200/50"
            style={{ left: `${points[active].x}%`, top: `${points[active].y}%` }}
          />
          <div
            className="absolute inset-0 grid"
            style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}
          >
            {buckets.map((bucket, index) => (
              <button
                key={bucket.from}
                ref={(element) => {
                  buttons.current[index] = element;
                }}
                type="button"
                aria-label={`${formatBucket(bucket)} · ${display(values[index])}`}
                aria-pressed={focused === index}
                tabIndex={focused === index ? 0 : -1}
                className="min-w-0 cursor-pointer bg-transparent focus-visible:outline-offset-[-2px]"
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse") setHovered(index);
                }}
                onKeyDown={(event) => handlePointKey(event, index)}
                onClick={() => pick(index)}
              />
            ))}
          </div>
        </div>
      </div>
      <div
        aria-hidden="true"
        className="mt-1 flex justify-between gap-2 pl-6 text-[11px] text-slate-400"
      >
        <time dateTime={buckets[0].from}>{formatShortDay(buckets[0].from)}</time>
        <time dateTime={buckets[last].to}>{formatShortDay(buckets[last].to)}</time>
      </div>
      <div className="mt-1 flex min-w-0 items-center justify-between gap-2">
        <p className="min-w-0 text-xs text-slate-300">
          {formatBucket(buckets[active])}
          <strong className="ml-1.5 whitespace-nowrap font-semibold tabular-nums text-amber-100">
            {display(values[active])}
          </strong>
        </p>
        <div className="flex shrink-0 gap-1">
          <button
            type="button"
            className={stepStyle}
            disabled={focused === 0}
            onClick={() => pick(focused - 1)}
            aria-label="Intervalul anterior"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            className={stepStyle}
            disabled={focused === last}
            onClick={() => pick(focused + 1)}
            aria-label="Intervalul următor"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
      <p className="sr-only" role="status">
        {formatBucket(buckets[focused])} · {display(values[focused])}
      </p>
    </div>
  );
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
