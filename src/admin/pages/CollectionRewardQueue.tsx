import { useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { reviewApi } from "@/lib/reviews";
type Submission = {
  id: string;
  collectionName: string;
  modelsJson: string;
  note: string;
  status: "pending" | "approved" | "rejected";
  moderationNote: string | null;
  version: number;
  createdAt: string;
  displayName: string;
  photosJson: string;
};
const endpoint = "/api/v1/admin/rewards/collections";
export default function CollectionRewardQueue() {
  const client = useQueryClient(),
    [filter, setFilter] = useState<"all" | "pending" | "approved" | "rejected">("pending"),
    [notes, setNotes] = useState<Record<string, string>>({});
  const query = useQuery({
    queryKey: ["admin", "collection-rewards"],
    queryFn: () => reviewApi<Submission[]>(endpoint),
  });
  const mutation = useMutation({
    mutationFn: ({ item, status }: { item: Submission; status: "approved" | "rejected" }) =>
      reviewApi(`${endpoint}/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status, expectedVersion: item.version, note: notes[item.id] ?? "" }),
      }),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["admin", "collection-rewards"] }),
        client.invalidateQueries({ queryKey: ["admin", "magic-rewards"] }),
      ]);
      toast.success("Verificarea a fost salvată.");
    },
    onError: (e) => toast.error(e.message),
  });
  const all = query.data ?? [];
  const labels = {
    all: "Toate",
    pending: "În verificare",
    approved: "Aprobate",
    rejected: "Respinse",
  };
  return (
    <section className="space-y-4 rounded-xl border border-slate-700 bg-slate-900/45 p-5">
      <div>
        <h2 className="font-semibold text-white">Colecții completate · verificare fotografii</h2>
        <p className="mt-1 text-sm text-slate-400">
          Aprobarea înregistrează 15 Magic Stars o singură dată pe colecție.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {(["pending", "approved", "rejected", "all"] as const).map((s) => (
          <button
            type="button"
            key={s}
            onClick={() => setFilter(s)}
            aria-pressed={filter === s}
            className={`rounded-lg border px-3 py-2 text-sm ${filter === s ? "border-amber-400 text-amber-200" : "border-slate-700 text-slate-300"}`}
          >
            {labels[s]} ({s === "all" ? all.length : all.filter((i) => i.status === s).length})
          </button>
        ))}
      </div>
      {query.isError && (
        <p role="alert" className="text-rose-300">
          Solicitările nu pot fi încărcate momentan.
        </p>
      )}
      {query.isLoading && <p>Se încarcă…</p>}
      {all
        .filter((s) => filter === "all" || s.status === filter)
        .map((item) => (
          <article key={item.id} className="rounded-lg border border-slate-700 p-4 space-y-3">
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                <strong>{item.collectionName}</strong>
                <p className="text-xs text-slate-400">
                  {item.displayName} · {new Date(item.createdAt).toLocaleDateString("ro-RO")}
                </p>
              </div>
              <span className="text-xs text-amber-200">{labels[item.status]}</span>
            </div>
            <p className="text-sm text-slate-300">
              {(JSON.parse(item.modelsJson) as { name: string }[])
                .map((model) => model.name)
                .join(" · ")}
            </p>
            {item.note && <p className="whitespace-pre-wrap text-sm text-slate-300">{item.note}</p>}
            <div className="flex flex-wrap gap-3">
              {(JSON.parse(item.photosJson) as string[]).map((photo) => (
                <a
                  key={photo}
                  href={`${endpoint}/photo/${photo}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <img
                    src={`${endpoint}/photo/${photo}`}
                    loading="lazy"
                    alt="Dovada colecției"
                    className="h-28 w-28 rounded-lg border border-slate-600 object-cover"
                  />
                </a>
              ))}
            </div>
            {item.moderationNote && <p className="text-sm text-slate-400">{item.moderationNote}</p>}
            {item.status === "pending" && (
              <div className="space-y-2">
                <label className="text-sm text-slate-300">
                  Observație pentru client
                  <textarea
                    className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 p-2"
                    rows={2}
                    maxLength={800}
                    value={notes[item.id] ?? ""}
                    onChange={(e) => setNotes((n) => ({ ...n, [item.id]: e.target.value }))}
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    className="rounded-lg bg-emerald-500/20 text-emerald-200 px-3 py-2"
                    type="button"
                    disabled={mutation.isPending}
                    onClick={() => mutation.mutate({ item, status: "approved" })}
                  >
                    Aprobă +15 ✦
                  </button>
                  <button
                    type="button"
                    className="rounded-lg border border-rose-800 text-rose-300 px-3 py-2"
                    disabled={mutation.isPending}
                    onClick={() => mutation.mutate({ item, status: "rejected" })}
                  >
                    Respinge
                  </button>
                </div>
              </div>
            )}
          </article>
        ))}
      {query.isSuccess && !all.some((item) => filter === "all" || item.status === filter) && (
        <p className="text-sm text-slate-400">Nu există solicitări în această stare.</p>
      )}
    </section>
  );
}
