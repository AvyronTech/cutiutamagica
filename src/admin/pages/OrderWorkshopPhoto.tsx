import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import PhotoEditor from "@/components/workshop/PhotoEditor";
import type { WorkshopPhotoPreview } from "@/lib/workshop-image";

type PhotoSlot = {
  finish: string;
  melody: string;
  width: number;
  height: number;
  photoStatus: string;
  editable: boolean;
};

export function OrderWorkshopPhoto({ orderId, onSaved }: { orderId: string; onSaved: () => void }) {
  const path = "/api/v1/admin/workshop/orders/" + encodeURIComponent(orderId) + "/photo";
  const [preview, setPreview] = useState<WorkshopPhotoPreview | null>(null);
  const [pending, setPending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const slot = useQuery({
    queryKey: ["admin", "order-workshop-photo", orderId],
    queryFn: async () => {
      const response = await fetch(path);
      if (!response.ok) throw new Error("Fișa de personalizare nu este disponibilă.");
      return ((await response.json()) as { data: PhotoSlot }).data;
    },
    retry: false,
  });
  const photo = slot.data;
  return (
    <section
      aria-label="Personalizare manuală"
      className="mb-4 space-y-2 rounded-xl border border-slate-700 bg-slate-900 p-3 text-sm text-slate-200"
    >
      <h2 className="font-semibold text-white">Personalizare manuală</h2>
      {slot.isPending && <p role="status">Verificăm fotografia…</p>}
      {slot.isError && <p role="alert">Fișa de personalizare nu este disponibilă.</p>}
      {photo && (
        <>
          <p className="text-xs text-slate-300">
            {photo.finish} · {photo.melody} · {photo.width} × {photo.height} mm
          </p>
          {photo.photoStatus === "ready" ? (
            <a
              href={path + "/image"}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-1.5 text-cyan-200 underline underline-offset-4"
            >
              <ExternalLink size={16} aria-hidden="true" /> Deschide fotografia salvată
            </a>
          ) : photo.editable ? (
            <form
              className="space-y-2"
              onSubmit={async (event) => {
                event.preventDefault();
                if (!preview || pending || busy) return;
                setBusy(true);
                setMessage("");
                try {
                  const response = await fetch(path, {
                    method: "POST",
                    headers: {
                      "content-type": "image/png",
                      "x-workshop-framing": JSON.stringify(preview.crop),
                    },
                    body: preview.blob,
                  });
                  const result = (await response.json()) as { error?: string };
                  if (!response.ok)
                    throw new Error(result.error ?? "Fotografia nu a putut fi salvată.");
                  setMessage("Fotografia și încadrarea au fost salvate.");
                  onSaved();
                  await slot.refetch();
                } catch (error) {
                  setMessage(
                    error instanceof Error ? error.message : "Fotografia nu a putut fi salvată.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              <fieldset disabled={busy} className="space-y-2">
                <PhotoEditor
                  label="Fotografia primită extern"
                  width={photo.width}
                  height={photo.height}
                  onPending={setPending}
                  onChange={setPreview}
                />
                <button
                  disabled={!preview || pending || busy}
                  className="min-h-10 rounded-lg bg-cyan-300 px-3 text-xs font-semibold text-slate-950 disabled:opacity-55"
                >
                  {busy ? "Se salvează…" : "Salvează fotografia încadrată"}
                </button>
              </fieldset>
            </form>
          ) : (
            <p className="text-xs text-slate-400">Fotografia nu este disponibilă.</p>
          )}
        </>
      )}
      {message && (
        <p role="status" className="text-xs text-slate-300">
          {message}
        </p>
      )}
    </section>
  );
}
