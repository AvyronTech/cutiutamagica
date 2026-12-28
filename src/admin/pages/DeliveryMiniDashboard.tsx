import { defaultReportDays } from "@/admin/admin-preferences";
import { useContext, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { RefreshCw, Truck } from "lucide-react";
import { AdminAccessContext } from "@/admin/access-context";
import { useWorkspaceActive } from "@/admin/workspace-activity";
import { dashboardIntervals } from "@/admin/use-dashboard-order-trend";
import { getAdminCourierActivity } from "@/lib/commerce-admin-insights.functions";
import { formatMoney, type AnalyticsDays } from "@/lib/analytics-report";

export default function DeliveryMiniDashboard(props: { finance?: boolean; days?: AnalyticsDays }) {
  const permissions = useContext(AdminAccessContext);
  if (!permissions.includes("orders.read") || !permissions.includes("operations.read")) return null;
  return <DeliverySummary {...props} />;
}

function DeliverySummary({
  finance = false,
  days: selectedDays,
}: {
  finance?: boolean;
  days?: AnalyticsDays;
}) {
  const [interval, setInterval] = useState<AnalyticsDays>(defaultReportDays);
  const days = selectedDays ?? interval;
  const load = useServerFn(getAdminCourierActivity);
  const active = useWorkspaceActive();
  const query = useQuery({
    queryKey: ["admin", "courier-activity", days],
    queryFn: () => load({ data: { days } }),
    enabled: active,
    staleTime: 45_000,
  });
  const data = query.data;
  const total = (key: "awbs" | "delivered" | "inTransit" | "exceptions") =>
    data?.rows.reduce((sum, row) => sum + row[key], 0) ?? 0;
  const ron = (bani: number) => formatMoney(bani / 100, "RON");
  const cards = finance
    ? [
        [
          data?.costs.missing ? "Transport · estimare parțială" : "Transport · total orientativ",
          ron(data?.costs.indicativeBani ?? 0),
        ],
        ["Justificat în registru", ron(data?.costs.confirmedBani ?? 0)],
        [
          "Din comenzi anulate · orientativ",
          data?.costs.cancelledOrderMissing && !data.costs.cancelledOrderBani
            ? "De completat"
            : ron(data?.costs.cancelledOrderBani ?? 0),
        ],
        ["AWB-uri fără cost", String(data?.costs.missing ?? 0)],
      ]
    : [
        ["AWB-uri · toate canalele", String(total("awbs"))],
        ["Livrate", String(total("delivered"))],
        ["În tranzit", String(total("inTransit"))],
        ["Retururi / excepții", String(total("exceptions"))],
      ];
  return (
    <section
      aria-label={finance ? "Estimarea costurilor de transport" : "Livrări · toate canalele"}
      aria-busy={query.isFetching}
      className="space-y-2 rounded-xl border border-cyan-300/20 bg-[#101e2d] p-3 sm:p-4"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
          <Truck className="size-4 text-cyan-200" />
          {finance ? "Transport · estimare operațională" : "Livrări · toate canalele"}
        </h2>
        <div className="flex items-center gap-2">
          {!selectedDays && (
            <select
              aria-label="Perioada sumarului livrărilor"
              className="min-h-9 rounded-lg border border-white/15 bg-slate-950 px-2 text-xs text-white"
              value={days}
              onChange={(e) => setInterval(Number(e.target.value) as AnalyticsDays)}
            >
              {dashboardIntervals.map((option) => (
                <option key={option.days} value={option.days}>
                  {option.label}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            aria-label="Actualizează sumarul livrărilor"
            disabled={query.isFetching}
            className="grid size-9 place-items-center rounded-lg border border-white/15 text-cyan-200 disabled:opacity-50"
            onClick={() => void query.refetch()}
          >
            <RefreshCw className="size-3.5" />
          </button>
        </div>
      </header>
      {query.isError && (
        <p role="alert" className="text-xs text-rose-200">
          Actualizarea nu a reușit.{" "}
          {data ? "Valorile sunt cele încărcate anterior." : "Reîncearcă încărcarea."}
        </p>
      )}
      <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {cards.map(([label, amount]) => (
          <div
            key={label}
            className="min-w-0 rounded-lg border border-white/10 bg-white/[.025] px-2.5 py-2"
          >
            <dt className="text-[11px] leading-4 text-slate-300">{label}</dt>
            <dd className="mt-1 break-words text-base font-semibold tabular-nums text-white">
              {data ? amount : query.isError ? "—" : "…"}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap items-start justify-between gap-2 text-[11px] leading-4 text-slate-400">
        {finance ? (
          <details className="max-w-3xl">
            <summary className="min-h-8 cursor-pointer py-2 text-slate-300">
              Calcul și costuri comune · {data ? ron(data.costs.commonBani) : "—"}
            </summary>
            <p>
              Costuri pe AWB: registru, apoi suma la emitere sau cotația salvată, fără dublare.
              Costurile confirmate folosesc data documentului/debitului, inclusiv pentru AWB-uri mai
              vechi. Estimările folosesc data AWB. Costurile comenzilor anulate rămân incluse.
              Valorile lipsă nu sunt zero; totalul este incomplet până la reconciliere.
            </p>
          </details>
        ) : (
          <p className="max-w-3xl">
            SmartShip, SAMEDAY și AWB-uri marketplace, fără dubluri. După data înregistrării AWB;
            pentru marketplace, data comenzii. Statusurile sunt cele confirmate în sistem.
          </p>
        )}
        <Link
          to="/admin/shipping"
          className="inline-flex min-h-8 items-center font-semibold text-cyan-200 underline underline-offset-2"
        >
          Vezi livrările și costurile
        </Link>
      </div>
      {data &&
        !data.tracking.samedayConfigured &&
        data.rows.some((row) => row.service === "sameday_eawb") && (
          <p className="text-[11px] leading-4 text-amber-200">
            SAMEDAY: AWB-uri înregistrate; confirmările automate de preluare/livrare așteaptă
            accesul API oficial. Predarea declarată nu confirmă încasarea rambursului.
          </p>
        )}
      {data && (data.pipeline.awaitingAwb > 0 || data.pipeline.shippedWithoutAwb > 0) && (
        <p className="text-[11px] leading-4 text-slate-300">
          Coada curentă · {data.pipeline.awaitingAwb} comenzi în așteptarea unui AWB ·{" "}
          <span className={data.pipeline.shippedWithoutAwb ? "text-amber-200" : ""}>
            {data.pipeline.shippedWithoutAwb} expediate fără AWB salvat
          </span>
          . Independent de intervalul raportului.
        </p>
      )}
    </section>
  );
}
