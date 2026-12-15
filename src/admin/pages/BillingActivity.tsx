import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { TrendPlot, type ActivityBucket } from "@/admin/OrderActivityPlot";
import { dashboardIntervals } from "@/admin/use-dashboard-order-trend";
import { getAdminBillingActivity } from "@/lib/commerce-admin-insights.functions";
import { formatCount, formatMoney, type AnalyticsDays } from "@/lib/analytics-report";

type BillingMetric = "orders" | "ordered" | "collected";
type BillingTrend = Awaited<ReturnType<typeof getAdminBillingActivity>>;
type Amounts = { orders: number; ordered: number; collected: number };

const emptyAmounts = (): Amounts => ({ orders: 0, ordered: 0, collected: 0 });
const preferredChannels = [
  { code: "website", name: "Magazin online" },
  { code: "emag", name: "eMAG" },
  { code: "trendyol", name: "Trendyol" },
];
const control =
  "min-h-10 min-w-0 w-full rounded-lg border border-slate-600 bg-[#0d1727] px-2 text-sm text-slate-100 sm:w-auto";

function prepareActivity(
  data: BillingTrend,
  days: AnalyticsDays,
  currency: string,
  channel: string,
  metric: BillingMetric,
) {
  const initial = new Map(
    preferredChannels.map(({ code, name }) => [code, { code, name, ...emptyAmounts() }]),
  );
  const start = Date.parse(data.period.from);
  const size = days === 90 ? 7 : 1;
  const dayAt = (i: number) => new Date(start + i * 86_400_000).toISOString().slice(0, 10);
  const points: ActivityBucket[] = [];
  for (let offset = 0; offset < days; offset += size) {
    points.push({
      from: dayAt(offset),
      to: dayAt(Math.min(offset + size, days) - 1),
      orders: 0,
      value: 0,
    });
  }
  const total = emptyAmounts();
  for (const row of data.rows) {
    const current = initial.get(row.channel) ?? {
      code: row.channel,
      name: row.name,
      ...emptyAmounts(),
    };
    current.orders += row.orders;
    if (row.currency === currency) {
      current.ordered += row.ordered;
      current.collected += row.collected;
    }
    initial.set(row.channel, current);
    if (channel !== "all" && row.channel !== channel) continue;
    const point = points[Math.floor((Date.parse(row.day) - start) / 86_400_000 / size)];
    if (!point) continue;
    point.orders += row.orders;
    total.orders += row.orders;
    if (row.currency === currency) {
      total.ordered += row.ordered;
      total.collected += row.collected;
      point.value += metric === "collected" ? row.collected : row.ordered;
    }
  }
  return { channels: [...initial.values()], points, total };
}

export default function BillingActivity() {
  const load = useServerFn(getAdminBillingActivity);
  const [days, setDays] = useState<AnalyticsDays>(30);
  const [channel, setChannel] = useState("all");
  const [metric, setMetric] = useState<BillingMetric>("orders");
  const [currency, setCurrency] = useState("RON");
  const query = useQuery({
    queryKey: ["admin", "billing-activity", days],
    queryFn: () => load({ data: { days } }),
    staleTime: 45_000,
  });
  const currencies = [
    ...new Set(["RON", ...(query.data?.rows.map((row) => row.currency) ?? [])]),
  ].sort();
  const shownCurrency = currencies.includes(currency) ? currency : "RON";
  const activeChannel =
    channel === "all" ||
    preferredChannels.some((item) => item.code === channel) ||
    query.data?.rows.some((item) => item.channel === channel)
      ? channel
      : "all";
  const report = useMemo(
    () =>
      query.data ? prepareActivity(query.data, days, shownCurrency, activeChannel, metric) : null,
    [query.data, days, shownCurrency, activeChannel, metric],
  );

  return (
    <section
      aria-label="Activitate pe canale"
      aria-busy={query.isFetching}
      className="glass-card space-y-3 rounded-2xl p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-white">Activitate pe canale</h2>
          <p className="mt-0.5 text-xs text-slate-300">
            Comenzi, valoare netă și încasări înregistrate.
          </p>
        </div>
        <div className="grid w-full grid-cols-2 gap-1.5 sm:flex sm:w-auto sm:flex-wrap">
          <select
            aria-label="Perioada facturării"
            className={control}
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
            aria-label="Canalul de vânzare"
            className={control}
            value={activeChannel}
            onChange={(event) => setChannel(event.target.value)}
          >
            <option value="all">Toate canalele</option>
            {(report?.channels ?? preferredChannels).map(({ code, name }) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
          <select
            aria-label="Indicatorul facturării"
            className={control}
            value={metric}
            onChange={(event) => setMetric(event.target.value as BillingMetric)}
          >
            <option value="orders">Comenzi</option>
            <option value="ordered">Valoare netă</option>
            <option value="collected">Încasări nete</option>
          </select>
          <select
            aria-label="Moneda facturării"
            className={control}
            value={shownCurrency}
            onChange={(event) => setCurrency(event.target.value)}
          >
            {currencies.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </select>
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-1.5">
        {[
          ["Comenzi", report ? formatCount(report.total.orders) : "—"],
          ["Valoarea comenzilor", report ? formatMoney(report.total.ordered, shownCurrency) : "—"],
          ["Încasări nete", report ? formatMoney(report.total.collected, shownCurrency) : "—"],
        ].map(([label, value]) => (
          <div
            key={label}
            className="min-w-0 rounded-lg border border-white/10 bg-white/[.04] px-2 py-2"
          >
            <dt className="text-[11px] leading-4 text-slate-300">{label}</dt>
            <dd className="mt-1 break-words text-sm font-semibold tabular-nums text-amber-50 sm:text-lg">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {query.isError && !report ? (
        <p role="alert" className="text-sm text-rose-200">
          Activitatea nu a putut fi încărcată.{" "}
          <button type="button" className="min-h-9 underline" onClick={() => void query.refetch()}>
            Reîncearcă
          </button>
        </p>
      ) : !report ? (
        <p role="status" className="grid min-h-28 place-items-center text-xs text-slate-300">
          Se încarcă activitatea…
        </p>
      ) : report.total.orders ? (
        <TrendPlot
          key={`${days}:${activeChannel}:${metric}:${shownCurrency}`}
          buckets={report.points}
          metric={metric === "orders" ? "orders" : "value"}
          currency={shownCurrency}
        />
      ) : (
        <p
          role="status"
          className="grid min-h-20 place-items-center rounded-lg border border-white/10 px-2 text-center text-xs text-slate-300"
        >
          Nu sunt comenzi pentru canalul și perioada selectate.
        </p>
      )}
      <p className="text-[11px] leading-4 text-slate-400">
        {days === 90 ? "Intervale de până la 7 zile" : "Zile calendaristice"} · UTC · După data
        comenzii. Valorile în {shownCurrency} scad rambursările; încasările provin din plățile
        înregistrate.
      </p>
      {report && (
        <div className="grid gap-1.5 sm:grid-cols-3" aria-label="Detalierea pe canale">
          {report.channels.map(({ code, name, orders, ordered, collected }) => (
            <button
              type="button"
              key={code}
              aria-pressed={activeChannel === code}
              onClick={() => setChannel(activeChannel === code ? "all" : code)}
              className="min-w-0 rounded-xl border border-white/10 bg-[#0d1727] px-2.5 py-2 text-left text-xs text-slate-300 hover:border-cyan-300/40 aria-pressed:border-cyan-300/60 aria-pressed:bg-cyan-300/[.06]"
            >
              <strong className="block text-sm text-white">{name}</strong>
              <span className="mt-1 block leading-5">
                {formatCount(orders)} {orders === 1 ? "comandă" : "comenzi"} ·{" "}
                {formatMoney(ordered, shownCurrency)}
              </span>
              <span className="block leading-5 text-slate-400">
                {formatMoney(collected, shownCurrency)} încasate
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
