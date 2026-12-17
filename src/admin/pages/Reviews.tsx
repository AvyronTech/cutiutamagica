import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  reviewApi,
  reviewCountries,
  reviewSources,
  type PublicReview,
  type ReviewScope,
} from "@/lib/reviews";
import { productPath } from "@/lib/product-url";
import { Check, Clock3, EyeOff, RotateCcw, Trash2, X } from "lucide-react";

const statuses = {
  pending: { label: "În așteptare", badge: "border-amber-500/30 text-amber-200" },
  approved: { label: "Aprobată", badge: "border-emerald-500/30 text-emerald-200" },
  rejected: { label: "Respinsă", badge: "border-rose-500/30 text-rose-200" },
  deleted: { label: "Ștearsă", badge: "border-slate-600 text-slate-300" },
} as const;
type ReviewStatus = keyof typeof statuses;
const filters = [
  ["pending", "În așteptare"],
  ["approved", "Aprobate"],
  ["rejected", "Respinse"],
  ["deleted", "Șterse"],
  ["all", "Toate active"],
] as const;
const submittedDate = new Intl.DateTimeFormat("ro-RO", {
  dateStyle: "medium",
  timeStyle: "medium",
  timeZone: "Europe/Bucharest",
});
type AdminReview = PublicReview & {
  email: string | null;
  origin: string;
  status: ReviewStatus;
  featured: number;
  version: number;
  note: string;
  createdAt: string;
  deletedAt: string | null;
};
type Page = {
  reviews: AdminReview[];
  hasMore: boolean;
  counts: { status: string; count: number }[];
};
const field = "w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-white";
const button = "rounded-lg border border-slate-600 px-4 py-2 text-sm disabled:opacity-50";
const actionButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300";
export default function Reviews({ productSlug }: { productSlug?: string }) {
  const [status, setStatus] = useState<ReviewStatus | "all">("pending"),
    [page, setPage] = useState(0),
    [product, setProduct] = useState(productSlug || ""),
    [scope, setScope] = useState<ReviewScope | "all">("all"),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [showImport, setShowImport] = useState(false);
  const client = useQueryClient();
  const catalog = useQuery({
    queryKey: ["admin", "review-catalog"],
    queryFn: () => reviewApi<Array<{ slug: string; name: string }>>("/api/v1/catalog/products"),
  });
  const query = useQuery({
    queryKey: ["admin", "reviews", status, page, product, scope],
    queryFn: () =>
      reviewApi<Page>(
        `/api/v1/admin/reviews?status=${status}&offset=${page * 50}&product=${encodeURIComponent(product)}&scope=${scope}`,
      ),
    refetchInterval: 30000,
  });
  async function refresh() {
    await client.invalidateQueries({ queryKey: ["admin", "reviews"] });
    await client.invalidateQueries({ queryKey: ["reviews"] });
  }
  async function moderate(event: FormEvent<HTMLFormElement>, review: AdminReview) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const action = submitter instanceof HTMLButtonElement ? submitter.value : "save";
    const nextStatus =
      action === "withdraw" ? "pending" : action === "save" ? review.status : action;
    if (
      action === "deleted" &&
      !window.confirm("Ștergi recenzia din listele active? Poate fi restabilită din Șterse.")
    )
      return;
    if (busy) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await reviewApi(`/api/v1/admin/reviews/${review.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          expectedVersion: review.version,
          status: nextStatus,
          featured: form.get("featured") === "on",
          note: form.get("note"),
        }),
      });
      await refresh();
      setNotice(
        nextStatus === "deleted"
          ? "Recenzia a fost mutată în Șterse."
          : action === "withdraw"
            ? "Recenzia a fost retrasă din magazin."
            : "Moderarea a fost salvată.",
      );
    } catch (e) {
      setError((e as Error).message);
      await refresh();
    } finally {
      setBusy(false);
    }
  }
  async function importReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await reviewApi("/api/v1/admin/reviews/import", {
        method: "POST",
        body: JSON.stringify({
          productSlug: form.get("productSlug"),
          displayName: form.get("displayName"),
          rating: Number(form.get("rating")),
          body: form.get("body"),
          language: form.get("language"),
          countryCode: form.get("countryCode"),
          source: form.get("source"),
          sourceUrl: form.get("sourceUrl"),
          authentic: form.get("authentic") === "on",
        }),
      });
      setShowImport(false);
      setScope("product");
      setStatus("pending");
      setPage(0);
      await refresh();
      setNotice("Recenzia a fost importată în coada de aprobare.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5 text-slate-200">
      <header>
        <h1 className="text-2xl font-semibold text-white">Recenzii și comentarii</h1>
        <p className="mt-2 text-sm text-slate-400">
          Gestionează publicarea și retragerea recenziilor. Notițele de moderare sunt private.
        </p>
      </header>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrează recenziile">
        {filters.map(([key, label]) => {
          const count =
            key === "all"
              ? query.data?.counts
                  .filter((entry) => entry.status !== "deleted")
                  .reduce((total, entry) => total + entry.count, 0)
              : query.data?.counts.find((entry) => entry.status === key)?.count;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={status === key}
              className={`${actionButton} min-w-0 ${status === key ? "border-cyan-400/60 bg-cyan-950 text-cyan-100" : "border-slate-700 bg-slate-900 hover:border-slate-500"}`}
              onClick={() => {
                setStatus(key);
                setPage(0);
              }}
            >
              {label}
              <span className="rounded-full bg-slate-800 px-2 py-0.5 tabular-nums text-xs">
                {count ?? 0}
              </span>
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-3 items-end">
        <label>
          Cutiuță
          <select
            className={field}
            value={product}
            onChange={(e) => {
              setProduct(e.target.value);
              setPage(0);
            }}
          >
            <option value="">Toate cutiuțele</option>
            {catalog.data?.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tip recenzie
          <select
            className={field}
            value={scope}
            onChange={(e) => {
              setScope(e.target.value as ReviewScope | "all");
              setPage(0);
            }}
          >
            <option value="all">Toate recenziile</option>
            <option value="product">Cutiuțe din colecție</option>
            <option value="workshop">Cutiuțe personalizate</option>
          </select>
        </label>
        <button
          className={button}
          onClick={() => setShowImport(!showImport)}
          aria-expanded={showImport}
        >
          Importă o recenzie reală
        </button>
      </div>
      {error && (
        <p role="alert" className="text-red-300">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-emerald-300">
          {notice}
        </p>
      )}
      {showImport && (
        <form
          onSubmit={importReview}
          className="grid gap-3 rounded-xl border border-cyan-400/30 p-5 md:grid-cols-2"
        >
          <label>
            Cutiuța
            <select required name="productSlug" className={field} defaultValue={product}>
              <option value="">Alege cutiuța</option>
              {catalog.data?.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Nume public
            <input name="displayName" required minLength={2} maxLength={60} className={field} />
          </label>
          <label>
            Platforma
            <select name="source" className={field}>
              {Object.entries(reviewSources).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Link direct către recenzia originală
            <input name="sourceUrl" type="url" required maxLength={1000} className={field} />
          </label>
          <label>
            Stele
            <select name="rating" defaultValue="5" className={field}>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Limba
            <select name="language" className={field}>
              <option value="ro">Română</option>
              <option value="en">English</option>
            </select>
          </label>
          <label>
            Țara declarată în recenzia originală
            <select name="countryCode" className={field} defaultValue="RO" required>
              {Object.entries(reviewCountries).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="md:col-span-2">
            Textul original
            <textarea
              name="body"
              required
              minLength={10}
              maxLength={1200}
              rows={4}
              className={field}
            />
          </label>
          <label className="flex gap-2 text-sm md:col-span-2">
            <input name="authentic" type="checkbox" required />
            Am verificat sursa reală, legătura cu această cutiuță și păstrez sensul original al
            recenziei.
          </label>
          <button disabled={busy} className={button}>
            Importă pentru verificare
          </button>
        </form>
      )}
      {query.isLoading ? (
        <p>Se încarcă…</p>
      ) : query.isError ? (
        <p role="alert">
          Lista nu poate fi încărcată.{" "}
          <button className={button} onClick={() => void query.refetch()}>
            Reîncearcă
          </button>
        </p>
      ) : !query.data?.reviews.length ? (
        <p className="rounded-xl border border-dashed border-slate-700 p-8">
          Nu există recenzii în această listă.
        </p>
      ) : (
        query.data.reviews.map((review) => (
          <article
            key={`${review.id}-${review.version}`}
            className="space-y-3 rounded-xl border border-slate-700 bg-slate-900/60 p-5"
          >
            <div className="flex flex-wrap justify-between gap-2">
              <strong>
                {review.displayName} · {review.rating}/5 ★
              </strong>
              <span
                className={`rounded-full border px-2.5 py-1 text-xs ${statuses[review.status].badge}`}
              >
                {statuses[review.status].label}
              </span>
              <div className="basis-full flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                <span>
                  {reviewSources[review.source]} · {review.language.toUpperCase()}
                  {review.countryCode ? ` · ${reviewCountries[review.countryCode]}` : ""}
                </span>
                <span className="flex items-center gap-1">
                  <Clock3 size={13} aria-hidden />
                  {review.origin === "import" ? "Importată" : "Trimisă"} la{" "}
                  <time dateTime={review.createdAt} className="text-slate-200 tabular-nums">
                    {submittedDate.format(new Date(review.createdAt))}
                  </time>
                </span>
              </div>
            </div>
            <a
              className="text-sm text-cyan-300"
              href={
                review.scope === "workshop" ? "/personalizeaza" : productPath(review.productSlug)
              }
              target="_blank"
              rel="noreferrer"
            >
              {review.productName} ↗
            </a>
            <p className="whitespace-pre-wrap break-words text-sm leading-7">{review.body}</p>
            {review.photoUrl && (
              <a
                href={`/api/v1/admin/reviews/${review.id}/photo`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex max-w-full flex-col gap-1 text-xs text-cyan-300"
              >
                <img
                  src={`/api/v1/admin/reviews/${review.id}/photo`}
                  alt="Fotografia trimisă cu recenzia"
                  loading="lazy"
                  decoding="async"
                  className="max-h-44 max-w-full rounded-lg border border-slate-700 object-contain"
                />
                Vezi fotografia pentru moderare ↗
              </a>
            )}
            {review.sourceUrl && (
              <a
                className="block break-all text-xs text-cyan-300"
                href={review.sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                Vezi recenzia originală ↗
              </a>
            )}
            {review.email && (
              <p className="text-xs text-slate-400">
                E-mail privat: {review.email} ·{" "}
                {review.origin === "account" ? "Cont autentificat" : "Vizitator"}
              </p>
            )}
            <form onSubmit={(e) => void moderate(e, review)} className="space-y-3">
              {review.status !== "deleted" && (
                <div className="flex flex-wrap items-end gap-3">
                  <label className="min-w-[180px] flex-1 text-sm">
                    Notă internă
                    <input
                      name="note"
                      maxLength={500}
                      defaultValue={review.note}
                      className={field}
                      disabled={busy}
                    />
                  </label>
                  <label className="flex min-h-11 items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      name="featured"
                      defaultChecked={!!review.featured}
                      disabled={busy}
                    />
                    Prioritate în carusel
                  </label>
                  <button
                    type="submit"
                    value="save"
                    className={`${actionButton} border-slate-600 text-slate-200 hover:bg-slate-800`}
                    disabled={busy}
                  >
                    Salvează detaliile
                  </button>
                </div>
              )}
              {review.status === "deleted" && (
                <input type="hidden" name="note" value={review.note} />
              )}
              <div
                className="flex flex-wrap gap-2 border-t border-slate-700 pt-3"
                role="group"
                aria-label="Acțiuni de moderare"
              >
                {review.status !== "deleted" && review.status !== "approved" && (
                  <button
                    type="submit"
                    value="approved"
                    disabled={busy}
                    className={`${actionButton} border-emerald-500/40 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-900`}
                  >
                    <Check size={16} aria-hidden /> Aprobă
                  </button>
                )}
                {review.status !== "deleted" && review.status !== "rejected" && (
                  <button
                    type="submit"
                    value="rejected"
                    disabled={busy}
                    className={`${actionButton} border-rose-500/30 text-rose-200 hover:bg-rose-950`}
                  >
                    <X size={16} aria-hidden /> Respinge
                  </button>
                )}
                {review.status === "rejected" && (
                  <button
                    type="submit"
                    value="pending"
                    disabled={busy}
                    className={`${actionButton} border-amber-500/30 text-amber-200 hover:bg-amber-950`}
                  >
                    <Clock3 size={16} aria-hidden /> În așteptare
                  </button>
                )}
                {review.status === "approved" && (
                  <button
                    type="submit"
                    value="withdraw"
                    disabled={busy}
                    className={`${actionButton} border-amber-500/30 text-amber-200 hover:bg-amber-950`}
                  >
                    <EyeOff size={16} aria-hidden /> Retrage
                  </button>
                )}
                {review.status === "deleted" ? (
                  <button
                    type="submit"
                    value="pending"
                    disabled={busy}
                    className={`${actionButton} border-amber-500/30 text-amber-200 hover:bg-amber-950`}
                  >
                    <RotateCcw size={16} aria-hidden /> Restabilește în așteptare
                  </button>
                ) : (
                  <button
                    type="submit"
                    value="deleted"
                    disabled={busy}
                    className={`${actionButton} border-slate-600 text-slate-300 hover:border-rose-500/50 hover:text-rose-200`}
                  >
                    <Trash2 size={16} aria-hidden /> Șterge
                  </button>
                )}
              </div>
            </form>
          </article>
        ))
      )}
      <nav className="flex items-center gap-4" aria-label="Paginare recenzii">
        <button
          className={button}
          disabled={!page || query.isFetching}
          onClick={() => setPage(page - 1)}
        >
          Înapoi
        </button>
        <span>Pagina {page + 1}</span>
        <button
          className={button}
          disabled={!query.data?.hasMore || query.isFetching}
          onClick={() => setPage(page + 1)}
        >
          Următoarele
        </button>
      </nav>
    </div>
  );
}
