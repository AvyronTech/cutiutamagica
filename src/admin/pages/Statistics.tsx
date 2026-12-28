import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity, CircleDollarSign, PackageCheck, ShoppingBag } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useWorkspaceActive } from "@/admin/workspace-activity";
import TrafficSync from "./TrafficSync";
import { getStatisticsBoard } from "@/lib/analytics.functions";
import {
  formatCount,
  formatDay,
  formatMoney,
  type AnalyticsDays,
  type AnalyticsTab,
} from "@/lib/analytics-report";

type Report = Awaited<ReturnType<typeof getStatisticsBoard>>;
type Metric = { key: string; label: string; color: string };
type Rank = { label: string; value: number; color?: string };
type Point = { day: string; [key: string]: string | number | null };
const cyan = "#67e8f9",
  gold = "#f6c982",
  violet = "#c6a9ff",
  green = "#7ee2bd",
  rose = "#f9a8b7";
const palette = [cyan, gold, violet, green, rose];
const card = "min-w-0 rounded-2xl border border-slate-700/80 bg-slate-900/70 p-3.5 sm:p-5";
const select =
  "mt-1 block min-h-10 rounded-lg border border-slate-600 bg-slate-950/60 px-3 text-sm text-white";
const tooltipStyle = {
  background: "#101a2d",
  border: "1px solid #475569",
  borderRadius: 10,
  color: "#f8fafc",
  fontSize: 12,
};
const shortDate = new Intl.DateTimeFormat("ro-RO", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const compact = new Intl.NumberFormat("ro-RO", { notation: "compact", maximumFractionDigits: 1 });
const status: Record<string, string> = {
  unfulfilled: "De procesat",
  reserved: "Rezervate",
  picking: "În pregătire",
  packed: "Ambalate",
  shipped: "Expediate",
  delivered: "Livrate",
  returned: "Returnate",
};
const stages: Record<string, string> = {
  cart: "Coș",
  contact: "Date de contact",
  delivery: "Livrare",
  payment: "Plată",
};
const cartSteps = [
  { key: "add_to_cart", label: "Adăugări în coș", color: gold },
  { key: "checkout_start", label: "Checkout început", color: violet },
];
const trafficSteps = [
  { key: "page_view", label: "Afișări de pagină", color: cyan },
  { key: "product_view", label: "Vizualizări de produs", color: gold },
];
const moneySteps = [
  { key: "ordered", label: "Valoarea netă a comenzilor", color: gold },
  { key: "collected", label: "Încasări nete", color: cyan },
  { key: "refunded", label: "Rambursări", color: rose },
];

const motionQuery = "(prefers-reduced-motion: reduce)";
function subscribeMotion(listener: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}
function useChartMotion() {
  const reduced = useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia(motionQuery).matches,
    () => true,
  );
  return !reduced;
}

function Panel({
  title,
  note,
  children,
  className = "",
}: {
  title: string;
  note?: string;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={`${card} ${className}`}>
      <h3 id={id} className="text-base font-semibold text-slate-50">
        {title}
      </h3>
      {note && <p className="mt-1 text-xs leading-5 text-slate-400">{note}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="grid min-h-28 place-items-center rounded-xl border border-dashed border-slate-700 p-3 text-center text-xs text-slate-400">
      {children}
    </p>
  );
}

function Trend({
  rows,
  metrics,
  label,
  currency,
  observed,
  empty,
}: {
  rows: Point[];
  metrics: Metric[];
  label: string;
  currency?: string;
  observed: boolean;
  empty?: string;
}) {
  const animated = useChartMotion();
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const show = (value: number) => (currency ? formatMoney(value, currency) : formatCount(value));
  if (!observed) return <Empty>{empty ?? "Nu există date pentru perioada aleasă."}</Empty>;
  return (
    <figure aria-label={label} className="space-y-2">
      <div className="h-48 min-w-0 sm:h-60">
        <ResponsiveContainer width="100%" height="100%" debounce={70}>
          <AreaChart
            data={rows}
            margin={{ left: 0, right: 8, top: 8, bottom: 0 }}
            accessibilityLayer
          >
            <defs>
              {metrics.map((metric) => (
                <linearGradient
                  key={metric.key}
                  id={`${id}-${metric.key}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor={metric.color} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={metric.color} stopOpacity={0.02} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid vertical={false} stroke="#334155" strokeDasharray="3 4" />
            <XAxis
              dataKey="day"
              axisLine={false}
              tickLine={false}
              minTickGap={23}
              tick={{ fill: "#a5b4c7", fontSize: 10 }}
              tickFormatter={(day: string) => shortDate.format(new Date(`${day}T12:00:00Z`))}
            />
            <YAxis
              width={42}
              allowDecimals={Boolean(currency)}
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#a5b4c7", fontSize: 10 }}
              tickFormatter={(value: number) => compact.format(value)}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              itemStyle={{ color: "#e2e8f0" }}
              labelFormatter={(day) => formatDay(String(day))}
              formatter={(value: number) => show(value)}
            />
            {metrics.map((metric) => (
              <Area
                key={metric.key}
                name={metric.label}
                type="monotone"
                dataKey={metric.key}
                stroke={metric.color}
                strokeWidth={2}
                fill={`url(#${id}-${metric.key})`}
                dot={rows.filter((row) => row[metric.key] !== null).length === 1 ? { r: 3 } : false}
                activeDot={{ r: 4 }}
                connectNulls={false}
                isAnimationActive={animated}
                animationDuration={400}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300">
        {metrics.map((metric) => (
          <span key={metric.key} className="inline-flex items-center gap-1.5">
            <span
              className="size-2 rounded-full"
              aria-hidden
              style={{ backgroundColor: metric.color }}
            />
            {metric.label}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}

function Ranking({
  rows,
  title,
  unit,
  empty,
}: {
  rows: Rank[];
  title: string;
  unit: string;
  empty?: string;
}) {
  if (!rows.length) return <Empty>{empty ?? "Nu există date pentru perioada aleasă."}</Empty>;
  const max = Math.max(1, ...rows.map(({ value }) => value));
  return (
    <ol aria-label={title} className="space-y-3">
      {rows.map(({ label, value, color }, index) => (
        <li key={label} className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="min-w-0 break-words text-slate-200">{label}</span>
            <strong
              className="shrink-0 tabular-nums text-slate-50"
              aria-label={`${formatCount(value)} ${unit}`}
            >
              {formatCount(value)}
            </strong>
          </div>
          <div aria-hidden className="h-2 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full"
              style={{
                width: `${(value / max) * 100}%`,
                backgroundColor: color ?? palette[index % palette.length],
              }}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}

function DeliveryChart({ rows }: { rows: Rank[] }) {
  const animated = useChartMotion();
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  if (!total) return <Empty>Nu sunt comenzi pentru această perioadă.</Empty>;
  return (
    <figure
      aria-label="Distribuția comenzilor după starea livrării"
      className="grid min-w-0 items-center gap-2 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]"
    >
      <div className="relative h-40 min-w-0">
        <ResponsiveContainer height="100%" width="100%" debounce={70}>
          <PieChart accessibilityLayer>
            <Pie
              data={rows}
              dataKey="value"
              nameKey="label"
              innerRadius="60%"
              outerRadius="88%"
              stroke="none"
              paddingAngle={rows.length > 1 ? 3 : 0}
              isAnimationActive={animated}
              animationDuration={400}
            >
              {rows.map((row, i) => (
                <Cell key={row.label} fill={row.color ?? palette[i % palette.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} itemStyle={{ color: "#e2e8f0" }} />
          </PieChart>
        </ResponsiveContainer>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 grid place-content-center text-center"
        >
          <strong className="text-xl text-white">{formatCount(total)}</strong>
          <span className="text-[10px] text-slate-400">comenzi</span>
        </div>
      </div>
      <figcaption>
        <ul className="space-y-2 text-xs">
          {rows.map((row, i) => (
            <li key={row.label} className="flex items-center justify-between gap-2 text-slate-300">
              <span>
                <span
                  className="mr-1.5 inline-block size-2 rounded-full"
                  style={{ background: row.color ?? palette[i % palette.length] }}
                  aria-hidden
                />
                {row.label}
              </span>
              <strong className="font-semibold tabular-nums text-white">
                {formatCount(row.value)}
              </strong>
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
}

function LabelledValue({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl bg-slate-950/55 px-3 py-2">
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className="mt-1 break-words text-base font-semibold tabular-nums text-white">{value}</dd>
    </div>
  );
}

function calendar(from: string, days: number) {
  const start = Date.parse(from);
  return Array.from({ length: days }, (_, i) =>
    new Date(start + i * 86400000).toISOString().slice(0, 10),
  );
}

function dailySeries(
  days: string[],
  rows: Array<{ day: string; key: string; value: number }>,
  metrics: Metric[],
  missing: number | null,
): Point[] {
  const values = new Map(rows.map(({ day, key, value }) => [`${day}:${key}`, value]));
  return days.map((day) =>
    Object.assign(
      { day },
      Object.fromEntries(metrics.map(({ key }) => [key, values.get(`${day}:${key}`) ?? missing])),
    ),
  );
}

function Imports({
  report,
  days,
  source,
}: {
  report: Report;
  days: string[];
  source: "gsc" | "ga4";
}) {
  const rows = report.imports.filter((row) => row.source === source);
  const plans =
    source === "gsc"
      ? [
          { key: "impressions", label: "Afișări în căutare", color: cyan },
          { key: "clicks", label: "Clicuri", color: violet },
        ]
      : [
          { key: "sessions", label: "Sesiuni", color: cyan },
          { key: "page_views", label: "Afișări de pagină", color: gold },
        ];
  const title = source === "gsc" ? "Google Search Console" : "Google Analytics 4";
  const metrics = plans.filter((metric) => rows.some((row) => row.metric === metric.key));
  const last = report.trafficUpdates.find((row) => row.source === source);
  const observedDays = new Set(rows.map((r) => r.day)).size;
  const property = report.properties[source];
  const stats = plans.map((metric) => {
    const values = rows.filter((row) => row.metric === metric.key);
    return { ...metric, count: values.length, total: values.reduce((sum, r) => sum + r.value, 0) };
  });
  const comparable = observedDays > 0 && stats.every((s) => s.count === observedDays);
  const impressions = stats[0].total;
  const ctr =
    comparable && impressions > 0
      ? (stats[1].total / impressions).toLocaleString("ro-RO", {
          style: "percent",
          maximumFractionDigits: 2,
        })
      : null;
  return (
    <Panel title={title} note={property || "Proprietate nesalvată"}>
      <dl className="mb-3 grid grid-cols-2 gap-2">
        {stats.map((item) => (
          <LabelledValue
            key={item.key}
            label={item.label}
            value={item.count ? formatCount(item.total) : "—"}
          />
        ))}
      </dl>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-1 text-xs text-slate-300">
        <span>
          {observedDays} din {days.length} zile cu date
        </span>
        {source === "gsc" && ctr && <span className="font-medium text-cyan-200">CTR {ctr}</span>}
      </div>
      <Trend
        label={title}
        observed={rows.length > 0}
        empty={
          report.properties[source]
            ? "Nu există importuri în perioada aleasă."
            : "Proprietatea nu este configurată."
        }
        rows={dailySeries(
          days,
          rows.map((row) => ({ day: row.day, key: row.metric, value: row.value })),
          metrics,
          null,
        )}
        metrics={metrics}
      />
      <div className="mt-3 border-t border-slate-700 pt-3 text-xs leading-5 text-slate-400">
        {last && (
          <p>
            Ultima zi cu date · {formatDay(last.lastDay)}
            <br />
            Ultimul import ·{" "}
            {new Date(last.stamp).toLocaleString("ro-RO", {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: "Europe/Bucharest",
            })}{" "}
            (RO)
          </p>
        )}
        {observedDays > 0 && !comparable && (
          <p className="text-amber-200">
            {stats.map((s) => s.label + " · " + s.count + " zile").join(" / ")}
          </p>
        )}
        <p>
          {source === "gsc"
            ? "Date finale din căutarea web, ora Pacificului."
            : "Zilele urmează fusul orar al proprietății GA4."}{" "}
          Zilele lipsă rămân necompletate.
        </p>
        <TrafficSync
          key={property}
          source={source}
          property={property}
          configured={report.googleConfigured}
        />
      </div>
    </Panel>
  );
}

function Board({ report, currency }: { report: Report; currency?: string }) {
  const days = calendar(report.period.from, report.days);
  const money = report.money.find((entry) => entry.currency === currency);
  const dailyMoney = new Map(
    report.finance.filter((row) => row.currency === currency).map((row) => [row.day, row]),
  );
  const moneyRows = days.map(
    (day) => dailyMoney.get(day) ?? { day, ordered: 0, collected: 0, refunded: 0 },
  );
  const sums = (rows: Rank[]) => {
    const values = new Map<string, number>();
    for (const { label, value } of rows) values.set(label, (values.get(label) ?? 0) + value);
    return [...values]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);
  };
  const channels = sums(
    report.channels.map((row) => ({ label: row.name, value: row.orders })),
  ).slice(0, 8);
  const products = sums(
    report.products.map((row) => ({ label: row.name, value: row.units })),
  ).slice(0, 6);
  const selectedViews = (metrics: Metric[]) =>
    report.events.filter((row) => metrics.some((metric) => metric.key === row.event));
  const traffic = selectedViews(trafficSteps);
  const cart = selectedViews(cartSteps);
  const fulfillment = report.fulfillment.map((row) => ({
    label: status[row.status] ?? row.status,
    value: row.count,
    color:
      row.status === "delivered"
        ? green
        : row.status === "returned"
          ? rose
          : row.status === "shipped"
            ? cyan
            : undefined,
  }));
  const pageCount = (event: string) =>
    formatCount(
      report.events.filter((row) => row.event === event).reduce((sum, row) => sum + row.count, 0),
    );
  return (
    <div className="space-y-5">
      <div id="statistici-financiare" className="scroll-mt-3 space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-200">
          <CircleDollarSign size={17} className="text-amber-200" aria-hidden /> Financiar și vânzări
        </h2>
        <div className="grid gap-3 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <Panel
            title={currency ? `Valoare și încasări · ${currency}` : "Valoare și încasări"}
            note="Comenzi din perioada aleasă, după rambursări. Monedele sunt afișate separat."
          >
            {money && currency && (
              <dl className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                <LabelledValue label="Valoare netă" value={formatMoney(money.ordered, currency)} />
                <LabelledValue label="Încasat net" value={formatMoney(money.collected, currency)} />
                <LabelledValue label="Rambursat" value={formatMoney(money.refunded, currency)} />
              </dl>
            )}
            <Trend
              label="Evoluția financiară zilnică"
              rows={moneyRows}
              currency={currency}
              metrics={moneySteps}
              observed={dailyMoney.size > 0}
            />
          </Panel>
          <Panel
            title="Comenzi pe platformă"
            note={`Comenzi Valide · ${formatCount(report.summary.orders)} în total.`}
          >
            <Ranking rows={channels} title="Comenzi pe platformă" unit="comenzi" />
          </Panel>
        </div>
      </div>
      <div className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-200">
          <PackageCheck size={17} className="text-teal-200" aria-hidden /> Livrare și produse
        </h2>
        <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          <Panel title="Starea livrărilor" note="Starea curentă a comenzilor din interval.">
            <DeliveryChart rows={fulfillment} />
          </Panel>
          <Panel title="Transport alocat" note="Comenzi după ultima expediere înregistrată.">
            <Ranking
              rows={report.carriers
                .slice(0, 6)
                .map((row) => ({ label: row.name, value: row.orders }))}
              title="Comenzi după transport"
              unit="comenzi"
            />
          </Panel>
          <Panel
            title="Produse comandate"
            note="Cele mai comandate modele, după numărul de bucăți."
            className="lg:col-span-2 2xl:col-span-1"
          >
            <Ranking rows={products} title="Produse comandate" unit="bucăți" />
          </Panel>
        </div>
      </div>
      <div id="statistici-trafic" className="scroll-mt-3 space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-200">
          <Activity size={17} className="text-cyan-200" aria-hidden /> Trafic și vizibilitate
        </h2>
        <div className="grid gap-3 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <Panel
            title="Activitate în magazin"
            note="Afișări înregistrate de magazin, inclusiv reveniri pe aceeași pagină."
          >
            <dl className="mb-3 grid grid-cols-2 gap-2">
              <LabelledValue label="Afișări de pagină" value={pageCount("page_view")} />
              <LabelledValue label="Vizualizări de produs" value={pageCount("product_view")} />
              <LabelledValue label="Audiții pornite" value={pageCount("audio_play")} />
              <LabelledValue
                label="Personalizări începute"
                value={pageCount("personalization_start")}
              />
            </dl>
            <Trend
              label="Traficul înregistrat, pe zile"
              rows={dailySeries(
                days,
                traffic.map((row) => ({ day: row.day, key: row.event, value: row.count })),
                trafficSteps,
                0,
              )}
              metrics={trafficSteps}
              observed={traffic.length > 0}
            />
          </Panel>
          <Panel title="Cele mai vizitate pagini">
            <Ranking
              rows={report.pages.slice(0, 6).map((row) => ({
                label: row.path === "/" ? "Pagina de start" : row.path,
                value: row.views,
              }))}
              title="Afișări pe pagină"
              unit="afișări"
            />
          </Panel>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <Imports report={report} days={days} source="gsc" />
          <Imports report={report} days={days} source="ga4" />
        </div>
      </div>
      <div className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-200">
          <ShoppingBag size={17} className="text-violet-200" aria-hidden /> Coș și finalizarea
          comenzii
        </h2>
        <div className="grid gap-3 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <Panel
            title="Activitate în coș"
            note="Fiecare adăugare și fiecare deschidere a checkoutului reprezintă o acțiune înregistrată."
          >
            <dl className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <LabelledValue label="Adăugări în coș" value={pageCount("add_to_cart")} />
              <LabelledValue label="Checkout început" value={pageCount("checkout_start")} />
              <LabelledValue
                label="Comenzi pe site"
                value={formatCount(report.summary.websiteOrders)}
              />
            </dl>
            <Trend
              label="Adăugări în coș și checkout, pe zile"
              rows={dailySeries(
                days,
                cart.map((row) => ({ day: row.day, key: row.event, value: row.count })),
                cartSteps,
                0,
              )}
              metrics={cartSteps}
              observed={cart.length > 0}
            />
          </Panel>
          <Panel
            title="Coșuri abandonate observate"
            note="Coșuri înregistrate de Magic Recovery Cart, grupate după ultima etapă atinsă."
          >
            <Ranking
              rows={report.abandons.map((row) => ({
                label: stages[row.stage] ?? row.stage,
                value: row.count,
              }))}
              title="Abandonuri după etapă"
              unit="coșuri"
              empty="Nu au fost înregistrate abandonuri în acest interval."
            />
          </Panel>
        </div>
      </div>
    </div>
  );
}

export default function Statistics({
  search,
  onChange,
}: {
  search: { tab: AnalyticsTab; days: AnalyticsDays };
  onChange: (search: { tab: AnalyticsTab; days: AnalyticsDays }) => void;
}) {
  const load = useServerFn(getStatisticsBoard);
  const active = useWorkspaceActive();
  const [pickedCurrency, setPickedCurrency] = useState("RON");
  const query = useQuery({
    queryKey: ["admin", "statistics-board", search.days],
    queryFn: () => load({ data: { days: search.days } }),
    enabled: active,
    staleTime: 30_000,
  });
  const report = query.data;
  const ready = Boolean(report);
  const initialSection = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !active || initialSection.current === search.tab) return;
    initialSection.current = search.tab;
    if (search.tab === "sales" || search.tab === "traffic")
      document
        .getElementById(search.tab === "sales" ? "statistici-financiare" : "statistici-trafic")
        ?.scrollIntoView({ block: "start" });
  }, [ready, active, search.tab]);
  const currencies = report?.money.map((entry) => entry.currency) ?? [];
  const currency = currencies.includes(pickedCurrency) ? pickedCurrency : currencies[0];
  return (
    <div className="space-y-5 pb-8">
      <header className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-white/10 bg-[radial-gradient(ellipse_at_85%_0%,#24445a,transparent_60%),linear-gradient(135deg,#162435,#111a2b)] p-4 sm:p-6">
        <div>
          <h1 className="text-xl font-semibold text-white sm:text-2xl">Statistici și trafic</h1>
          <p className="mt-1 text-sm text-slate-300">
            Vânzări, livrări și parcursul cumpărătorilor.
          </p>
          {report && (
            <p className="mt-2 text-xs text-slate-400">
              {formatDay(report.period.startDay)} – {formatDay(report.period.endDay)} · UTC
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="text-xs text-slate-300">
            Perioada raportului
            <select
              className={select}
              value={search.days}
              onChange={(event) =>
                onChange({ ...search, days: Number(event.target.value) as AnalyticsDays })
              }
            >
              <option value={7}>Ultimele 7 zile</option>
              <option value={30}>Ultimele 30 de zile</option>
              <option value={90}>Ultimele 90 de zile</option>
            </select>
          </label>
          {currency && currencies.length > 1 && (
            <label className="text-xs text-slate-300">
              Monedă
              <select
                className={select}
                value={currency}
                onChange={(event) => setPickedCurrency(event.target.value)}
              >
                {currencies.map((code) => (
                  <option key={code}>{code}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      </header>
      {query.isPending && (
        <p role="status" className={card}>
          Se încarcă graficele…
        </p>
      )}
      {query.isError && (
        <p role="alert" className={`${card} text-sm text-rose-200`}>
          {report
            ? "Actualizarea este indisponibilă. Sunt afișate ultimele date încărcate."
            : "Datele raportului nu sunt disponibile momentan."}
        </p>
      )}
      {report && active && <Board report={report} currency={currency} />}
    </div>
  );
}
