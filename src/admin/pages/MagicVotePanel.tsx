import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { VoteCandidate } from "@/lib/magic-vote";
const url = "/api/v1/admin/magic-vote";
function CandidateEditor({
  candidate,
  refresh,
}: {
  candidate: VoteCandidate;
  refresh: () => Promise<unknown>;
}) {
  const [value, setValue] = useState(candidate),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const field = "w-full rounded border border-slate-600 bg-slate-900 p-2 text-sm text-white";
  async function save() {
    setBusy(true);
    setMessage("");
    try {
      const { votes: _votes, ...data } = value;
      void _votes;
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
      <fieldset disabled={busy} className="space-y-2">
        {(["title_ro", "title_en", "description_ro", "description_en", "image_url"] as const).map(
          (key) => (
            <label key={key} className="block text-xs text-slate-300">
              {
                {
                  title_ro: "Titlu RO",
                  title_en: "Titlu EN",
                  description_ro: "Descriere RO",
                  description_en: "Descriere EN",
                  image_url: "Imagine publică din bibliotecă (/products/… sau /media/…) ",
                }[key]
              }
              <input
                className={field}
                value={value[key]}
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
      </fieldset>
      <p role="status" className="mt-2 text-sm text-slate-300">
        {message}
      </p>
    </article>
  );
}
export function MagicVotePanel() {
  const query = useQuery({
    queryKey: ["admin", "magic-vote"],
    staleTime: 60000,
    retry: false,
    queryFn: async () => {
      const r = await fetch(url);
      if (!r.ok) throw Error();
      return ((await r.json()) as { data: VoteCandidate[] }).data;
    },
  });
  return (
    <details className="mt-5 rounded-xl border border-slate-700 p-4">
      <summary className="cursor-pointer text-lg font-semibold text-white">
        Magic Vote · Decide Magia
      </summary>
      <p className="my-3 text-sm text-slate-300">
        Trei propuneri, afișate după capitolul 04. Înlocuiește imaginea universală cu fotografia
        autorizată a modelului, completează ambele limbi și deschide votarea. Nu creează produse sau
        stocuri. Voturile sunt reale, nu se resetează. După primul vot, identitatea propunerii este
        blocată; poți închide votarea. Limitarea pe rețea poate include dispozitivele care folosesc
        aceeași conexiune.
      </p>
      {query.isPending ? (
        <p>Se încarcă…</p>
      ) : query.isError ? (
        <p role="alert">Propunerile nu pot fi încărcate.</p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-3">
          {query.data.map((c) => (
            <CandidateEditor
              key={c.id + "-" + c.version}
              candidate={c}
              refresh={() => query.refetch()}
            />
          ))}
        </div>
      )}
    </details>
  );
}
