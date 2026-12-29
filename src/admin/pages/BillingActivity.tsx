import { useWorkspaceActive } from "@/admin/workspace-activity";
import type { AnalyticsDays } from "@/lib/analytics-report";
import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowDownLeft,
  BarChart3,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  CreditCard,
  HandCoins,
  Landmark,
  PackageOpen,
  RotateCcw,
  ShoppingBag,
  Store,
  Truck,
  Wallet,
  X,
} from "lucide-react";
import { InteractiveTimeline } from "./OrderTimeline";
import { getAdminBillingActivity } from "@/lib/commerce-admin-insights.functions";
import { formatCount, formatDay } from "@/lib/analytics-report";
import {
  summarizeBilling,
  billingDayMs,
  utcDay,
  paymentRoutes,
  type PaymentRoute,
  type BillingAmounts,
} from "@/lib/billing-analysis";

const metrics = [
  { key: "ordered", label: "Valoare netă", color: "#6bdaf6", icon: Wallet },
  { key: "collected", label: "Încasări nete", color: "#5ce1b7", icon: ArrowDownLeft },
  { key: "orders", label: "Comenzi Valide", color: "#c4aeff", icon: ShoppingBag },
  { key: "outstanding", label: "Diferență", color: "#ffca85", icon: HandCoins },
  { key: "refunded", label: "Restituiri", color: "#fda4af", icon: RotateCcw },
] as const;
const routeIcons = {
  stripe: CreditCard,
  netopia: CreditCard,
  kyc: Landmark,
  payoneer: Wallet,
  sameday: PackageOpen,
  smartship: Truck,
  other: HandCoins,
};
const accents: Record<string, string> = {
  website: "#bfafff",
  emag: "#79dafe",
  trendyol: "#ffb47d",
  stripe: "#b7aeff",
  netopia: "#a8bbce",
  kyc: "#79dafe",
  payoneer: "#ffb47d",
  sameday: "#ffa1a8",
  smartship: "#58e2be",
  other: "#d9e3ef",
};
const control =
  "min-h-10 min-w-0 max-w-full rounded-lg border border-slate-600 bg-[#0d1727] px-2 text-sm text-slate-100 [color-scheme:dark]";
const group =
  "inline-flex min-w-0 items-center gap-0.5 rounded-xl border border-white/10 bg-[#0a1424] p-1";
const tab =
  "inline-flex min-h-8 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-1.5 text-xs font-medium text-slate-300 transition-colors hover:text-white aria-pressed:bg-[#29374f] aria-pressed:text-white sm:px-3";
const card =
  "min-w-0 rounded-xl border border-white/10 bg-[#0d1727]/65 p-3 text-left text-xs text-slate-300 transition-colors enabled:hover:border-cyan-300/50 aria-pressed:border-cyan-300/65 aria-pressed:bg-cyan-300/[.07]";
const qty = (n: number) => formatCount(n) + (n === 1 ? " comandă" : " comenzi");
type Metric = keyof BillingAmounts;
type Range = { days: number; endDay?: string };

export default function BillingActivity({
  days,
  currency,
  onChange,
}: {
  days: AnalyticsDays;
  currency: string;
  onChange: (input: { days: AnalyticsDays; currency: string }) => void;
}) {
  const load = useServerFn(getAdminBillingActivity);
  const [custom, setCustom] = useState<Range | null>(null);
  const range = custom ?? { days };
  const [editing, setEditing] = useState(false);
  const [channel, setChannel] = useState("all");
  const [route, setRoute] = useState<PaymentRoute | "all">("all");
  const [metric, setMetric] = useState<Metric>("ordered");

  const [cumulative, setCumulative] = useState(false);
  const [overlay, setOverlay] = useState(true);
  const today = utcDay(Date.now());
  const [from, setFrom] = useState(() => utcDay(Date.now() - 29 * billingDayMs));
  const [to, setTo] = useState(today);
  const duration = 1 + (Date.parse(to) - Date.parse(from)) / billingDayMs;
  const valid = duration >= 1 && duration <= 90 && from >= "2000-01-01" && to <= today;
  const queryActive = useWorkspaceActive();
  const query = useQuery({
    enabled: queryActive,
    queryKey: ["admin", "billing-activity", range, today],
    queryFn: () => load({ data: range }),
    staleTime: 45_000,
  });
  const data = query.data;
  const codes = [
    ...new Set([
      "RON",
      "EUR",
      currency,
      ...(data?.rows ?? []).map((r) => r.currency),
      ...(data?.transfers ?? []).map((r) => r.currency),
    ]),
  ].sort();
  const code = currency;
  const report = useMemo(
    () =>
      data
        ? summarizeBilling(data.rows, data.period.startDay, range.days, code, channel, route)
        : null,
    [data, range.days, code, channel, route],
  );
  const selectChannel = (next: string) => {
    setChannel(next);
    setRoute("all");
  };
  const clear = () => selectChannel("all");
  const apply = (next: Range) => {
    setCustom(next.endDay ? next : null);
    if (!next.endDay) onChange({ days: next.days as AnalyticsDays, currency });
    setEditing(false);
    if (channel !== "all" && !["website", "emag", "trendyol"].includes(channel)) clear();
  };
  const currencyFormat = new Intl.NumberFormat("ro-RO", { style: "currency", currency: code });
  const money = (n: number) => currencyFormat.format(n);
  const displayMoney = (amount: number) => {
    const parts = currencyFormat.formatToParts(amount);
    return (
      <span className="inline-flex max-w-full flex-wrap items-baseline gap-x-1">
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {parts
            .filter((p) => p.type !== "currency" && p.type !== "literal")
            .map((p) => p.value)
            .join("")}
        </span>
        <span className="whitespace-nowrap text-[11px] font-medium tracking-normal text-slate-300">
          {parts.find((p) => p.type === "currency")?.value}
        </span>
      </span>
    );
  };
  const fmt = (n: number, key: Metric) => (key === "orders" ? formatCount(n) : money(n));
  const active = metrics.find((m) => m.key === metric)!;
  const paired = metric === "ordered" || metric === "collected";
  const secondary = metrics[metric === "ordered" ? 1 : 0];
  const points = report?.points.map((p) => {
    const entry = cumulative ? p.total : p.counts;
    return {
      day: p.day,
      value: entry[metric],
      secondary: entry[secondary.key],
      comparisonLabel: secondary.label,
      subtitle: entry.ordered
        ? "Încasat · " +
          (entry.collected / entry.ordered).toLocaleString("ro-RO", {
            style: "percent",
            maximumFractionDigits: 1,
          })
        : "Fără valoare netă",
      details: metrics.map((m) => [m.label, fmt(entry[m.key], m.key)] as const),
    };
  });
  const transfers = data?.transfers.find((r) => r.currency === code);
  const filter = [
    report?.channels.find((c) => c.code === channel)?.name,
    paymentRoutes.find((p) => p.code === route)?.name,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <section
      className="glass-card min-w-0 space-y-4 rounded-2xl p-3 sm:p-5"
      aria-label="Activitate pe canale"
      aria-busy={query.isFetching}
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Comenzi și încasări</h2>
          <p className="mt-1 text-xs text-slate-400">
            {custom && "Interval propriu · "}
            {data
              ? formatDay(data.period.startDay) + " – " + formatDay(data.period.endDay) + " · UTC"
              : "După data comenzii"}
          </p>
        </div>
        <div className="flex max-w-full flex-wrap gap-2">
          <div role="group" aria-label="Perioada facturării" className={group}>
            {[7, 30, 90].map((days) => (
              <button
                type="button"
                className={tab}
                key={days}
                aria-pressed={!range.endDay && days === range.days}
                onClick={() => apply({ days })}
              >
                {days} zile
              </button>
            ))}
            <button
              type="button"
              className={tab}
              aria-expanded={editing}
              aria-pressed={!!range.endDay}
              onClick={() => {
                if (!editing && data) {
                  setFrom(data.period.startDay);
                  setTo(data.period.endDay);
                }
                setEditing(!editing);
              }}
            >
              <CalendarDays size={14} />
              Interval
            </button>
          </div>
          <select
            aria-label="Moneda facturării"
            className={control}
            value={code}
            onChange={(e) => {
              onChange({ days, currency: e.target.value });
              clear();
            }}
          >
            {codes.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
      </header>
      {editing && (
        <form
          className="flex flex-wrap items-end gap-3 rounded-xl border border-white/10 bg-slate-950/30 p-3 text-xs text-slate-300"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) apply({ days: duration, endDay: to });
          }}
        >
          <label className="grid min-w-0 gap-1">
            De la
            <input
              type="date"
              required
              min="2000-01-01"
              max={today}
              value={from}
              className={control}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label className="grid min-w-0 gap-1">
            Până la
            <input
              type="date"
              required
              min={from}
              max={today}
              value={to}
              className={control}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
          <button
            className="min-h-10 rounded-lg bg-cyan-200 px-4 font-semibold text-slate-950 disabled:opacity-40"
            disabled={!valid}
          >
            Aplică
          </button>
          <span className={"py-2 " + (valid ? "text-slate-400" : "text-amber-200")} role="status">
            {valid ? "Ambele date sunt incluse." : "Alege între 1 și 90 de zile, până astăzi."}
          </span>
        </form>
      )}
      {query.isError && (
        <p role="alert" className="text-sm text-rose-200">
          Actualizarea a eșuat. {data && "Sunt afișate datele anterioare."}{" "}
          <button type="button" className="underline" onClick={() => void query.refetch()}>
            Reîncearcă
          </button>
        </p>
      )}
      {query.isPending && (
        <p role="status" className="grid min-h-64 place-items-center text-sm text-slate-300">
          Se încarcă activitatea…
        </p>
      )}
      {report && points && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <select
                className={control}
                value={channel}
                aria-label="Canalul de vânzare"
                onChange={(e) => selectChannel(e.target.value)}
              >
                <option value="all">Toate canalele</option>
                {report.channels.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
              {filter && (
                <button
                  type="button"
                  onClick={clear}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-cyan-300/10 px-2 text-xs text-cyan-200"
                  aria-label={"Elimină filtrul " + filter}
                >
                  {filter}
                  <X size={14} />
                </button>
              )}
            </div>
            <div className={group} role="group" aria-label="Tipul graficului">
              <button
                type="button"
                className={tab}
                aria-pressed={!cumulative}
                onClick={() => setCumulative(false)}
              >
                <BarChart3 size={15} />
                Zilnic
              </button>
              <button
                type="button"
                className={tab}
                aria-pressed={cumulative}
                onClick={() => setCumulative(true)}
              >
                <ChartNoAxesCombined size={15} />
                Cumulat
              </button>
            </div>
          </div>
          <div
            className="grid grid-cols-6 gap-1.5 md:grid-cols-5 sm:gap-2"
            role="group"
            aria-label="Indicatorul facturării"
          >
            {metrics.map(({ key, label, color, icon: Icon }) => (
              <button
                type="button"
                key={key}
                aria-pressed={key === metric}
                onClick={() => setMetric(key)}
                className="col-span-2 min-w-0 rounded-xl border border-white/10 bg-[#0d1727]/60 p-2 text-left transition-colors hover:bg-white/5 max-md:[&:nth-child(-n+2)]:col-span-3 flex flex-col items-start justify-between sm:p-3 md:col-span-1"
                style={
                  key === metric
                    ? {
                        borderColor: color + "99",
                        background: "linear-gradient(115deg," + color + "22," + color + "08)",
                      }
                    : undefined
                }
              >
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-200 sm:text-xs">
                  <Icon size={15} style={{ color }} className="hidden shrink-0 sm:block" />
                  {label}
                </span>
                <strong className="mt-1.5 block break-words text-sm sm:text-base font-semibold tracking-tight text-white tabular-nums lg:text-xl">
                  {key === "orders"
                    ? formatCount(report.total.orders)
                    : displayMoney(report.total[key])}
                </strong>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <span className="inline-flex items-center gap-2 font-semibold text-white">
                <span className="size-2.5 rounded-sm" style={{ background: active.color }} />
                {active.label}
              </span>
              {paired && (
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    className="size-3.5 accent-slate-400"
                    checked={overlay}
                    onChange={(e) => setOverlay(e.target.checked)}
                  />
                  {secondary.label}
                </label>
              )}
            </div>
            <span className="text-[11px] text-slate-400">
              Selectează o zi pentru a fixa sau elibera detaliile.
            </span>
          </div>
          {report.total.orders ? (
            <InteractiveTimeline
              key={[range.endDay, range.days, metric, code, channel, route, cumulative].join("/")}
              interactive
              points={points}
              money={metric !== "orders"}
              color={active.color}
              currency={code}
              label={active.label}
              cumulative={cumulative}
              compare={paired && overlay}
            />
          ) : (
            <p
              role="status"
              className="rounded-xl bg-slate-900/50 px-3 py-10 text-center text-sm text-slate-300"
            >
              Nu există comenzi valide pentru selecția curentă.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-white/10 pb-4 text-xs text-slate-400">
            <span>
              Medie pe comandă{" "}
              <strong className="ml-1 text-white">
                {report.total.orders ? money(report.total.ordered / report.total.orders) : "—"}
              </strong>
            </span>
            <span>
              Încasat din valoarea netă{" "}
              <strong className="ml-1 text-white">
                {report.total.ordered
                  ? (report.total.collected / report.total.ordered).toLocaleString("ro-RO", {
                      style: "percent",
                      maximumFractionDigits: 1,
                    })
                  : "—"}
              </strong>
            </span>
            <details className="max-w-full leading-5">
              <summary className="w-fit cursor-pointer text-violet-200">Cum se calculează?</summary>
              <p className="mt-2 max-w-3xl">
                Comenzile valide sunt grupate după data plasării. Valoarea netă include transportul
                și scade restituirile. Încasările nete reprezintă plățile înregistrate pe comenzi
                după restituiri. Diferența dintre cele două poate include plăți încă neînregistrate
                de marketplace. Nu reprezintă un sold bancar. Fiecare comandă apare o singură dată
                în fiecare grup de carduri.
              </p>
            </details>
          </div>
          <div>
            <h3 className="mb-2.5 text-sm font-semibold text-white">Canale de vânzare</h3>
            <div className="grid gap-2 sm:grid-cols-3" aria-label="Detalierea pe canale">
              {report.channels.map((c) => (
                <button
                  type="button"
                  className={card}
                  key={c.code}
                  aria-pressed={channel === c.code}
                  onClick={() => selectChannel(channel === c.code ? "all" : c.code)}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-semibold text-white">
                      <Store size={16} style={{ color: accents[c.code] }} />
                      {c.name}
                    </span>
                    <span>{qty(c.orders)}</span>
                  </span>
                  <strong className="mt-2 block text-lg font-semibold tabular-nums text-white">
                    {money(c.ordered)}
                  </strong>
                  <span className="mt-1 block tabular-nums text-slate-400">
                    Încasări nete · {money(c.collected)}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-1">
              <h3 className="text-sm font-semibold text-white">Canale de plată</h3>
              <span className="text-xs text-slate-400">
                Valoarea netă a comenzilor ·{" "}
                {report.channels.find((c) => c.code === channel)?.name ?? "Toate canalele"}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="Detalierea plăților">
              {report.payments.map((p) => {
                const Icon = routeIcons[p.code],
                  market = p.code === "kyc" || p.code === "payoneer",
                  soon = p.code === "netopia" && !p.orders;
                return (
                  <button
                    type="button"
                    key={p.code}
                    aria-pressed={route === p.code}
                    className={card + " flex flex-col gap-1.5"}
                    disabled={soon}
                    onClick={() => setRoute(route === p.code ? "all" : p.code)}
                  >
                    <span className="flex w-full items-center gap-1.5 font-semibold text-white">
                      <Icon size={16} className="shrink-0" style={{ color: accents[p.code] }} />
                      {p.name}
                      {route === p.code && <Check size={14} className="ml-auto text-cyan-200" />}
                    </span>
                    <span
                      className={
                        soon
                          ? "self-start rounded-md bg-amber-200/10 px-2 py-0.5 text-amber-200"
                          : "text-[11px] text-slate-400"
                      }
                    >
                      {p.description}
                    </span>
                    <strong className="mt-auto break-words text-base font-semibold tabular-nums text-white sm:text-lg">
                      {soon ? "—" : displayMoney(p.ordered)}
                    </strong>
                    <span className="text-[11px] leading-4 text-slate-300">
                      {soon
                        ? "Indisponibil momentan"
                        : qty(p.orders) +
                          (market ? " · înainte de decontare" : " · Încasat " + money(p.collected))}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2.5 text-xs leading-5 text-slate-400">
              KYC și Payoneer grupează comenzile eMAG și Trendyol. SAMEDAY și SmartShip includ
              plățile la livrare sau la locker. Comenzile plătite online rămân la procesatorul de
              plată.
            </p>
          </div>
          <details className="rounded-xl border border-white/10 bg-[#0b1424]/50 p-3 text-xs leading-5 text-slate-300">
            <summary className="cursor-pointer font-medium text-slate-200">
              Decontări marketplace · După data viramentului
            </summary>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <div>
                <strong className="text-white">eMAG · KYC</strong>
                <p>Decontări indisponibile în registrul intern.</p>
              </div>
              <div>
                <strong className="text-white">Trendyol · Payoneer</strong>
                <p>
                  {transfers
                    ? "Viramente raportate de Trendyol · " +
                      transfers.entries +
                      " · Credit " +
                      money(transfers.credit) +
                      " · Debit " +
                      money(transfers.debit)
                    : "Niciun virament importat pentru intervalul și moneda selectate."}
                </p>
              </div>
            </div>
            <p className="mt-2 text-slate-400">
              Registrul include ambele marketplace-uri indiferent de filtrul graficului. Viramentele
              raportate de platformă se verifică separat în extrasul de cont.
            </p>
          </details>
        </>
      )}
    </section>
  );
}
