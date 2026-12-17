import { useEffect, useState } from "react";
import { AdminLink } from "@/admin/access";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock3,
  FileText,
  Mail,
  Package,
  Search,
  ShoppingBag,
  ShoppingCart,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Truck,
  Wallet,
} from "lucide-react";
import { getAdminBusinessHub, getAdminDashboard } from "@/lib/admin.functions";
import DashboardOrderTrend from "./DashboardOrderTrend";
import DeliveryMiniDashboard from "./DeliveryMiniDashboard";
import { dashboardIntervals, useDashboardOrderTrend } from "@/admin/use-dashboard-order-trend";
import { formatCount, formatMoney, type AnalyticsDays } from "@/lib/analytics-report";

const revenueFormat = new Intl.NumberFormat("ro-RO", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const metricCard = "glass-card min-w-0 rounded-xl px-2.5 py-2.5 sm:px-3.5";
const metricSelect =
  "min-h-8 max-w-full appearance-none rounded-lg border border-white/20 bg-[#0d1727] pl-1.5 pr-4 text-xs text-slate-100";

function RevenueCard() {
  const [days, setDays] = useState<AnalyticsDays>(30);
  const [currency, setCurrency] = useState("RON");
  const query = useDashboardOrderTrend(days, "all");
  const totals = new Map<string, { amount: number; orders: number }>();
  for (const row of query.data?.rows ?? []) {
    const current = totals.get(row.currency) ?? { amount: 0, orders: 0 };
    current.amount += row.ordered;
    current.orders += row.registered - row.cancelled;
    totals.set(row.currency, current);
  }
  const codes = [...totals.keys()].sort();
  const activeCurrency = totals.has(currency) ? currency : (codes[0] ?? "RON");
  const { amount, orders } = totals.get(activeCurrency) ?? { amount: 0, orders: 0 };
  return (
    <article className={metricCard} aria-label="Venituri" aria-busy={query.isFetching}>
      <div className="flex flex-wrap items-center justify-between gap-x-1 gap-y-0.5">
        <h2 className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-slate-200">
          <Wallet
            className="hidden size-4 shrink-0 text-amber-200 min-[375px]:block"
            aria-hidden="true"
          />
          Venituri
        </h2>
        <div className="relative shrink-0">
          <select
            aria-label="Perioada veniturilor"
            className={metricSelect}
            value={days}
            onChange={(event) => setDays(Number(event.target.value) as AnalyticsDays)}
          >
            {dashboardIntervals.map(({ days, label }) => (
              <option key={days} value={days}>
                {label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-0.5 top-1/2 size-3 -translate-y-1/2 text-slate-300"
            aria-hidden="true"
          />
        </div>
      </div>
      <p
        role="status"
        className="mt-1 break-words text-xl font-bold leading-tight tabular-nums text-white sm:text-2xl"
      >
        {query.data
          ? activeCurrency === "RON"
            ? `${revenueFormat.format(amount)} lei`
            : formatMoney(amount, activeCurrency)
          : query.isError
            ? "—"
            : "…"}
      </p>
      <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-1 gap-y-0.5">
        <p
          className="text-[11px] leading-4 text-slate-400"
          title="Valoarea comenzilor include transportul și scade rambursările."
        >
          {query.data ? (
            <>
              {formatCount(orders)} {orders === 1 ? "comandă" : "comenzi"}
              <span className="max-[450px]:sr-only"> · valoare netă</span>
            </>
          ) : query.isError ? (
            <button
              type="button"
              className="min-h-8 text-rose-200 underline underline-offset-2"
              onClick={() => void query.refetch()}
            >
              Reîncearcă încărcarea
            </button>
          ) : (
            "Se încarcă"
          )}
        </p>
        {query.data && codes.length > 1 && (
          <div className="relative shrink-0">
            <select
              aria-label="Moneda veniturilor"
              className={metricSelect}
              value={activeCurrency}
              onChange={(event) => setCurrency(event.target.value)}
            >
              {codes.map((code) => (
                <option key={code}>{code}</option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-0.5 top-1/2 size-3 -translate-y-1/2 text-slate-300"
              aria-hidden="true"
            />
          </div>
        )}
      </div>
    </article>
  );
}

const channelColors: Record<string, string> = {
  website: "bg-violet-400",
  emag: "bg-amber-400",
  vinted: "bg-teal-400",
  olx: "bg-emerald-400",
  okazii: "bg-rose-400",
  google_merchant: "bg-blue-400",
};

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Bună dimineața";
  if (hour < 18) return "Bună ziua";
  return "Bună seara";
}

function formatDate(now: Date) {
  return new Intl.DateTimeFormat("ro-RO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);
}

export default function Dashboard() {
  const fetchDashboard = useServerFn(getAdminDashboard);
  const fetchBusinessHub = useServerFn(getAdminBusinessHub);
  const [now, setNow] = useState(() => new Date());
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: () => fetchDashboard(),
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
  const hubQuery = useQuery({
    queryKey: ["admin", "business-hub"],
    queryFn: () => fetchBusinessHub(),
    staleTime: 30_000,
  });

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const stats = data?.stats;
  const attention = [
    {
      label: "Comenzi de procesat",
      value: stats?.ordersOpen,
      hint: "Confirmă, pregătește și predă curierului",
      path: "/admin/orders",
      icon: ShoppingCart,
      tone: "text-blue-300 bg-blue-400/10 border-blue-400/20",
    },
    {
      label: "Produse incomplete",
      value: stats?.productsIncomplete,
      hint: "Completează imagini, SEO și informații",
      path: "/admin/products",
      icon: Package,
      tone: "text-amber-300 bg-amber-400/10 border-amber-400/20",
    },
    {
      label: "Sincronizări cu probleme",
      value: stats?.syncFailuresOpen,
      hint: "Verifică legăturile cu platformele",
      path: "/admin/integrations",
      icon: AlertTriangle,
      tone: "text-rose-300 bg-rose-400/10 border-rose-400/20",
    },
  ];
  const channels = (data?.channels ?? []).filter(
    (channel) => channel.ordersCount > 0 || channel.status === "active",
  );
  const totalChannelOrders = channels.reduce((sum, channel) => sum + channel.validOrdersCount, 0);
  const metric = (area: "shipping" | "billing" | "notifications" | "ai", label: string) =>
    hubQuery.data?.metrics[area].find((item) => item.label === label)?.value;
  const workflow = [
    {
      label: "Comenzi",
      detail: "Confirmare și pregătire",
      path: "/admin/orders",
      value: stats?.ordersOpen,
      icon: ShoppingCart,
    },
    {
      label: "Livrare",
      detail: "Comenzi fără expediere",
      path: "/admin/shipping",
      value: metric("shipping", "Fără livrare"),
      icon: Truck,
    },
    {
      label: "Facturi",
      detail: "Documente de procesat",
      path: "/admin/billing",
      value: metric("billing", "De procesat"),
      icon: FileText,
    },
    {
      label: "E-mail",
      detail: "Livrări eșuate",
      path: "/admin/email",
      value: metric("notifications", "Livrări eșuate"),
      icon: Mail,
    },
    {
      label: "Aprobări",
      detail: "Propuneri în așteptare",
      path: "/admin/ai",
      value: metric("ai", "Aprobări"),
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="space-y-3 md:space-y-4">
      <section className="relative overflow-hidden rounded-2xl border border-purple-400/20 bg-[radial-gradient(circle_at_top_right,rgba(168,85,247,.18),transparent_35%),linear-gradient(135deg,#131d31,#0d1727)] px-3 py-3.5 sm:px-5 sm:py-4">
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-x-5 gap-y-2.5">
          <div>
            <div className="mb-0.5 flex items-center gap-1.5 text-xs font-medium text-purple-200">
              <Sparkles className="h-4 w-4" /> Centrul Cutiuței Magice
            </div>
            <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
              Prezentare generală
            </h1>
            <p className="mt-0.5 text-sm text-slate-300">{greeting()}.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
            <span className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2 py-1">
              <CalendarDays className="h-4 w-4 text-purple-300" /> {formatDate(now)}
            </span>
            <span className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2 py-1">
              <Clock3 className="h-4 w-4 text-cyan-300" />
              {now.toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>
        </div>
      </section>

      <DashboardOrderTrend />

      <section aria-label="Indicatori esențiali" className="grid grid-cols-2 gap-2 xl:grid-cols-4">
        <RevenueCard />
        {[
          {
            label: "Comenzi deschise",
            value: stats?.ordersOpen,
            note: stats && `${formatCount(stats.ordersInTransit)} în livrare`,
            icon: Truck,
            color: "text-sky-300",
          },
          {
            label: "Produse publicate",
            value: stats?.productsActive,
            note: stats && `${formatCount(stats.productsTotal)} în catalog`,
            icon: ShoppingBag,
            color: "text-emerald-300",
          },
          {
            label: "Plăți de verificat",
            value: stats?.paymentsFailed,
            note: stats && (stats.paymentsFailed ? "Necesită atenție" : "Totul este în regulă"),
            icon: stats?.paymentsFailed ? AlertTriangle : CheckCircle2,
            color: stats?.paymentsFailed ? "text-rose-300" : "text-emerald-300",
          },
        ].map(({ label, value, note, icon: Icon, color }) => (
          <article key={label} className={metricCard}>
            <h2 className="flex min-h-8 items-center gap-1.5 text-xs font-medium leading-tight text-slate-200">
              <Icon className={`size-4 shrink-0 ${color}`} aria-hidden="true" />
              {label}
            </h2>
            <p className="mt-1 text-xl font-bold leading-tight tabular-nums text-white sm:text-2xl">
              {value === undefined ? (isLoading ? "…" : "—") : formatCount(value)}
            </p>
            <p className="mt-0.5 text-[11px] leading-4 text-slate-400">
              {note ?? (isLoading ? "Se încarcă" : "Indisponibil")}
            </p>
          </article>
        ))}
      </section>

      {isError && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
          Datele operaționale nu au putut fi încărcate. Verifică autentificarea și conexiunea D1.
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[1.35fr_.65fr]">
        <section className="glass-card rounded-2xl p-4 md:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Necesită atenție</h2>
              <p className="mt-1 text-xs text-slate-500">Priorități calculate din datele reale.</p>
            </div>
            <AdminLink
              to="/admin/notifications"
              className="text-xs font-medium text-purple-300 hover:text-purple-200"
            >
              Toate alertele
            </AdminLink>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {attention.map(({ label, value, hint, path, icon: Icon, tone }) => (
              <AdminLink
                key={label}
                to={path}
                className={`group rounded-xl border p-4 transition hover:-translate-y-0.5 ${tone}`}
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-5 w-5" />
                  <span className="text-2xl font-bold text-white">
                    {value ?? (isLoading ? "…" : "—")}
                  </span>
                </div>
                <p className="mt-4 text-sm font-semibold text-white">{label}</p>
                <p className="mt-1 text-[11px] leading-4 text-slate-400">{hint}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold">
                  Deschide <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" />
                </span>
              </AdminLink>
            ))}
          </div>
        </section>

        <section className="glass-card rounded-2xl p-4 md:p-5">
          <h2 className="text-base font-semibold text-white">Acțiuni rapide</h2>
          <p className="mt-1 text-xs text-slate-500">Continuă un flux fără pași în plus.</p>
          <div className="mt-4 grid gap-2">
            {[
              { label: "Gestionează produsele", path: "/admin/products", icon: Package },
              { label: "Verifică SEO și indexarea", path: "/admin/seo", icon: Search },
              { label: "Vezi situația financiară", path: "/admin/financiar", icon: TrendingUp },
              { label: "Rapoarte și statistici", path: "/admin/statistics", icon: TrendingUp },
            ].map(({ label, path, icon: Icon }) => (
              <AdminLink
                key={label}
                to={path}
                className="group flex items-center justify-between rounded-lg border border-[#2b3950] bg-[#0d1727] px-3 py-2.5 text-xs font-medium text-slate-300 transition hover:border-purple-400/40 hover:text-white"
              >
                <span className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-purple-300" /> {label}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-600 transition group-hover:translate-x-0.5 group-hover:text-purple-300" />
              </AdminLink>
            ))}
          </div>
        </section>
      </div>

      <section
        aria-label="Fluxul magazinului"
        className="rounded-2xl border border-white/10 bg-white/[.045] p-4 md:p-5"
      >
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">Fluxul magazinului</h2>
            <p className="mt-1 text-xs text-slate-300">
              Operațiunile pe care le poți urmări în rolul tău.
            </p>
          </div>
          <span className="text-[11px] text-slate-400">Indicatori din sistemul intern</span>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-2">
          {workflow.map(({ label, detail, path, value, icon: Icon }) => (
            <AdminLink
              key={label}
              to={path}
              className="group flex min-w-0 items-start justify-between gap-2 rounded-xl border border-white/10 bg-[#0e1a2b] p-3 transition hover:border-amber-200/30 hover:bg-[#152238] focus-visible:outline-2 focus-visible:outline-amber-200"
            >
              <div className="min-w-0">
                <Icon className="mb-3 h-4 w-4 text-amber-200" />
                <p className="text-sm font-semibold text-white">{label}</p>
                <p className="mt-1 text-[11px] leading-4 text-slate-300">{detail}</p>
              </div>
              <span className="rounded-lg border border-white/10 bg-white/[.06] px-2 py-1 text-sm font-semibold tabular-nums text-white">
                {value ?? "—"}
              </span>
            </AdminLink>
          ))}
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
        <section className="glass-card rounded-2xl p-4 md:p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">Comenzi recente</h2>
              <p className="mt-1 text-xs text-slate-400">
                {stats
                  ? `${stats.ordersTotal} înregistrate · ${stats.ordersTotal - stats.ordersCancelled} neanulate · ${stats.ordersCancelled} anulate`
                  : "Ultimele intrări din toate canalele."}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Lista de mai jos arată cele mai recente șase comenzi. Graficul și veniturile
                folosesc intervalul selectat.
              </p>
            </div>
            <AdminLink
              to="/admin/orders"
              className="text-xs font-medium text-purple-300 hover:text-purple-200"
            >
              Vezi toate{stats ? ` (${stats.ordersTotal})` : ""}
            </AdminLink>
          </div>
          <div className="space-y-1.5">
            {(data?.recentOrders ?? []).slice(0, 6).map((order) => (
              <AdminLink
                key={order.id}
                to="/admin/orders"
                className="flex items-center justify-between gap-3 rounded-lg border border-transparent px-3 py-2.5 transition hover:border-[#334155] hover:bg-[#0f1929]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-white">
                      {order.customer}
                    </span>
                    <span className="rounded bg-purple-400/10 px-1.5 py-0.5 text-[9px] font-semibold text-purple-200">
                      {order.platform}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">
                    {order.orderNumber} · {order.products}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-xs font-semibold text-white">
                    {order.total.toLocaleString("ro-RO")} {order.currency}
                  </p>
                  <p className="text-[10px] text-slate-500">{order.status}</p>
                </div>
              </AdminLink>
            ))}
            {!isLoading && !(data?.recentOrders.length ?? 0) && (
              <div className="py-10 text-center text-sm text-slate-500">
                Nu există încă nicio comandă.
              </div>
            )}
          </div>
        </section>

        <section className="glass-card rounded-2xl p-4 md:p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">Canale de vânzare</h2>
              <p className="mt-1 text-xs text-slate-500">Comenzi și stare de conectare.</p>
            </div>
            <AdminLink
              to="/admin/platforms"
              className="text-xs font-medium text-purple-300 hover:text-purple-200"
            >
              Administrează
            </AdminLink>
          </div>
          <p className="mb-3 text-[11px] text-slate-400">
            Comenzi neanulate · întregul istoric. Citirea confirmată nu înseamnă că toate fluxurile
            furnizorului sunt active.
          </p>
          <div className="space-y-3">
            {channels.map((channel) => {
              const share = totalChannelOrders
                ? Math.round((channel.validOrdersCount / totalChannelOrders) * 100)
                : 0;
              return (
                <div key={channel.id}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-slate-300">
                      <span
                        className={`h-2 w-2 rounded-full ${channelColors[channel.code] ?? "bg-slate-500"}`}
                      />
                      {channel.name}
                    </span>
                    <span className="text-slate-500">
                      {channel.validOrdersCount} ·{" "}
                      {channel.syncError
                        ? "de verificat"
                        : channel.syncMode === "direct"
                          ? "direct"
                          : channel.lastSyncAt
                            ? "citire confirmată"
                            : "configurat"}
                    </span>
                  </div>
                  <p className="mb-1.5 text-[10px] leading-4 text-slate-400">
                    {channel.syncMode === "local_collector"
                      ? "Colector pe Mac · "
                      : channel.syncMode === "scheduled"
                        ? "Automat · "
                        : channel.syncMode === "paused"
                          ? "Automatizare oprită · "
                          : ""}
                    {channel.lastSyncAt
                      ? new Date(channel.lastSyncAt).toLocaleString("ro-RO")
                      : channel.syncMode === "direct"
                        ? "Comenzi salvate direct în magazin"
                        : "Fără citire de comenzi confirmată"}
                    {channel.syncError && (
                      <span className="text-amber-200"> · {channel.syncError}</span>
                    )}
                  </p>
                  <div className="h-1.5 overflow-hidden rounded-full bg-[#0d1727]">
                    <div
                      className={`h-full rounded-full ${channelColors[channel.code] ?? "bg-slate-500"}`}
                      style={{ width: `${Math.max(share, channel.validOrdersCount ? 4 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          {(data?.channels ?? []).some((channel) => !channels.includes(channel)) && (
            <details className="mt-3 rounded-lg border border-white/10 p-2.5 text-xs text-slate-400">
              <summary className="cursor-pointer text-slate-300">
                Alte canale · de configurat
              </summary>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {(data?.channels ?? [])
                  .filter((channel) => !channels.includes(channel))
                  .map((channel) => (
                    <li key={channel.id}>{channel.name} · fără comenzi importate</li>
                  ))}
              </ul>
            </details>
          )}
        </section>
      </div>

      <DeliveryMiniDashboard />
    </div>
  );
}
