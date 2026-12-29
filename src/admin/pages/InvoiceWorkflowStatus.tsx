import { useWorkspaceActive } from "@/admin/workspace-activity";
import { useState } from "react";
import { ChevronDown, Clock3, ReceiptText } from "lucide-react";
import { orderMoment } from "@/admin/order-insights";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getInvoiceWorkflowStatus } from "@/lib/delivery-invoice.functions";
const labels: Record<string, string> = {
  pending: "În așteptare",
  processing: "În procesare",
  issued: "Emisă",
  review: "Necesită verificare",
  closed: "Închisă",
  sent: "Trimis",
  sending: "Se trimite",
  accepted: "Confirmat",
  not_applicable: "Prin fluxul dedicat",
  confirmed: "Confirmat",
  blocked: "Blocat",
  rejected: "Respins",
};
const label = (v: string | null) => (v ? (labels[v] ?? v) : "—");
export default function InvoiceWorkflowStatus() {
  const load = useServerFn(getInvoiceWorkflowStatus);
  const [reviewOnly, setReviewOnly] = useState(false);
  const queryActive = useWorkspaceActive();
  const query = useInfiniteQuery({
    enabled: queryActive,
    queryKey: ["admin", "invoice-workflow", reviewOnly],
    initialPageParam: null as { issued: string; id: string } | null,
    queryFn: ({ pageParam }) => load({ data: { before: pageParam, reviewOnly } }),
    getNextPageParam: (page) => page.next,
    staleTime: 15000,
  });
  const rows = query.data?.pages.flatMap((page) => page.rows) ?? [];
  const reviews = query.data?.pages[0]?.needsReview ?? 0;
  return (
    <section
      className="glass-card min-w-0 space-y-3 rounded-2xl p-3 sm:p-5"
      aria-label="Facturare automată"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-white">Facturare automată · Oblio și SPV</h2>
          <p className="mt-1 text-xs text-slate-400">Facturi în ordinea emiterii · Ora României</p>
        </div>
        {(reviews > 0 || reviewOnly) && (
          <button
            type="button"
            className="min-h-10 rounded-lg border border-amber-300/30 bg-amber-300/5 px-3 text-xs text-amber-200"
            aria-pressed={reviewOnly}
            onClick={() => setReviewOnly(!reviewOnly)}
          >
            {reviewOnly ? "Toate înregistrările" : "De verificat (" + reviews + ")"}
          </button>
        )}
      </div>
      <details className="text-xs leading-5 text-slate-400">
        <summary className="w-fit cursor-pointer text-violet-200">
          Cum funcționează emiterea automată?
        </summary>
        <p>
          Factura se emite după confirmarea livrării complete, inclusiv pentru plățile online.
          Pentru magazin se trimite prin e-mail, iar pentru marketplace prin canalul dedicat.
          Refuzurile, retururile și anulările blochează automatizarea. Emiterea manuală rămâne
          disponibilă. Starea SPV este preluată din Oblio.
        </p>
      </details>
      {rows.length > 0 && (
        <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#0b1424]/60 px-3">
          {rows.map((row) => (
            <article key={row.order_id} className="py-3 text-xs text-slate-300">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <a
                  href={"/admin/orders?orderId=" + encodeURIComponent(row.order_id)}
                  className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-slate-300 hover:text-violet-200"
                >
                  <ReceiptText size={16} className="text-violet-300" />
                  <strong className="font-semibold text-white">
                    {row.invoice_number ?? "Fără număr"}
                  </strong>
                  <span className="break-all">{row.order_number}</span>
                </a>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex items-center gap-1.5 tabular-nums">
                    <Clock3 size={13} />
                    {row.issued_at ? (
                      <time dateTime={row.issued_at}>{orderMoment(row.issued_at)}</time>
                    ) : row.invoice_number ? (
                      "Data emiterii indisponibilă"
                    ) : (
                      "Neemisă"
                    )}
                  </span>
                  <span
                    className={
                      row.status === "issued"
                        ? "text-emerald-300"
                        : row.status === "review"
                          ? "text-amber-200"
                          : "text-slate-300"
                    }
                  >
                    {label(row.status)}
                  </span>
                </div>
              </div>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                <span>SPV · {label(row.spv_status)}</span>
                <span>E-mail · {label(row.email_status)}</span>
                {row.trigger_event === "marketplace_order" && (
                  <span>Marketplace · {label(row.marketplace_status)}</span>
                )}
              </div>
              {row.error_code && (
                <p className="mt-1 text-amber-200">
                  {row.error_code} · verifică în Oblio înainte de reluare
                </p>
              )}
            </article>
          ))}
        </div>
      )}
      {query.isError && (
        <p role="alert" className="text-xs text-rose-200">
          Registrul nu a putut fi actualizat.{" "}
          <button
            type="button"
            className="underline"
            onClick={() =>
              void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())
            }
          >
            Reîncearcă
          </button>
        </p>
      )}
      {!query.isError && !rows.length && (
        <p role="status" className="text-xs text-slate-400">
          {query.isLoading
            ? "Se încarcă…"
            : reviewOnly
              ? "Nicio înregistrare de verificat."
              : "Nu există încă facturi automate înregistrate."}
        </p>
      )}
      {query.hasNextPage && !query.isFetchNextPageError && (
        <button
          type="button"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[.03] text-sm font-medium text-violet-200 hover:bg-white/10 disabled:opacity-60"
          disabled={query.isFetching}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? "Se încarcă…" : "Afișează mai multe"}
          <ChevronDown size={16} />
        </button>
      )}
      <span className="sr-only" aria-live="polite">
        {rows.length === 1 ? "O înregistrare afișată" : rows.length + " înregistrări afișate"}
      </span>
    </section>
  );
}
