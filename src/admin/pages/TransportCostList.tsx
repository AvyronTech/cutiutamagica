import { defaultReportDays } from "@/admin/admin-preferences";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { getAdminCourierActivity } from "@/lib/commerce-admin-insights.functions";
import { dashboardIntervals } from "@/admin/use-dashboard-order-trend";
import { formatMoney, type AnalyticsDays } from "@/lib/analytics-report";
import { CarrierMark } from "@/admin/CarrierMark";

const serviceNames: Record<string, string> = {
  smartship: "SmartShip",
  sameday_eawb: "SAMEDAY eAWB",
  trendyol: "Trendyol",
  emag: "eMAG",
  manual: "Manual",
};
const methodNames: Record<string, string> = {
  home_delivery: "La adresă",
  locker: "Locker",
  easybox: "Locker",
  pickup: "Ridicare",
  courier: "Curier",
};
export default function TransportCostList({ onSelect }: { onSelect: (id: string) => void }) {
  const [days, setDays] = useState<AnalyticsDays>(defaultReportDays);
  const [missingOnly, setMissingOnly] = useState(false);
  const load = useServerFn(getAdminCourierActivity);
  const query = useQuery({
    queryKey: ["admin", "courier-activity", days],
    queryFn: () => load({ data: { days } }),
    staleTime: 45_000,
  });
  const list = (query.data?.shipments ?? []).filter((row) => !missingOnly || row.confirmed == null);
  const money = (bani: number) => formatMoney(bani / 100, "RON");
  return (
    <div className="space-y-2 rounded-xl border border-white/10 bg-white/[.025] p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-white">Fiecare transport · serviciu și cost</h3>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex min-h-9 items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={missingOnly}
              onChange={(e) => setMissingOnly(e.target.checked)}
            />
            Fără cost justificat
          </label>
          <select
            aria-label="Perioada costurilor pe transport"
            className="min-h-9 rounded-lg border border-white/15 bg-slate-950 px-2 text-xs text-white"
            value={days}
            onChange={(e) => setDays(Number(e.target.value) as AnalyticsDays)}
          >
            {dashboardIntervals.map((option) => (
              <option key={option.days} value={option.days}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      {query.isError && (
        <p role="alert" className="text-xs text-rose-200">
          Lista nu a putut fi actualizată.{" "}
          <button className="min-h-9 underline" onClick={() => void query.refetch()}>
            Reîncearcă
          </button>
        </p>
      )}
      {query.isPending ? (
        <p className="text-xs text-slate-400">Se încarcă transporturile…</p>
      ) : (
        <ul className="max-h-[34rem] space-y-2 overflow-y-auto overscroll-contain">
          {list.map((row) => {
            const cost =
              row.confirmed ?? row.issued ?? (row.status !== "cancelled" ? row.estimate : null);
            const source =
              row.confirmed != null
                ? "Justificat în registru"
                : row.issued != null
                  ? "Comunicat la emitere · de reconciliat"
                  : row.estimate != null && row.status !== "cancelled"
                    ? "Cotație estimativă"
                    : "Cost de completat";
            return (
              <li
                key={`${row.service}:${row.id}`}
                className="rounded-lg border border-white/10 bg-[#0d1727] p-2.5 text-xs text-slate-300"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <CarrierMark name={row.carrier} />
                    <div className="min-w-0">
                      <p className="break-words font-semibold text-white">
                        {row.order_number} · {row.carrier}
                      </p>
                      <p className="mt-1 break-all">AWB {row.awb}</p>
                      <p className="mt-1">
                        {serviceNames[row.service] ?? row.service} ·{" "}
                        {methodNames[row.delivery_type] ?? "Tip de livrare neprecizat"}
                        {row.order_cancelled ? " · Comandă anulată" : ""}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-white">
                      {cost != null ? money(cost) : "De completat"}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">{source}</p>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
                  <div className="text-[11px] leading-5 text-slate-400">
                    <p>
                      Transport pe comandă: {formatMoney(row.shipping_bani / 100, row.currency)} ·
                      nu este costul furnizorului.
                    </p>
                    {row.portal != null && (
                      <p className="text-amber-200">
                        Portal · {money(row.portal)}. Verifică decontul și ruta înainte de alocarea
                        costului.
                      </p>
                    )}
                  </div>
                  {["smartship", "sameday_eawb", "manual"].includes(row.service) ? (
                    <button
                      type="button"
                      className="min-h-9 rounded-lg border border-cyan-300/25 px-2.5 font-semibold text-cyan-200"
                      onClick={() => onSelect(row.id)}
                    >
                      Detalii / înregistrează cost
                    </button>
                  ) : (
                    <Link
                      to="/admin/orders"
                      search={{ orderId: row.order_id }}
                      className="inline-flex min-h-9 items-center text-cyan-200 underline"
                    >
                      Vezi comanda
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
          {query.data && !list.length && (
            <li className="py-3 text-center text-xs text-slate-400">
              Niciun transport pentru intervalul și filtrul ales.
            </li>
          )}
        </ul>
      )}
      <p className="text-[11px] leading-4 text-slate-400">
        Ultimele 100 de AWB-uri din interval; totalurile sunt calculate pe toate.
        Preluarea/predarea, returul, rambursul și abonamentele se păstrează ca poziții distincte în
        registrul de mai jos.
      </p>
    </div>
  );
}
