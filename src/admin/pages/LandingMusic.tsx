import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { Music2, Play, Trash2 } from "lucide-react";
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
  const body = (await response.json()) as { data: T; error?: { message?: string } };
  if (!response.ok) throw new Error(body.error?.message ?? "Operațiunea a eșuat.");
  return body.data;
}

export default function LandingMusic() {
  const [days, setDays] = useState(30);
  const tracks = useQuery({
    queryKey: ["admin", "landing-music", days],
    queryFn: () => request<LandingMusicAdminTrack[]>(`?days=${days}`),
  });
  const [title, setTitle] = useState("");
  const [selected, setSelected] = useState("");
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const player = useRef<HTMLAudioElement>(null);
  const active = tracks.data?.find((track) => track.active);
  const current = tracks.data?.find((track) => track.id === selected) ?? active ?? tracks.data?.[0];
  function listen(track: LandingMusicAdminTrack) {
    flushSync(() => {
      setSelected(track.id);
      setRights(false);
      setFailed(false);
      setMessage("");
    });
    void player.current?.play().catch(() => {
      setFailed(true);
      setMessage("Fragmentul nu poate fi redat. Verifică dacă fișierul este disponibil.");
    });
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
          rightsConfirmed: track.builtIn || rights,
        }),
      });
      setRights(false);
      return enabled ? "Melodia este activă pe pagina de start." : "Fundalul audio este oprit.";
    });
  }
  async function remove(track: LandingMusicAdminTrack) {
    if (!window.confirm(`Ștergi fișierul „${track.title}” din biblioteca de fundal?`)) return;
    await save(async () => {
      await request("/" + encodeURIComponent(track.id), { method: "DELETE" });
      setSelected("");
      setRights(false);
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
            {active ? `Activă pe pagina de start · ${active.title}` : "Fundalul audio este oprit."}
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
              [
                "Medie pe sesiune măsurată",
                totals.listened ? time(totals.seconds / totals.listened) : "—",
              ],
              ["Sesiuni cu durata fragmentului", number.format(totals.completed)],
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
            <h2 className="mb-3 text-base font-semibold text-white">Biblioteca de melodii</h2>
            <ul className="space-y-2">
              {tracks.data.map((track) => (
                <li key={track.id} className="rounded-lg border border-slate-700/80 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-medium text-white">
                        {track.title}{" "}
                        {track.active && (
                          <span className="ml-1 rounded bg-emerald-300/10 px-2 py-1 text-xs text-emerald-200">
                            Activă
                          </span>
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
                      onClick={() => listen(track)}
                    >
                      <Play className="size-3" /> Ascultă
                    </button>
                  </div>
                  {current?.id === track.id && (
                    <div className="mt-3 space-y-3">
                      <audio
                        key={track.id}
                        ref={player}
                        className="w-full"
                        src={track.url}
                        aria-label={track.title}
                        controls
                        preload="none"
                      />
                      {!track.active && !track.builtIn && (
                        <label className="flex items-start gap-2 text-xs text-slate-200">
                          <input
                            type="checkbox"
                            checked={rights}
                            onChange={(event) => setRights(event.target.checked)}
                          />{" "}
                          Confirm dreptul de difuzare pe magazin.
                        </label>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <button
                          className={button}
                          disabled={busy || (!track.active && !track.builtIn && !rights)}
                          onClick={() => void toggle(track, !track.active)}
                        >
                          {track.active ? "Oprește fundalul" : "Activează melodia"}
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
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      <details className="space-y-3 rounded-xl border border-slate-700 bg-[#101a2b] p-4">
        <summary className="cursor-pointer text-sm font-semibold text-white">
          Adaugă o melodie
        </summary>
        <label className="block text-sm">
          Titlul melodiei
          <input
            className="mt-1 block w-full rounded-lg border border-slate-600 bg-slate-950 p-3"
            value={title}
            maxLength={120}
            disabled={busy}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <button
          type="button"
          className={button}
          disabled={busy}
          onClick={() => setTitle(requestedTrack.title)}
        >
          Preset Carol of the Bells · 0:20–2:45
        </button>
        <AudioClipUpload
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
                headers: { "content-type": "audio/wav" },
                body: file,
              });
              setSelected(result.id);
              setTitle("");
              setRights(false);
              return "Fragmentul a fost salvat privat.";
            });
          }}
        />
      </details>
      {message && (
        <p
          role={failed ? "alert" : "status"}
          className={failed ? "text-rose-200" : "text-cyan-200"}
        >
          {message}
        </p>
      )}
    </div>
  );
}
