import { type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { getGrowthSettings, importTrafficMetrics } from "@/lib/growth.functions";
import GrowthSettings from "./GrowthSettings";
const action =
  "inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-600 px-3 text-sm text-slate-200 disabled:opacity-50";
function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-700 bg-slate-900 p-4">
      <h2 className="font-semibold text-white">{title}</h2>
      <p className="mt-1 text-sm text-slate-400">{description}</p>
      <div className="mt-3">{children}</div>
    </section>
  );
}
export default function TrafficSources() {
  const client = useQueryClient();
  const loadSettings = useServerFn(getGrowthSettings);
  const settings = useQuery({
    queryKey: ["admin", "growth"],
    queryFn: () => loadSettings(),
    staleTime: 30000,
  });
  const googleReady = Boolean(
    settings.data?.credentials.find((c) => c.provider === "google")?.configured,
  );
  const sync = useServerFn(importTrafficMetrics);
  const mutation = useMutation({
    mutationFn: sync,
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["admin", "analytics"] }),
        client.invalidateQueries({ queryKey: ["admin", "statistics-board"] }),
      ]);
      toast.success("Importul a fost finalizat. Rapoartele au fost actualizate.");
    },
    onError: () =>
      toast.error("Importul nu a reușit. Verifică accesul Google și proprietatea salvată."),
  });
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-white sm:text-2xl">Surse de trafic</h1>
      <Panel
        title="Actualizează datele din Google"
        description="Importă după salvarea proprietății și a accesului Google. O sesiune deschisă în browser nu conectează automat rapoartele."
      >
        <div className="flex flex-wrap gap-3">
          {(["gsc", "ga4"] as const).map((source) => (
            <button
              key={source}
              type="button"
              disabled={
                mutation.isPending ||
                !(source === "gsc"
                  ? settings.data?.traffic.gscProperty
                  : settings.data?.traffic.gaPropertyId) ||
                !googleReady
              }
              className={action}
              onClick={() => mutation.mutate({ data: { source } })}
            >
              <RefreshCw size={15} />
              {mutation.isPending && mutation.variables?.data.source === source
                ? "Se importă…"
                : `Importă din ${source === "gsc" ? "Search Console" : "Google Analytics"}`}
            </button>
          ))}
        </div>
        {!googleReady && (
          <p className="mt-3 text-sm text-amber-200">
            Importul necesită o proprietate salvată și acces Google configurat mai jos.
          </p>
        )}
        {mutation.isError && (
          <p role="alert" className="mt-3 text-sm text-rose-200">
            Importul nu a reușit. Datele ultimului import reușit sunt păstrate. Verifică
            proprietatea și tokenul Google cu acces de citire.
          </p>
        )}
        <p className="mt-3 text-xs leading-5 text-slate-400">
          Importul disponibil preia datele recente, până acum trei zile. Pentru 90 de zile sunt
          necesare importuri istorice; intervalul efectiv este afișat lângă fiecare indicator.
        </p>
      </Panel>
      <GrowthSettings section="traffic" embedded />
    </div>
  );
}
