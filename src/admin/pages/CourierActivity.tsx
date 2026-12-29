import { useWorkspaceActive } from "@/admin/workspace-activity";
import { defaultReportDays } from "@/admin/admin-preferences";
import { useContext, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpRight } from "lucide-react";
import { AdminAccessContext } from "@/admin/access-context";
import { getAdminSmartShipAccountOverview } from "@/lib/admin.functions";
import { CarrierMark, carrierBrand } from "@/admin/CarrierMark";
import { dashboardIntervals } from "@/admin/use-dashboard-order-trend";
import { formatCount, formatMoney, type AnalyticsDays } from "@/lib/analytics-report";
import { getAdminCourierActivity } from "@/lib/commerce-admin-insights.functions";

const serviceLabels: Record<string, string> = {
  smartship: "SmartShip",
  sameday_eawb: "SAMEDAY eAWB",
  emag: "eMAG",
  trendyol: "Trendyol",
  manual: "Înregistrare manuală",
};
const ron = (bani: number) => formatMoney(bani / 100, "RON");
const metrics = {
  awbs: 0,
  delivered: 0,
  inTransit: 0,
  exceptions: 0,
  cancelled: 0,
  rated: 0,
  documented: 0,
  documentedBani: 0,
  billedBani: 0,
  estimated: 0,
  estimatedBani: 0,
};

export default function CourierActivity({ billing = false }: { billing?: boolean }) {
  const load = useServerFn(getAdminCourierActivity);
  const [days, setDays] = useState<AnalyticsDays>(defaultReportDays);
  const queryActive = useWorkspaceActive();
  const query = useQuery({
    enabled: queryActive,
    queryKey: ["admin", "courier-activity", days],
    queryFn: () => load({ data: { days } }),
    staleTime: 45_000,
  });
  const total = { ...metrics };
  const groups = new Map<string, { carrier: string; service: string } & typeof metrics>();
  for (const row of query.data?.rows ?? []) {
    const carrier = carrierBrand(row.carrier)?.name ?? row.carrier;
    const key = `${row.service}:${carrier}`;
    const group = groups.get(key) ?? { carrier, service: row.service, ...metrics };
    for (const field of Object.keys(metrics) as Array<keyof typeof metrics>) {
      total[field] += row[field];
      group[field] += row[field];
    }
    groups.set(key, group);
  }

  return (
    <section
      aria-label="Expedieri și costuri de curierat"
      aria-busy={query.isFetching}
      className="glass-card space-y-3 rounded-2xl p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-white">Expedieri și costuri de curierat</h2>
          <p className="mt-0.5 text-xs text-slate-300">
            Costurile înregistrate în registru, sumele comunicate la emiterea AWB și cotațiile
            păstrate.
          </p>
        </div>
        <select
          aria-label="Perioada curieratului"
          className="min-h-10 rounded-lg border border-slate-600 bg-[#0d1727] px-2 text-sm text-slate-100"
          value={days}
          onChange={(event) => setDays(Number(event.target.value) as AnalyticsDays)}
        >
          {dashboardIntervals.map(({ days, label }) => (
            <option value={days} key={days}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {query.isError && !query.data ? (
        <p role="alert" className="text-sm text-rose-200">
          Datele de curierat nu sunt disponibile.{" "}
          <button type="button" className="min-h-9 underline" onClick={() => void query.refetch()}>
            Reîncearcă
          </button>
        </p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-1.5 lg:grid-cols-4">
            {[
              [
                "AWB-uri înregistrate",
                formatCount(total.awbs),
                `${formatCount(total.inTransit)} în tranzit`,
              ],
              [
                "Livrate",
                formatCount(total.delivered),
                `${formatCount(total.exceptions)} excepții sau retururi · ${formatCount(total.cancelled)} anulate`,
              ],
              [
                "Cost înregistrat / la emitere",
                total.rated ? ron(total.billedBani) : "—",
                total.rated
                  ? `${formatCount(total.rated)}/${formatCount(total.awbs)} AWB · medie ${ron(total.billedBani / total.rated)}`
                  : "Fără cost înregistrat",
              ],
              [
                "Cotații disponibile",
                total.estimated ? ron(total.estimatedBani) : "—",
                total.estimated
                  ? `${formatCount(total.estimated)} AWB cu estimare`
                  : "Fără estimări salvate",
              ],
            ].map(([label, amount, hint]) => (
              <div
                key={label}
                className="min-w-0 rounded-lg border border-white/10 bg-[#0d1727] px-2.5 py-2"
              >
                <dt className="text-xs text-slate-300">{label}</dt>
                <dd>
                  <span className="mt-0.5 block break-words text-base font-semibold tabular-nums text-white sm:text-lg">
                    {query.data ? amount : "…"}
                  </span>
                  {query.data && (
                    <span className="mt-0.5 block text-[11px] leading-4 text-slate-400">
                      {hint}
                    </span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          {query.data && groups.size === 0 && (
            <p className="text-xs text-slate-300" role="status">
              Nu există AWB-uri în perioada selectată.
            </p>
          )}
          {groups.size > 0 && (
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {[...groups.values()]
                .sort((first, second) => second.awbs - first.awbs)
                .map((group) => (
                  <li
                    key={`${group.service}:${group.carrier}`}
                    className="flex min-w-0 items-center gap-2.5 rounded-xl border border-white/10 bg-white/[.035] p-2.5"
                  >
                    <CarrierMark name={group.carrier} />
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-xs font-semibold text-white">
                        {group.carrier}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-4 text-slate-400">
                        {serviceLabels[group.service] ?? group.service} · {formatCount(group.awbs)}{" "}
                        AWB · {formatCount(group.delivered)} livrate
                      </p>
                    </div>
                    <div className="min-w-0 shrink-0 text-right">
                      <p className="text-xs font-medium text-slate-200">
                        {group.rated
                          ? ron(group.billedBani)
                          : group.estimated
                            ? ron(group.estimatedBani)
                            : "—"}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {group.documented === group.rated && group.rated > 0
                          ? "registru"
                          : group.rated
                            ? "registru / emitere"
                            : group.estimated
                              ? "estimat"
                              : "cost lipsă"}
                      </p>
                    </div>
                  </li>
                ))}
            </ul>
          )}
          {query.data && (
            <p className="text-[11px] leading-4 text-slate-300">
              Costuri comune / nealocate: {ron(query.data.costs.commonBani)} · separat de sumele pe
              AWB. {query.data.costs.missing} AWB-uri fără cost; valorile lipsă nu sunt zero.
            </p>
          )}
          <p className="text-[11px] leading-4 text-slate-400">
            După data AWB înregistrat sau, pentru AWB-urile marketplace, data comenzii. Pentru
            reconcilierea plăților folosește facturile și deconturile curierului.
          </p>
        </>
      )}
      {billing && <CourierAccountDocuments />}
      {billing && (
        <Link
          to="/admin/shipping"
          hash="cont-smartship"
          className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-cyan-200 hover:underline"
        >
          Facturi și deconturi SmartShip <ArrowUpRight className="size-3.5" />
        </Link>
      )}
    </section>
  );
}

function CourierAccountDocuments() {
  const permissions = useContext(AdminAccessContext);
  const allowed = permissions.includes("integrations.read") && permissions.includes("reports.read");
  const [opened, setOpened] = useState(false);
  const load = useServerFn(getAdminSmartShipAccountOverview);
  const queryActive = useWorkspaceActive();
  const query = useQuery({
    queryKey: ["admin", "smartship-account-overview"],
    queryFn: () => load(),
    enabled: queryActive && allowed && opened,
    staleTime: 60_000,
    retry: false,
  });
  if (!allowed) return null;
  const documents = query.data?.invoices?.recent;
  const payouts = query.data?.payouts?.recent;
  return (
    <details
      className="rounded-lg border border-white/10 bg-white/[.035] p-2.5"
      onToggle={(event) => {
        if (event.currentTarget.open) setOpened(true);
      }}
    >
      <summary className="cursor-pointer rounded text-xs font-semibold text-slate-200">
        Documente recente din contul SmartShip
      </summary>
      {opened && (
        <div className="mt-2 grid gap-2 text-xs text-slate-300 sm:grid-cols-2">
          {query.isError ? (
            <p role="alert">
              Contul SmartShip nu a putut fi citit.{" "}
              <button
                type="button"
                className="min-h-9 underline"
                onClick={() => void query.refetch()}
              >
                Reîncearcă
              </button>
            </p>
          ) : query.isPending ? (
            <p role="status">Se verifică facturile și deconturile…</p>
          ) : (
            <>
              <div>
                <h3 className="font-semibold text-white">Facturi de transport</h3>
                {documents?.length ? (
                  <ul className="mt-1 space-y-1">
                    {documents.map((invoice, index) => (
                      <li key={`${invoice.number}-${index}`} className="break-words">
                        {invoice.number} · {invoice.date} ·{" "}
                        {formatMoney(invoice.amount, invoice.currency)}
                        {invoice.pdfUrl && (
                          <a
                            className="ml-1.5 text-cyan-200 underline"
                            href={invoice.pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            PDF
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-slate-400">
                    {documents ? "Nicio factură recentă." : "Facturile sunt indisponibile."}
                  </p>
                )}
              </div>
              <div>
                <h3 className="font-semibold text-white">Deconturi de ramburs</h3>
                {payouts?.length ? (
                  <ul className="mt-1 space-y-1">
                    {payouts.map((payout, index) => (
                      <li key={`${payout.number}-${index}`} className="break-words">
                        {payout.number} · {payout.date} · {formatMoney(payout.amount, "RON")} ·{" "}
                        {formatCount(payout.awbCount)} AWB
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-slate-400">
                    {payouts ? "Niciun decont recent." : "Deconturile sunt indisponibile."}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </details>
  );
}
