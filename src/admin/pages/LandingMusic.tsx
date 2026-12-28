import { useContext, useRef, useState } from "react";
import { AdminAccessContext } from "@/admin/access-context";
import { useQuery } from "@tanstack/react-query";
import { Music2, Plus, Trash2 } from "lucide-react";
import { LANDING_MUSIC_ADMIN, type LandingMusicAdminTrack } from "@/lib/landing-music";
import { AudioClipUpload } from "./AudioClipUpload";

const requestedTrack = {
  title: "Lindsey Stirling — Carol of the Bells",
  segment: { start: 20, duration: 145 },
};
const button =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-600 px-3 text-xs font-medium text-slate-100 hover:border-cyan-300/60 disabled:opacity-45";
const number = new Intl.NumberFormat("ro-RO");
function time(seconds: number) {
  const rounded = Math.round(seconds);
  if (rounded < 60) return `${rounded} s`;
  if (rounded < 3600) return `${Math.floor(rounded / 60)} min ${rounded % 60} s`;
  return `${Math.floor(rounded / 3600)} h ${Math.floor((rounded % 3600) / 60)} min`;
}
async function request<T>(path = "", init?: RequestInit): Promise<T> {
  const response = await fetch(LANDING_MUSIC_ADMIN + path, init);
  const body = (await response.json().catch(() => ({
    error: {
      message:
        response.status === 413
          ? "Fișier prea mare. Alege un fragment mai scurt."
          : "Serverul nu a răspuns în formatul așteptat. Verifică sesiunea și reîncearcă.",
    },
  }))) as { data: T; error?: { message?: string } };
  if (!response.ok || !("data" in body))
    throw new Error(body.error?.message ?? "Operațiunea a eșuat.");
  return body.data;
}

export default function LandingMusic() {
  const canEdit = useContext(AdminAccessContext).includes("integrations.write");
  const [days, setDays] = useState(30);
  const tracks = useQuery({
    queryKey: ["admin", "landing-music", days],
    queryFn: () => request<LandingMusicAdminTrack[]>(`?days=${days}`),
  });
  const [uploadKey, setUploadKey] = useState(0);
  const [title, setTitle] = useState("");
  const [selected, setSelected] = useState("");
  const [confirmedId, setConfirmedId] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const autoTitle = useRef("");
  const active = tracks.data?.filter((t) => t.active) ?? [];
  const current = tracks.data?.find((t) => t.id === selected) ?? tracks.data?.[0];
  function select(id: string) {
    setSelected(id);
    setConfirmedId("");
    setFailed(false);
    setMessage("");
  }
  async function save(operation: () => Promise<string>) {
    setBusy(true);
    setFailed(false);
    setMessage("");
    try {
      const result = await operation();
      await tracks.refetch();
      setMessage(result);
    } catch (error) {
      setFailed(true);
      setMessage(error instanceof Error ? error.message : "Încearcă din nou.");
    } finally {
      setBusy(false);
    }
  }
  async function toggle(track: LandingMusicAdminTrack, enabled: boolean) {
    await save(async () => {
      await request("", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: track.id,
          active: enabled,
          rightsConfirmed: track.builtIn || confirmedId === track.id,
        }),
      });
      setConfirmedId("");
      return enabled ? "Melodia a fost adăugată în playlist." : "Melodia rămâne în bibliotecă.";
    });
  }
  async function remove(track: LandingMusicAdminTrack) {
    if (!window.confirm(`Ștergi fișierul „${track.title}” din biblioteca de fundal?`)) return;
    await save(async () => {
      await request("/" + encodeURIComponent(track.id), { method: "DELETE" });
      setSelected("");
      setConfirmedId("");
      return "Fișierul audio a fost șters.";
    });
  }
  const totals = (tracks.data ?? []).reduce(
    (total, track) => ({
      starts: total.starts + track.starts,
      seconds: total.seconds + track.listenedSeconds,
      listened: total.listened + track.listenedSessions,
      completed: total.completed + track.completed,
    }),
    { starts: 0, seconds: 0, listened: 0, completed: 0 },
  );

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold text-white sm:text-2xl">
            <Music2 className="size-5 text-cyan-200" aria-hidden /> Melodii fundal
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            {tracks.data &&
              (active.length
                ? `Playlist în buclă · ${active.length} ${active.length === 1 ? "piesă" : "piese"} · ${time(active.reduce((sum, t) => sum + t.duration, 0))}`
                : "Fundalul audio este oprit.")}
          </p>
        </div>
        <label className="text-xs text-slate-300">
          Perioadă de analiză
          <select
            className="mt-1 block min-h-10 rounded-lg border border-slate-600 bg-slate-900 px-2.5 text-sm"
            value={days}
            onChange={(event) => setDays(Number(event.target.value))}
          >
            {[7, 30, 90].map((n) => (
              <option key={n} value={n}>
                {n} zile
              </option>
            ))}
          </select>
        </label>
      </header>
      {canEdit ? (
        <section className="space-y-3 rounded-xl border border-slate-700 bg-[#101a2b] p-4">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <Plus className="size-4 text-cyan-200" />
            Adaugă o melodie
          </h2>
          <label className="block text-sm">
            Titlul melodiei
            <input
              className="mt-1 block w-full rounded-lg border border-slate-600 bg-slate-950 p-3"
              placeholder="Automat din fișier"
              value={title}
              maxLength={120}
              disabled={busy}
              onChange={(event) => {
                autoTitle.current = "";
                setTitle(event.target.value);
              }}
            />
          </label>
          <button
            type="button"
            className={button}
            disabled={busy}
            onClick={() => {
              setTitle(requestedTrack.title);
              autoTitle.current = "";
            }}
          >
            Carol of the Bells · 0:20–2:45
          </button>
          <p className="text-xs leading-relaxed text-slate-400">
            Presetul completează titlul și intervalul pentru înregistrarea integrală. Alege fișierul
            audio de pe dispozitiv. După activare, piesa urmează după „Ceas de poveste”.
          </p>
          <AudioClipUpload
            key={uploadKey}
            onFileSelected={(name) => {
              const previousAutoTitle = autoTitle.current;
              const next = name
                .replace(/\.[^.]+$/, "")
                .replace(/[_]+/g, " ")
                .trim()
                .slice(0, 120);
              setTitle((previous) =>
                !previous.trim() || previous === previousAutoTitle ? next : previous,
              );
              autoTitle.current = next;
            }}
            background
            initialSegment={title === requestedTrack.title ? requestedTrack.segment : undefined}
            title="Alege și decupează fișierul"
            busy={busy}
            onUpload={(file) => {
              if (!title.trim()) {
                setFailed(true);
                setMessage("Completează titlul melodiei.");
                return;
              }
              void save(async () => {
                const result = await request<{ id: string }>("?" + new URLSearchParams({ title }), {
                  method: "POST",
                  headers: { "content-type": "audio/wav", "x-audio-size": String(file.size) },
                  body: file,
                });
                setUploadKey((k) => k + 1);
                autoTitle.current = "";
                setSelected(result.id);
                setTitle("");
                setConfirmedId("");
                return "Salvată în bibliotecă. Confirmă dreptul de difuzare la piesa selectată, apoi apasă „Adaugă în playlist”.";
              });
            }}
          />
        </section>
      ) : (
        <p className="text-sm text-slate-300">
          Ai acces de citire. Încărcarea și activarea necesită drept de editare a integrărilor.
        </p>
      )}
      {message && (
        <p
          role={failed ? "alert" : "status"}
          className={failed ? "text-rose-200" : "text-cyan-200"}
        >
          {message}
        </p>
      )}
      {tracks.isPending && (
        <p role="status" className="text-sm text-slate-400">
          Se încarcă melodiile…
        </p>
      )}
      {tracks.isError && (
        <p role="alert" className="text-sm text-rose-200">
          Biblioteca nu a putut fi încărcată.{" "}
          <button className="underline" onClick={() => void tracks.refetch()}>
            Reîncearcă
          </button>
        </p>
      )}
      {tracks.data && (
        <>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ["Porniri", number.format(totals.starts)],
              ["Timp total redat", time(totals.seconds)],
              ["Medie pe audiție", totals.listened ? time(totals.seconds / totals.listened) : "—"],
              ["Audiții integrale estimate", number.format(totals.completed)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-slate-700 bg-[#101a2b] p-3">
                <dt className="text-xs text-slate-400">{label}</dt>
                <dd className="mt-1 text-lg font-semibold text-white">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-slate-400">
            Statistici pentru redările de pe site cu acord de analiză. Previzualizările din
            dashboard sunt separate.
          </p>
          <section className="rounded-xl border border-slate-700 bg-[#101a2b] p-4">
            <h2 className="mb-3 text-base font-semibold text-white">Ordinea redării</h2>
            <p className="mb-3 text-xs leading-relaxed text-slate-300">
              După pornire, piesele active se aud pe rând. La final, lista se reia automat.
            </p>
            <ul className="space-y-2">
              {tracks.data.map((track, i) => (
                <li
                  key={track.id}
                  className={
                    track.active
                      ? "rounded-xl border border-cyan-300/25 bg-cyan-400/5 p-3"
                      : "rounded-xl border border-slate-700/80 p-3"
                  }
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-medium text-white">
                        {track.active && (
                          <span className="mr-2 inline-flex size-7 items-center justify-center rounded-full bg-cyan-300 text-xs font-bold text-slate-950">
                            {i + 1}
                          </span>
                        )}
                        {track.title}{" "}
                        {track.active && (
                          <span className="ml-1 rounded bg-emerald-300/10 px-2 py-1 text-xs text-emerald-200">
                            Activă
                          </span>
                        )}
                        {!track.active && (
                          <span className="text-xs text-slate-400">· În bibliotecă</span>
                        )}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {time(track.duration)} ·{" "}
                        {track.builtIn ? "Inclusă în magazin" : "Înregistrare"} ·{" "}
                        {number.format(track.starts)} porniri · {time(track.listenedSeconds)} redate
                      </p>
                    </div>
                    <button
                      className={button}
                      aria-expanded={current?.id === track.id}
                      disabled={busy}
                      onClick={() => select(track.id)}
                    >
                      {current?.id === track.id ? "Selectată" : "Selectează"}
                    </button>
                  </div>
                  {current?.id === track.id && (
                    <div className="mt-3 space-y-3">
                      <audio
                        key={track.id}
                        className="w-full min-w-0"
                        src={track.url}
                        aria-label={track.title}
                        controls
                        preload="none"
                      />
                      {canEdit && !track.active && !track.builtIn && (
                        <label className="flex items-start gap-2 text-xs text-slate-200">
                          <input
                            type="checkbox"
                            checked={confirmedId === track.id}
                            onChange={(event) =>
                              setConfirmedId(event.target.checked ? track.id : "")
                            }
                          />{" "}
                          Confirm dreptul de difuzare pe magazin.
                        </label>
                      )}
                      {canEdit && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            className={button}
                            disabled={
                              busy || (!track.active && !track.builtIn && confirmedId !== track.id)
                            }
                            onClick={() => void toggle(track, !track.active)}
                          >
                            {track.active ? "Scoate din playlist" : "Adaugă în playlist"}
                          </button>
                          {!track.builtIn && (
                            <button
                              className={`${button} text-rose-200`}
                              disabled={busy}
                              onClick={() => void remove(track)}
                            >
                              <Trash2 className="size-3" /> Șterge fișierul
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
