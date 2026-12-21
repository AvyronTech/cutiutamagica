import { VoteNotificationControls } from "./VoteNotificationControls";
import { useQuery } from "@tanstack/react-query";
import { useContext, useState } from "react";
import { RefreshCw, Trophy, Vote, CalendarDays } from "lucide-react";
import { AdminAccessContext } from "@/admin/access-context";
import type { AdminVoteCandidate, VoteCandidate } from "@/lib/magic-vote";
const url = "/api/v1/admin/magic-vote";
function CandidateEditor({
  candidate,
  refresh,
}: {
  candidate: AdminVoteCandidate;
  refresh: () => Promise<unknown>;
}) {
  const canEdit = useContext(AdminAccessContext).includes("catalog.write");
  const [value, setValue] = useState<VoteCandidate>(candidate),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const field = "w-full rounded border border-slate-600 bg-slate-900 p-2 text-sm text-white";
  async function save() {
    setBusy(true);
    setMessage("");
    try {
      const {
        id,
        title_ro,
        title_en,
        description_ro,
        description_en,
        image_url,
        status,
        position,
        version,
      } = value;
      const data = {
        id,
        title_ro,
        title_en,
        description_ro,
        description_en,
        image_url,
        status,
        position,
        version,
      };
      const r = await fetch(url, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = (await r.json()) as { error?: { message: string } };
      if (!r.ok) throw Error(result.error?.message ?? "Salvarea nu a reușit.");
      await refresh();
      setMessage("Salvat.");
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="rounded-xl border border-slate-700 p-3">
      <div className="mb-3 flex items-center gap-3">
        <img width={64} height={64} src={value.image_url} alt="" />
        <strong>{candidate.votes} voturi reale</strong>
      </div>
      <fieldset disabled={busy || !canEdit} className="space-y-2">
        {(["title_ro", "title_en", "description_ro", "description_en", "image_url"] as const).map(
          (key) => (
            <label key={key} className="block text-xs text-slate-300">
              {
                {
                  title_ro: "Titlu RO",
                  title_en: "Titlu EN",
                  description_ro: "Descriere RO",
                  description_en: "Descriere EN",
                  image_url: "Imagine publică (/produse/… sau /media/…)",
                }[key]
              }
              <input
                className={field}
                value={value[key]}
                disabled={
                  (candidate.votes > 0 || Boolean(candidate.subscriptions)) &&
                  (key === "image_url" || key.startsWith("title"))
                }
                maxLength={key === "image_url" ? 500 : key.startsWith("title") ? 80 : 180}
                onChange={(e) => setValue({ ...value, [key]: e.target.value })}
              />
            </label>
          ),
        )}
        <label className="block text-xs text-slate-300">
          Stare
          <select
            className={field}
            value={value.status}
            onChange={(e) =>
              setValue({ ...value, status: e.target.value as VoteCandidate["status"] })
            }
          >
            <option value="draft">În pregătire</option>
            <option value="active">Votare deschisă</option>
            <option value="closed">Votare încheiată</option>
          </select>
        </label>
        <label className="block text-xs text-slate-300">
          Poziție
          <select
            className={field}
            value={value.position}
            onChange={(e) => setValue({ ...value, position: Number(e.target.value) })}
          >
            {[1, 2, 3].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <button
          className="rounded bg-amber-200 px-4 py-2 text-sm text-slate-950"
          type="button"
          onClick={() => void save()}
        >
          Salvează propunerea
        </button>
        {candidate.votes > 0 && (
          <p className="text-xs text-slate-400">
            Titlul și imaginea sunt protejate după primul vot.
          </p>
        )}
      </fieldset>
      <VoteNotificationControls candidate={candidate} refresh={refresh} />
      <p role="status" className="mt-2 text-sm text-slate-300">
        {message}
      </p>
    </article>
  );
}
const format = (count: number) => count.toLocaleString("ro-RO");
const states: Record<VoteCandidate["status"], string> = {
  draft: "În pregătire",
  active: "Votare deschisă",
  closed: "Votare încheiată",
};

export function MagicVotePanel() {
  const query = useQuery({
    queryKey: ["admin", "magic-vote"],
    staleTime: 30_000,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    retry: false,
    queryFn: async () => {
      const r = await fetch(url, { cache: "no-store" });
      if (!r.ok) throw Error();
      return ((await r.json()) as { data: AdminVoteCandidate[] }).data;
    },
  });
  const candidates = query.data ?? [];
  const total = candidates.reduce((sum, c) => sum + c.votes, 0);
  const last7 = candidates.reduce((sum, c) => sum + c.votes_7d, 0);
  const last30 = candidates.reduce((sum, c) => sum + c.votes_30d, 0);
  const maxVotes = Math.max(0, ...candidates.map((c) => c.votes));
  const leaders = candidates.filter((c) => maxVotes > 0 && c.votes === maxVotes);
  const statistics = [
    { label: "Voturi actuale · total", value: format(total), icon: Vote },
    { label: "Ultimele 7 zile", value: format(last7), icon: CalendarDays },
    { label: "Ultimele 30 de zile", value: format(last30), icon: CalendarDays },
    {
      label: "În fruntea votului",
      value: leaders.length > 1 ? "Egalitate" : (leaders[0]?.title_ro ?? "—"),
      icon: Trophy,
    },
  ];
  return (
    <div className="space-y-4 text-slate-200">
      <header className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 md:p-5">
        <div>
          <h1 className="text-xl font-semibold text-white md:text-2xl">Vot Cutiuța Următoare</h1>
          <p className="mt-1 text-sm text-slate-400">
            Rezultate Vot Magic · capitolul 05 al magazinului.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/#decide-magia"
            target="_blank"
            rel="noopener"
            className="rounded-lg border border-slate-600 px-3 py-2 text-sm text-amber-200"
          >
            Vezi secțiunea publică ↗
          </a>
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-600 px-3 py-2 text-sm"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            <RefreshCw size={15} className={query.isFetching ? "animate-spin" : ""} /> Actualizează
          </button>
        </div>
      </header>
      {query.isPending ? (
        <p>Se încarcă rezultatele…</p>
      ) : query.isError ? (
        <p role="alert">Rezultatele nu pot fi încărcate.</p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {statistics.map(({ label, value, icon: Icon }) => (
              <div key={label} className="glass-card min-w-0 rounded-xl p-3 md:p-4">
                <dt className="flex items-center gap-2 text-xs text-slate-400">
                  <Icon size={16} className="shrink-0 text-amber-200" aria-hidden />
                  {label}
                </dt>
                <dd className="mt-2 break-words text-xl font-semibold text-white tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <section
            className="glass-card rounded-xl p-4 md:p-5"
            aria-labelledby="vote-results-title"
          >
            <h2 id="vote-results-title" className="font-semibold text-white">
              Distribuția voturilor
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Actualizare la 30 de secunde. Voturile retrase sunt eliminate din rezultate.
            </p>
            <div className="mt-3 space-y-3">
              {[...candidates]
                .sort((a, b) => b.votes - a.votes || a.position - b.position)
                .map((c) => {
                  const share = total ? (c.votes / total) * 100 : 0;
                  return (
                    <article
                      key={c.id}
                      className="flex items-center gap-3 rounded-xl border border-slate-700/70 bg-slate-950/30 p-3"
                    >
                      <img
                        width={72}
                        height={72}
                        loading="lazy"
                        src={c.image_url}
                        alt={c.title_ro}
                        className="h-[62px] w-[62px] shrink-0 rounded-lg object-cover sm:h-[72px] sm:w-[72px]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                          <h3 className="font-medium text-white">
                            {c.title_ro}{" "}
                            {maxVotes > 0 && c.votes === maxVotes && (
                              <Trophy
                                size={14}
                                className="inline text-amber-200"
                                aria-label="În frunte"
                              />
                            )}
                          </h3>
                          <span className="text-sm font-semibold tabular-nums">
                            {format(c.votes)} {c.votes === 1 ? "vot" : "voturi"} ·{" "}
                            {share.toLocaleString("ro-RO", { maximumFractionDigits: 1 })}%
                          </span>
                        </div>
                        <div
                          role="progressbar"
                          aria-label={`Ponderea voturilor pentru ${c.title_ro}`}
                          aria-valuenow={Math.round(share)}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          className="mt-2 h-2 overflow-hidden rounded-full bg-slate-700/70"
                        >
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-600 to-amber-200 transition-[width] motion-reduce:transition-none"
                            style={{ width: `${share}%` }}
                          />
                        </div>
                        <p className="mt-2 text-xs text-slate-400">
                          {states[c.status]} · {format(c.votes_7d)} în 7 zile ·{" "}
                          {format(c.votes_30d)} în 30 zile · {format(c.subscriptions ?? 0)}{" "}
                          înscrieri la notificare
                        </p>
                        {c.last_vote_at && (
                          <p className="mt-1 text-[11px] text-slate-500">
                            Ultimul vot:{" "}
                            {new Date(c.last_vote_at).toLocaleString("ro-RO", {
                              timeZone: "Europe/Bucharest",
                              dateStyle: "short",
                              timeStyle: "short",
                            })}
                          </p>
                        )}
                      </div>
                    </article>
                  );
                })}
            </div>
          </section>
          <details className="glass-card rounded-xl p-4 md:p-5">
            <summary className="cursor-pointer font-semibold text-white">
              Configurare propuneri
            </summary>
            <p className="my-3 text-sm text-slate-400">
              Fiecare vizitator poate alege o singură cutiuță și își poate retrage propriul vot.
              Propunerile apar exclusiv în caruselul Vot Magic. Voturile mai vechi de 90 de zile
              rămân numai ca totaluri agregate.
            </p>
            <div className="grid gap-3 lg:grid-cols-3">
              {candidates.map((c) => (
                <CandidateEditor
                  key={c.id + "-" + c.version}
                  candidate={c}
                  refresh={() => query.refetch()}
                />
              ))}
            </div>
          </details>
        </>
      )}
    </div>
  );
}
