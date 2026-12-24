import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { reviewApi } from "@/lib/reviews";

const path = "/api/v1/admin/journal/comments";
type Status = "pending" | "published" | "hidden";
type Comment = { id: string; author: string; body: string; title: string };
const input = "min-h-10 rounded-lg border border-slate-600 bg-slate-950 px-3 text-sm";
const button =
  "min-h-10 rounded-lg border border-amber-200/30 px-3 text-sm text-amber-100 disabled:opacity-50";

export function JournalCommentModeration() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>("pending");
  const client = useQueryClient();
  const list = useQuery({
    queryKey: ["admin", "journal-comments", status],
    queryFn: () => reviewApi<Comment[]>(`${path}?status=${status}`),
    enabled: open,
    retry: false,
  });
  const moderate = useMutation({
    mutationFn: ({ id, next }: { id: string; next: "published" | "hidden" }) =>
      reviewApi(`${path}/${id}`, { method: "PATCH", body: JSON.stringify({ status: next }) }),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["admin", "journal-comments"] }),
        client.invalidateQueries({ queryKey: ["journal-comments"] }),
      ]);
    },
  });

  return (
    <details
      className="rounded-lg border border-slate-700 p-3"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer font-semibold">Moderare comentarii</summary>
      {open && (
        <div className="mt-3 space-y-3">
          <select
            className={input}
            aria-label="Starea comentariilor"
            value={status}
            onChange={(event) => {
              moderate.reset();
              setStatus(event.target.value as Status);
            }}
          >
            <option value="pending">În așteptare</option>
            <option value="published">Publicate</option>
            <option value="hidden">Ascunse</option>
          </select>
          {list.isPending && <p role="status">Se încarcă comentariile…</p>}
          {list.isError && (
            <button className={button} type="button" onClick={() => void list.refetch()}>
              Reîncarcă lista
            </button>
          )}
          {list.data?.length === 0 && <p>Nu sunt comentarii în această stare.</p>}
          {moderate.isError && <p role="alert">{moderate.error.message}</p>}
          {list.data?.map((item) => (
            <article key={item.id} className="space-y-2 rounded-lg border border-slate-700 p-3">
              <h3 className="font-medium">{item.title}</h3>
              <p className="text-sm text-slate-400">{item.author}</p>
              <p className="whitespace-pre-wrap break-words">{item.body}</p>
              <div className="flex flex-wrap gap-2">
                {status !== "published" && (
                  <button
                    className={button}
                    type="button"
                    disabled={moderate.isPending}
                    onClick={() => moderate.mutate({ id: item.id, next: "published" })}
                  >
                    Aprobă
                  </button>
                )}
                {status !== "hidden" && (
                  <button
                    className={button}
                    type="button"
                    disabled={moderate.isPending}
                    onClick={() => moderate.mutate({ id: item.id, next: "hidden" })}
                  >
                    Ascunde
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </details>
  );
}
