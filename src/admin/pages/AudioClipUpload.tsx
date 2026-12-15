import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Music2, Upload } from "lucide-react";
import { encodeAudioClip } from "@/lib/audio-clip";
import { LANDING_MUSIC_MAX_SECONDS } from "@/lib/landing-music";

export function AudioClipUpload({
  busy,
  onUpload,
  title = "Melodia acestei cutiuțe",
  background = false,
  initialSegment,
}: {
  busy: boolean;
  onUpload: (file: File) => void;
  title?: string;
  background?: boolean;
  initialSegment?: { start: number; duration: number };
}) {
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null),
    [start, setStart] = useState(0),
    [duration, setDuration] = useState(20),
    [decoding, setDecoding] = useState(false),
    [error, setError] = useState("");
  const request = useRef(0);
  const [prepared, setPrepared] = useState<Blob | null>(null);
  const maxDuration = background ? LANDING_MUSIC_MAX_SECONDS : 30;
  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );
  const clip = useMemo(
    () =>
      buffer && !background
        ? encodeAudioClip(buffer, start, Math.min(duration, buffer.duration - start))
        : null,
    [background, buffer, start, duration],
  );
  const fragment = background ? prepared : clip;
  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (!fragment) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(fragment);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [fragment]);
  async function select(file: File) {
    const id = ++request.current;
    setError("");
    setBuffer(null);
    setPrepared(null);
    if (file.size > (background ? 64_000_000 : 30_000_000)) {
      setError(
        background ? "Alege un fișier de cel mult 64 MB." : "Alege un fișier de cel mult 30 MB.",
      );
      return;
    }
    setDecoding(true);
    let context: AudioContext | undefined;
    try {
      context = new AudioContext({ sampleRate: 44100 });
      const decoded = await context.decodeAudioData(await file.arrayBuffer());
      if (decoded.duration < 15 || decoded.duration > 600)
        throw new Error("Înregistrarea trebuie să aibă între 15 secunde și 10 minute.");
      if (id !== request.current) return;
      if (initialSegment && decoded.duration < initialSegment.start + initialSegment.duration)
        throw new Error(
          "Pentru intervalul 0:20–2:45, fișierul trebuie să ajungă cel puțin la 2:45.",
        );
      setStart(initialSegment?.start ?? 0);
      setDuration(
        initialSegment?.duration ?? Math.min(background ? 145 : 20, Math.floor(decoded.duration)),
      );
      setBuffer(decoded);
    } catch (e) {
      if (id === request.current)
        setError(
          e instanceof Error
            ? e.message
            : "Înregistrarea nu poate fi citită. Încearcă MP3, WAV sau M4A.",
        );
    } finally {
      await context?.close();
      if (id === request.current) setDecoding(false);
    }
  }
  return (
    <div className="space-y-4 rounded-2xl border border-slate-700 bg-[#101a2c] p-4 text-slate-100">
      <div>
        <h3 className="flex items-center gap-2 font-semibold">
          <Music2 size={18} />
          {title}
        </h3>
        <p className="mt-1 text-sm text-slate-300">
          {background
            ? "Alege un fișier autorizat. Fragmentul păstrează canalele stânga și dreapta în WAV PCM 24-bit."
            : "Încarcă înregistrarea reală. Alege un fragment de 15–30 secunde, apoi ascultă-l înainte de salvare."}
        </p>
      </div>
      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-cyan-300/40 bg-cyan-300/10 px-4 py-3 text-sm font-medium text-cyan-100 hover:bg-cyan-300/20">
        <Upload size={16} />
        Alege înregistrarea
        <input
          className="sr-only"
          type="file"
          accept="audio/*,.m4a"
          disabled={busy || decoding}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void select(f);
            e.target.value = "";
          }}
        />
      </label>
      {decoding && (
        <p role="status" className="flex gap-2 text-sm">
          <Loader2 className="animate-spin" size={16} />
          Pregătim înregistrarea…
        </p>
      )}
      {buffer && (
        <>
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="text-sm">
              Început: {start}s
              <input
                aria-label="Început fragment"
                className="w-full"
                type="range"
                min={0}
                max={Math.max(0, Math.floor(buffer.duration - duration))}
                step={1}
                value={start}
                disabled={busy}
                onChange={(e) => {
                  setPrepared(null);
                  setStart(Number(e.target.value));
                }}
              />
            </label>
            <label className="text-sm">
              Durată: {duration}s
              <input
                aria-label="Durată fragment"
                className="w-full"
                type="range"
                min={15}
                max={Math.min(maxDuration, Math.floor(buffer.duration))}
                step={1}
                value={duration}
                disabled={busy}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setPrepared(null);
                  setDuration(n);
                  setStart((v) => Math.min(v, Math.max(0, Math.floor(buffer.duration - n))));
                }}
              />
            </label>
          </div>
          {background && !prepared && (
            <button
              type="button"
              className="rounded-lg border border-cyan-300/40 px-4 py-3"
              disabled={busy}
              onClick={() => setPrepared(encodeAudioClip(buffer, start, duration, "stereo24"))}
            >
              Pregătește fragmentul
            </button>
          )}
          {preview && (
            <audio
              key={preview}
              src={preview}
              controls
              preload="metadata"
              className="w-full rounded-lg bg-slate-100"
            />
          )}
          <button
            type="button"
            disabled={busy || !fragment}
            className="rounded-lg bg-cyan-300 px-4 py-3 font-semibold text-slate-950 hover:bg-cyan-200 disabled:opacity-50"
            onClick={() => {
              if (fragment)
                onUpload(new File([fragment], "melodie-cutiuta.wav", { type: "audio/wav" }));
            }}
          >
            {busy ? "Se încarcă…" : "Salvează fragmentul"}
          </button>
          <p className="text-xs text-slate-300">
            După încărcare, selectează fragmentul din listă și activează afișarea publică.
          </p>
        </>
      )}
      {error && (
        <p role="alert" className="text-sm text-rose-200">
          {error}
        </p>
      )}
    </div>
  );
}
