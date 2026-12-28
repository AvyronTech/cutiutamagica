import { useContext } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";
import { AdminAccessContext } from "@/admin/access-context";
import { importTrafficMetrics } from "@/lib/growth.functions";
import { refreshTrafficReports } from "@/admin/report-sync";
import { formatDay } from "@/lib/analytics-report";

export default function TrafficSync({
  source,
  configured,
  property,
  settings = false,
}: {
  source: "ga4" | "gsc";
  configured: boolean | null;
  property: string;
  settings?: boolean;
}) {
  const permissions = useContext(AdminAccessContext);
  const client = useQueryClient();
  const sync = useServerFn(importTrafficMetrics);
  const mutation = useMutation({
    mutationFn: () => sync({ data: { source } }),
    onSettled: () => refreshTrafficReports(client, source),
  });
  const label = source === "gsc" ? "Search Console" : "Google Analytics";
  if (configured === null || !permissions.includes("integrations.read")) return null;
  const reason = !property
    ? "Lipsește identificatorul proprietății."
    : !configured
      ? "Accesul API Google nu este configurat."
      : "";
  const result = mutation.data;
  return (
    <div className="mt-3 space-y-2 text-xs leading-5">
      {reason && <p className="text-amber-200">{reason}</p>}
      {permissions.includes("integrations.write") && !reason && (
        <button
          type="button"
          disabled={mutation.isPending}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-cyan-300/30 bg-cyan-300/5 px-3 text-cyan-100 hover:bg-cyan-300/10 disabled:opacity-60"
          onClick={() => mutation.mutate()}
        >
          <RefreshCw size={14} className={mutation.isPending ? "animate-spin" : ""} />
          {mutation.isPending ? "Sincronizare…" : "Sincronizează " + label}
        </button>
      )}
      {mutation.isError && (
        <p role="alert" className="text-rose-200">
          Import nereușit. Verifică proprietatea și accesul de citire pentru {label}. Istoricul
          importat rămâne disponibil.
        </p>
      )}
      {result && (
        <p role="status" className="text-slate-200">
          {result.firstDay && result.lastDay
            ? `Import · ${result.days} zile raportate · ${formatDay(result.firstDay)} – ${formatDay(result.lastDay)}`
            : "Google nu a returnat zile noi. Istoricul a fost păstrat."}
        </p>
      )}
      {!settings && (reason || mutation.isError) && (
        <Link
          to="/admin/traffic-sources"
          className="inline-block text-cyan-200 underline underline-offset-4"
        >
          Verifică sursele de trafic
        </Link>
      )}
    </div>
  );
}
