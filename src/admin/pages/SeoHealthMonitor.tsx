import { useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity, RefreshCw, ShieldCheck } from "lucide-react";
import { getSeoHealth, runSeoHealth } from "@/lib/seo-audit.functions";

const displayDate = (time: number | null | undefined) =>
  time
    ? new Date(time * 1000).toLocaleString("ro-RO", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: "Europe/Bucharest",
      })
    : "Neverificat";
const severityLabel = { critical: "Critical", high: "High", medium: "Medium", low: "Low" };
const severityColor = {
  critical: "text-rose-300",
  high: "text-orange-300",
  medium: "text-amber-200",
  low: "text-slate-300",
};

export default function SeoHealthMonitor() {
  const load = useServerFn(getSeoHealth),
    run = useServerFn(runSeoHealth),
    qc = useQueryClient();
  const [filter, setFilter] = useState<"active" | "resolved" | "all">("active");
  const [page, setPage] = useState(0),
    [target, setTarget] = useState("");
  const query = useQuery({
    queryKey: ["admin", "seo-health-monitor"],
    queryFn: () => load(),
    staleTime: 60_000,
    refetchInterval: (query) =>
      query.state.data?.pages.some((p) => p.lease_until && p.lease_until > Date.now() / 1000)
        ? 30_000
        : false,
  });
  const mutation = useMutation({
    mutationFn: (path?: string) => run({ data: { path } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "seo-health-monitor"] }),
  });
  const data = query.data;
  const active = data?.issues.filter((i) => i.resolved_at == null) ?? [];
  const selectedIssues =
    data?.issues.filter(
      (i) =>
        filter === "all" || (filter === "active" ? i.resolved_at == null : i.resolved_at != null),
    ) ?? [];
  const checked = data?.pages.filter((p) => p.last_checked_at !== null).length ?? 0;
  const gsc = data?.gsc.metrics ?? [];
  const metric = (key: string) => {
    const row = gsc.find((m) => m.metric === key);
    return row ? Number(row.total) : null;
  };
  const impressions = metric("impressions"),
    clicks = metric("clicks"),
    weighted = metric("weighted_position"),
    positionImpressions = metric("position_impressions");
  const number = (value: number | null) =>
    value === null ? "—" : value.toLocaleString("ro-RO", { maximumFractionDigits: 2 });
  return (
    <section
      className="space-y-4 rounded-xl border border-slate-700 bg-slate-900/60 p-4 sm:p-5"
      aria-labelledby="seo-health-title"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-xs font-medium text-cyan-300">
            <Activity size={15} /> Monitorizare incrementală
          </p>
          <h2 id="seo-health-title" className="mt-1 text-xl font-semibold">
            SEO Health Monitor
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            Verificări tehnice cu istoric de 30 zile. Auditul automat este distribuit în loturi
            mici, iar schimbările comerciale declanșează reverificarea paginilor afectate.
          </p>
        </div>
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-600 px-3 text-sm text-cyan-200 disabled:opacity-50"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          <RefreshCw size={15} /> Actualizează
        </button>
      </header>
      {query.isPending && (
        <p role="status" className="text-sm text-slate-300">
          Se citește istoricul verificărilor…
        </p>
      )}
      {query.isError && (
        <p role="alert" className="text-sm text-rose-200">
          Istoricul tehnic nu este disponibil momentan.
        </p>
      )}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ["URL-uri monitorizate", data.pages.length],
              ["URL-uri verificate", checked],
              [
                "Critical / High",
                active.filter((i) => i.severity === "critical" || i.severity === "high").length,
              ],
              ["Verificări în 30 zile", Number(data.history?.checks ?? 0)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border border-slate-700 bg-slate-950/60 p-3">
                <p className="text-xs text-slate-400">{label}</p>
                <p className="mt-1 text-xl font-semibold">{value}</p>
              </div>
            ))}
          </div>
          {data.canRun && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={mutation.isPending}
                onClick={() => mutation.mutate(undefined)}
                className="min-h-11 rounded-lg bg-cyan-700 px-4 text-sm font-medium disabled:opacity-50"
              >
                Solicită audit
              </button>
              <select
                aria-label="URL de reverificat"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                className="order-first min-h-11 min-w-0 max-w-full basis-full rounded-lg border border-slate-700 bg-slate-950 px-2 text-sm sm:order-none sm:basis-0 sm:flex-1"
              >
                <option value="">Alege URL pentru reverificare</option>
                {data.pages.map((p) => (
                  <option key={p.path} value={p.path}>
                    {p.path}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!target || mutation.isPending}
                onClick={() => mutation.mutate(target)}
                className="min-h-11 rounded-lg border border-cyan-300/40 px-4 text-sm text-cyan-200 disabled:opacity-50"
              >
                Reverifică URL
              </button>
              {mutation.data && (
                <p role="status" className="w-full text-xs text-cyan-200">
                  {mutation.data.limited
                    ? "Limita temporară de reverificare este activă."
                    : `${mutation.data.queued} verificări puse în coadă. Restul continuă în loturile programate.`}
                </p>
              )}
              {mutation.isError && (
                <p role="alert" className="w-full text-xs text-rose-200">
                  Cererea nu a putut fi programată. Verifică permisiunile și reîncearcă.
                </p>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">Probleme detectate</h3>
            <select
              aria-label="Filtrează problemele SEO"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value as typeof filter);
                setPage(0);
              }}
              className="min-h-10 rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm"
            >
              <option value="active">Active</option>
              <option value="resolved">Rezolvate prin verificare</option>
              <option value="all">Toate</option>
            </select>
          </div>
          {!checked ? (
            <p className="text-sm text-slate-300">
              Nu există încă o verificare finalizată. Rezultatele vor apărea pe măsură ce se
              procesează coada.
            </p>
          ) : selectedIssues.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-emerald-200">
              <ShieldCheck size={16} /> Nu există probleme în filtrul ales pentru verificările
              efectuate.
            </p>
          ) : null}
          <div className="space-y-2">
            {selectedIssues.slice(page * 8, (page + 1) * 8).map((i) => (
              <article
                key={i.path + ":" + i.code}
                className="rounded-lg border border-slate-700 bg-slate-950/40 p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className={`text-xs font-semibold ${severityColor[i.severity]}`}>
                    {severityLabel[i.severity]} ·{" "}
                    {i.resolved_at ? "Rezolvată prin reverificare" : "Activă"}
                  </p>
                  {data.canRun && !i.resolved_at && (
                    <button
                      type="button"
                      disabled={mutation.isPending}
                      onClick={() => mutation.mutate(i.path)}
                      className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs text-cyan-200 disabled:opacity-50"
                    >
                      Reverifică
                    </button>
                  )}
                </div>
                <h4 className="mt-1 font-medium">{i.description}</h4>
                <a
                  href={i.path}
                  target="_blank"
                  rel="noreferrer"
                  className="break-all text-xs text-cyan-200 underline"
                >
                  {i.path}
                </a>
                <p className="mt-2 text-sm text-slate-300">{i.cause}</p>
                <p className="text-xs text-slate-400">Impact: {i.impact}</p>
                <p className="mt-1 text-sm">{i.recommendation}</p>
                <p className="mt-2 text-xs text-slate-400">
                  Detectată {displayDate(i.first_detected_at)} · Ultima verificare{" "}
                  {displayDate(i.last_checked_at)}
                </p>
              </article>
            ))}
          </div>
          {selectedIssues.length > 8 && (
            <nav
              aria-label="Paginarea problemelor SEO"
              className="flex justify-center gap-3 text-sm"
            >
              <button
                disabled={!page}
                type="button"
                onClick={() => setPage((p) => p - 1)}
                className="disabled:opacity-40"
              >
                Înapoi
              </button>
              <span>
                {page + 1} / {Math.ceil(selectedIssues.length / 8)}
              </span>
              <button
                disabled={(page + 1) * 8 >= selectedIssues.length}
                type="button"
                onClick={() => setPage((p) => p + 1)}
                className="disabled:opacity-40"
              >
                Înainte
              </button>
            </nav>
          )}
          {data.crossIssues.length > 0 && (
            <div className="rounded-lg border border-amber-300/30 p-3">
              <h3 className="font-medium text-amber-200">Legături și metadate între pagini</h3>
              <p className="mt-1 text-xs text-slate-400">
                Comparații din ultimele observații ale inventarului complet.
              </p>
              {data.crossIssues.slice(0, 12).map(({ path, issue }) => (
                <p key={path + issue.code} className="mt-2 break-all text-sm">
                  {issue.description} ·{" "}
                  <a href={path} className="text-cyan-200 underline">
                    {path}
                  </a>{" "}
                  · {issue.recommendation}
                </p>
              ))}
            </div>
          )}
          <div className="rounded-lg border border-slate-700 p-3">
            <h3 className="font-semibold">Ultimele verificări tehnice</h3>
            <div className="max-h-64 overflow-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400">
                    <th className="py-2">URL</th>
                    <th>HTTP</th>
                    <th>Ultima verificare</th>
                  </tr>
                </thead>
                <tbody>
                  {[...data.pages]
                    .sort((a, b) => (b.last_checked_at ?? 0) - (a.last_checked_at ?? 0))
                    .map((p) => (
                      <tr key={p.path} className="border-t border-slate-800">
                        <td className="max-w-[200px] break-all py-2">
                          <a href={p.path} className="text-cyan-200">
                            {p.path}
                          </a>
                        </td>
                        <td>{p.last_status ?? "—"}</td>
                        <td>{displayDate(p.last_checked_at)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="rounded-lg border border-slate-700 p-3">
            <h3 className="font-semibold">Date confirmate de motoarele de căutare</h3>
            <p className="mt-1 text-xs text-slate-400">
              Search Console · proprietatea configurată în Trafic · ultimele 30 zile de date
              disponibile.
            </p>
            {gsc.length ? (
              <>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    ["Clickuri", number(clicks)],
                    ["Impresii", number(impressions)],
                    [
                      "CTR",
                      impressions && clicks !== null
                        ? number((100 * clicks) / impressions) + "%"
                        : "—",
                    ],
                    [
                      "Poziție medie",
                      weighted !== null && positionImpressions
                        ? number(weighted / positionImpressions)
                        : "—",
                    ],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-lg bg-slate-950 p-2">
                      <p className="text-xs text-slate-400">{label}</p>
                      <strong>{value}</strong>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-xs text-slate-400">
                  Ultimul import: {String(gsc[0].imported_at ?? "")}
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm">
                Nu s-au importat încă date GSC pentru proprietatea selectată în acest interval.
              </p>
            )}
            <p className="mt-3 text-xs text-slate-400">
              Starea indexării individuale, cuvintele cheie și diagnosticele de produs necesită
              datele raportate de furnizorii autorizați. Verificările tehnice de mai sus măsoară
              răspunsul site-ului.
            </p>
            <div className="mt-2 flex flex-wrap gap-3 text-sm text-cyan-200">
              <a href="https://search.google.com/search-console" target="_blank" rel="noreferrer">
                Search Console ↗
              </a>
              <a href="https://www.bing.com/webmasters/" target="_blank" rel="noreferrer">
                Bing Webmaster ↗
              </a>
              <a href="https://merchants.google.com/" target="_blank" rel="noreferrer">
                Merchant Center ↗
              </a>
              <a href="/admin/traffic-sources" className="underline">
                Date importate în Trafic
              </a>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
