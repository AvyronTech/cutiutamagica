import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Music2 } from "lucide-react";
import { LANDING_MUSIC_ADMIN, type LandingMusicAdminTrack } from "@/lib/landing-music";
import { AudioClipUpload } from "./AudioClipUpload";

const requestedTrack = {
  title: "Lindsey Stirling — Carol of the Bells",
  segment: { start: 20, duration: 145 },
};

async function request<T>(path = "", init?: RequestInit): Promise<T> {
  const response = await fetch(LANDING_MUSIC_ADMIN + path, init);
  const body = (await response.json()) as { data: T; error?: { message?: string } };
  if (!response.ok) throw new Error(body.error?.message ?? "Operațiunea a eșuat.");
  return body.data;
}

export default function LandingMusic() {
  const tracks = useQuery({
    queryKey: ["admin", "landing-music"],
    queryFn: () => request<LandingMusicAdminTrack[]>(),
  });
  const [title, setTitle] = useState("");
  const [selected, setSelected] = useState("");
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const current = tracks.data?.find((track) => track.id === selected);
  const active = tracks.data?.find((track) => track.active);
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
  function toggle(track: LandingMusicAdminTrack, enabled: boolean) {
    return save(async () => {
      await request("", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: track.id, active: enabled, rightsConfirmed: rights }),
      });
      setRights(false);
      return enabled
        ? "Melodia este disponibilă pe pagina de start."
        : "Melodia a fost dezactivată.";
    });
  }
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h1 className="flex items-center gap-2 text-2xl font-semibold">
        <Music2 aria-hidden /> Melodii fundal
      </h1>
      <p className="text-sm text-slate-300">
        Pe pagina de start, vizitatorul pornește melodia din butonul de volum. Fragmentul ales se
        repetă.
      </p>
      <section className="space-y-4 rounded-xl border border-slate-700 p-4">
        <h2 className="text-lg font-semibold">Adaugă o melodie</h2>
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
          className="min-h-11 rounded-lg border border-slate-600 px-4 text-sm"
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
      </section>
      <section className="space-y-3 rounded-xl border border-slate-700 p-4">
        <h2 className="text-lg font-semibold">Biblioteca de melodii</h2>
        {tracks.isPending && <p role="status">Se încarcă melodiile…</p>}
        {tracks.isError && (
          <p role="alert">
            Lista nu este disponibilă.{" "}
            <button className="underline" type="button" onClick={() => void tracks.refetch()}>
              Reîncearcă
            </button>
          </p>
        )}
        {tracks.data && (
          <>
            <p className="text-sm">
              {active ? `Activă · ${active.title}` : "Fundalul audio este oprit."}
            </p>
            {tracks.data.length > 0 && (
              <label className="block text-sm">
                Fragment pentru previzualizare
                <select
                  className="mt-1 block w-full rounded-lg border border-slate-600 bg-slate-950 p-3"
                  value={selected}
                  disabled={busy}
                  onChange={(event) => {
                    setSelected(event.target.value);
                    setRights(false);
                  }}
                >
                  <option value="">Alege o melodie</option>
                  {tracks.data.map((track) => (
                    <option key={track.id} value={track.id}>
                      {track.title} · {Math.round(track.duration)} s
                      {track.active ? " · activă" : ""}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </>
        )}
        {current && (
          <div className="space-y-3">
            <audio
              key={current.id}
              className="w-full"
              src={`${LANDING_MUSIC_ADMIN}/${current.id}`}
              aria-label={current.title}
              controls
              preload="none"
            />
            {!current.active && (
              <>
                <label className="flex min-h-11 items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={rights}
                    onChange={(event) => setRights(event.target.checked)}
                  />
                  Confirm că avem dreptul să difuzăm acest fragment pe magazin.
                </label>
                <button
                  type="button"
                  className="rounded-lg bg-cyan-300 px-4 py-3 font-semibold text-slate-950 disabled:opacity-50"
                  disabled={!rights || busy}
                  onClick={() => void toggle(current, true)}
                >
                  Activează melodia
                </button>
              </>
            )}
          </div>
        )}
        {active && (
          <button
            type="button"
            className="min-h-11 rounded-lg border border-slate-600 px-4"
            disabled={busy}
            onClick={() => void toggle(active, false)}
          >
            Oprește fundalul
          </button>
        )}
      </section>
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
