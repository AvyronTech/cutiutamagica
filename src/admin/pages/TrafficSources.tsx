import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getGrowthSettings } from "@/lib/growth.functions";
import TrafficSync from "./TrafficSync";
import GrowthSettings from "./GrowthSettings";
export default function TrafficSources() {
  const loadSettings = useServerFn(getGrowthSettings);
  const settings = useQuery({
    queryKey: ["admin", "growth"],
    queryFn: () => loadSettings(),
    staleTime: 30000,
  });
  const googleReady = Boolean(
    settings.data?.credentials.find((c) => c.provider === "google")?.configured,
  );
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-white sm:text-2xl">Surse de trafic</h1>
      <p className="text-sm leading-6 text-slate-300">
        Sincronizarea acoperă rapoartele de 7, 30 și 90 de zile, până ieri. Search Console
        furnizează doar zilele cu date finale. Google Analytics poate revizui valorile recente.
      </p>
      {settings.isPending && <p role="status">Verific sursele…</p>}
      {settings.isError && (
        <button className="text-cyan-200" onClick={() => void settings.refetch()}>
          Reîncearcă încărcarea surselor
        </button>
      )}
      {settings.data && (
        <div className="grid gap-3 md:grid-cols-2">
          {(["gsc", "ga4"] as const).map((source) => {
            const property =
              source === "gsc"
                ? settings.data.traffic.gscProperty
                : settings.data.traffic.gaPropertyId;
            return (
              <section key={source} className="rounded-xl border border-slate-700 bg-slate-900 p-4">
                <h2 className="font-semibold text-white">
                  {source === "gsc" ? "Google Search Console" : "Google Analytics 4"}
                </h2>
                <p className="mt-1 break-all text-sm text-slate-300">
                  {property || "Proprietate nesalvată"}
                </p>
                <TrafficSync
                  key={property}
                  source={source}
                  property={property}
                  configured={googleReady}
                  settings
                />
              </section>
            );
          })}
        </div>
      )}
      <GrowthSettings section="traffic" embedded />
    </div>
  );
}
