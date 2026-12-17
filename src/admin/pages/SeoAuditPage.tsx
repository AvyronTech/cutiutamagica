import SeoHealthMonitor from "./SeoHealthMonitor";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertCircle, CheckCircle2, ExternalLink, RefreshCw, SearchCheck } from "lucide-react";
import { getSeoAudit } from "@/lib/seo-audit.functions";

export default function SeoAuditPage() {
  const load = useServerFn(getSeoAudit);
  const query = useQuery({
    queryKey: ["admin", "seo-audit"],
    queryFn: () => load(),
    staleTime: 60_000,
  });
  const audit = query.data;
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 text-slate-100 sm:px-6">
      <header className="rounded-2xl border border-cyan-300/20 bg-gradient-to-br from-slate-900 to-slate-950 p-5 sm:p-7">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-cyan-300">
          <SearchCheck size={16} /> Vizibilitate organică
        </p>
        <h1 className="mt-3 text-2xl font-semibold sm:text-3xl">SEO și indexare</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">
          Auditul citește catalogul publicat și ghidurile existente. Arată lipsurile pe care le
          putem corecta în magazin; indexarea efectivă se confirmă în Google Search Console.
        </p>
        <button
          type="button"
          onClick={() => {
            void query.refetch();
          }}
          disabled={query.isFetching}
          className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg border border-cyan-300/40 px-4 text-sm font-medium text-cyan-200 hover:bg-cyan-300/10 disabled:opacity-50"
        >
          <RefreshCw size={16} /> Reverifică datele catalogului
        </button>
      </header>

      <SeoHealthMonitor />
      {query.isPending ? (
        <p role="status" className="text-sm text-slate-300">
          Se verifică produsele și ghidurile…
        </p>
      ) : null}
      {query.isError ? (
        <p
          role="alert"
          className="rounded-lg border border-rose-400/30 bg-rose-950/30 p-4 text-sm text-rose-200"
        >
          Auditul nu a putut citi catalogul. Reîncearcă după verificarea conexiunii D1.
        </p>
      ) : null}
      {audit ? (
        <>
          <section aria-label="Rezumat audit" className="grid gap-3 sm:grid-cols-4">
            {[
              ["Produse publicate", audit.productCount],
              ["Ghiduri", audit.guideCount],
              ["Probleme critice", audit.criticalCount],
              ["Îmbunătățiri", audit.improvementCount],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-slate-700 bg-slate-900/70 p-4">
                <p className="text-xs text-slate-400">{label}</p>
                <p className="mt-2 text-3xl font-semibold text-white">{value}</p>
              </div>
            ))}
          </section>
          <section
            aria-labelledby="seo-findings"
            className="rounded-xl border border-slate-700 bg-slate-900/60 p-5"
          >
            <h2 id="seo-findings" className="text-lg font-semibold">
              Corecții recomandate
            </h2>
            {audit.findings.length ? (
              <ul className="mt-4 space-y-3">
                {audit.findings.map((finding, index) => (
                  <li
                    key={`${finding.title}-${index}`}
                    className="rounded-lg border border-slate-700 bg-slate-950/50 p-4"
                  >
                    <div className="flex items-start gap-3">
                      {finding.severity === "critical" ? (
                        <AlertCircle className="mt-0.5 shrink-0 text-rose-300" size={18} />
                      ) : (
                        <AlertCircle className="mt-0.5 shrink-0 text-amber-300" size={18} />
                      )}
                      <div>
                        <h3 className="font-medium text-white">{finding.title}</h3>
                        <p className="mt-1 text-sm text-slate-300">{finding.detail}</p>
                        <p className="mt-2 text-sm text-cyan-200">{finding.action}</p>
                        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
                          {finding.adminPath && (
                            <a
                              href={finding.adminPath}
                              className="text-xs font-semibold text-cyan-200 underline underline-offset-2"
                            >
                              Corectează în fișa produsului
                            </a>
                          )}
                          {finding.path && (
                            <a
                              href={finding.path}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-slate-300 underline underline-offset-2"
                            >
                              Vezi pagina publică <ExternalLink size={13} />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 flex items-center gap-2 text-sm text-emerald-200">
                <CheckCircle2 size={17} /> Nu s-au găsit lipsuri în câmpurile auditate.
              </p>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
