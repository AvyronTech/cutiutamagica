import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { lazy, Suspense, useState } from "react";
import { ExternalLink, RefreshCw } from "lucide-react";
import { getStorefrontExperiences } from "@/lib/storefront-experiences.functions";
import { monitoredExperiencePages } from "@/lib/storefront-navigation";
import { eventLabels } from "@/lib/analytics-report";
import type { GrowthEventName } from "@/lib/growth-events";
import { journalLanguagePaths } from "@/features/journal/paths";
import { journalArticlePath } from "@/features/journal/logic";

const milestones: Partial<
  Record<(typeof monitoredExperiencePages)[number]["id"], GrowthEventName[]>
> = {
  "magic-gifts": ["gift_finder_started", "gift_finder_completed", "add_to_cart"],
  "magic-library": ["message_search", "message_compose", "message_to_card"],
  "magic-cards": ["personalization_start", "greeting_card_export", "greeting_card_added"],
  corporate: ["personalization_start", "corporate_quote_submitted"],
  gift: ["checkout_start", "audio_play"],
  home: ["magic_vote", "vote_notification_signup"],
  melodies: ["audio_play"],
  journal: ["journal_cta"],
};

const JournalEditor = lazy(() => import("./JournalEditor"));
const number = new Intl.NumberFormat("ro-RO");
const money = (bani: number, currency: string) =>
  new Intl.NumberFormat("ro-RO", { style: "currency", currency }).format(bani / 100);

export default function StorefrontExperiences() {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const load = useServerFn(getStorefrontExperiences);
  const query = useQuery({
    queryKey: ["admin", "storefront-experiences", days],
    queryFn: () => load({ data: { days } }),
    staleTime: 60_000,
  });
  const data = query.data;
  const count = (paths: readonly string[], event: string) =>
    data?.metrics
      .filter((row) => paths.includes(row.path) && row.event === event)
      .reduce((sum, row) => sum + row.count, 0) ?? 0;
  const pages = monitoredExperiencePages.map((page) => ({
    ...page,
    paths:
      page.id === "journal"
        ? [
            ...Object.keys(journalLanguagePaths),
            ...Object.values(journalLanguagePaths),
            ...(data?.articles ?? []).flatMap((article) => [
              journalArticlePath(article, "ro"),
              journalArticlePath(article, "en"),
            ]),
          ]
        : [page.ro, page.en],
  }));
  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 text-slate-100 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Pagini și experiențe</h1>
          <p className="mt-1 text-sm text-slate-400">
            Trafic măsurat cu acordul vizitatorilor, comenzi din fluxul de cadouri și verificări
            SEO.
          </p>
        </div>
        <div className="flex gap-2">
          <label className="sr-only" htmlFor="experience-period">
            Interval
          </label>
          <select
            id="experience-period"
            className="min-h-11 rounded-lg border border-slate-600 bg-slate-900 px-3"
            value={days}
            onChange={(e) => setDays(Number(e.target.value) as 7 | 30 | 90)}
          >
            <option value={7}>7 zile</option>
            <option value={30}>30 zile</option>
            <option value={90}>90 zile</option>
          </select>
          <button
            className="rounded-lg border border-slate-600 px-3"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
            aria-label="Actualizează"
          >
            <RefreshCw size={17} />
          </button>
        </div>
      </header>
      <Suspense fallback={<p>Se încarcă editorul…</p>}>
        <JournalEditor />
      </Suspense>
      {query.isPending && <p role="status">Se încarcă datele…</p>}
      {query.isError && (
        <p role="alert" className="rounded-xl border border-rose-500/40 p-4">
          Datele nu au putut fi verificate. Reîncearcă actualizarea.
        </p>
      )}
      {data && (
        <>
          <div className="grid gap-3 lg:grid-cols-3">
            {pages.map((page) => {
              const checks = data.checks.filter(
                (check) => page.paths.includes(check.path) && check.checkedAt != null,
              );
              const issues = data.seo
                .filter((issue) => page.paths.includes(issue.path))
                .reduce((sum, issue) => sum + issue.count, 0);
              return (
                <section
                  key={page.id}
                  className="min-w-0 space-y-3 rounded-xl border border-slate-700 bg-slate-900/70 p-4"
                >
                  <h2 className="font-semibold">{page.label}</h2>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      ["Afișări", count(page.paths, "page_view")],
                      ["Clickuri de navigare", count(page.paths, "navigation_click")],
                      ...(milestones[page.id] ?? []).map((event) => [
                        eventLabels[event],
                        count(page.paths, event),
                      ]),
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-lg bg-slate-950/60 p-3">
                        <p className="text-xs text-slate-400">{label}</p>
                        <p className="mt-1 text-xl font-semibold">{number.format(Number(value))}</p>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-slate-300">
                    {checks.length
                      ? `${checks.length}/${page.paths.length} URL-uri verificate • ${issues} probleme deschise`
                      : "Verificarea tehnică urmează să ruleze."}
                  </p>
                  <div className="flex flex-wrap gap-3 text-sm text-cyan-200">
                    <a
                      href={page.ro}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1"
                    >
                      RO <ExternalLink size={13} />
                    </a>
                    <a
                      href={page.en}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1"
                    >
                      EN <ExternalLink size={13} />
                    </a>
                    <Link to="/admin/seo">SEO Health Monitor</Link>
                  </div>
                </section>
              );
            })}
          </div>
          <section className="rounded-xl border border-slate-700 bg-slate-900/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">Cadou de departe · flux comercial</h2>
              <Link to="/admin/orders" className="text-sm text-cyan-200">
                Comenzi ↗
              </Link>
            </div>
            {data.orders.length ? (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {data.orders.map((row) => (
                  <div
                    key={`${row.status}-${row.fulfillment}-${row.payment}-${row.currency}`}
                    className="rounded-lg border border-slate-800 p-3 text-sm"
                  >
                    <p>
                      {row.status} · {row.fulfillment} · {row.payment}
                    </p>
                    <p className="mt-1 font-semibold">
                      {row.count} comenzi · {money(row.totalBani, row.currency)}
                    </p>
                    <p className="text-xs text-slate-400">
                      Încasări nete {money(row.receivedBani, row.currency)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-400">
                În intervalul selectat nu există comenzi înregistrate prin acest flux.
              </p>
            )}
            <p className="mt-3 text-xs text-slate-400">
              Fișa comenzii păstrează destinatarul, felicitările, parfumarea și datele de plată.
              Expedierea și facturarea folosesc fluxurile existente.
            </p>
          </section>
          <section className="rounded-xl border border-slate-700 bg-slate-900/70 p-4">
            <h2 className="font-semibold">Jurnal · articole publicate</h2>
            <div className="mt-3 grid gap-2 md:grid-cols-2">
              {data.articles.map((article) => {
                const paths = [
                  journalArticlePath(article, "ro"),
                  journalArticlePath(article, "en"),
                ];
                return (
                  <article key={article.id} className="rounded-lg border border-slate-800 p-3">
                    <h3 className="text-sm font-medium">{article.copy.ro.title}</h3>
                    <p className="mt-1 text-xs text-slate-400">
                      {article.published} · {count(paths, "page_view")} afișări ·{" "}
                      {count(paths, "navigation_click")} clickuri · {count(paths, "journal_cta")}{" "}
                      accesări CTA
                    </p>
                    <div className="mt-2 flex gap-3 text-xs text-cyan-200">
                      <a href={paths[0]} target="_blank" rel="noreferrer">
                        RO ↗
                      </a>
                      <a href={paths[1]} target="_blank" rel="noreferrer">
                        EN ↗
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
