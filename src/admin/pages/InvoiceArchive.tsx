import { useWorkspaceActive } from "@/admin/workspace-activity";
import { orderMoment } from "@/admin/order-insights";
import { useId, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, FileText } from "lucide-react";
import { formatMoney } from "@/lib/analytics-report";
import { getAdminInvoiceArchive } from "@/lib/commerce-admin-insights.functions";
import type { AdminCommerceOperations } from "@/lib/commerce-operations-contracts";

type Invoice = AdminCommerceOperations["invoices"][number];
const buttonStyle =
  "inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs font-semibold text-slate-200 hover:border-cyan-300/40 disabled:opacity-50";

function InvoiceRow({ invoice }: { invoice: Invoice }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-2 px-3 py-2.5 sm:px-4">
      <div className="min-w-0 flex-1">
        <p className="break-words text-sm font-medium text-white">
          {invoice.invoiceNumber || "Factură în lucru"} · {invoice.orderNumber || "fără comandă"}
        </p>
        <p className="mt-1 text-xs text-slate-400">
          {formatMoney(invoice.total, invoice.currency)} · {invoice.status}
          {invoice.issuedAt ? ` · ${orderMoment(invoice.issuedAt)}` : ""}
        </p>
        {invoice.provider === "oblio" && invoice.hasCapturedOnlinePayment && (
          <p
            className={`mt-1 text-xs ${invoice.status === "paid" ? "text-emerald-300" : invoice.collectionSyncStatus === "failed" ? "text-amber-300" : "text-slate-400"}`}
          >
            {invoice.status === "paid"
              ? "Încasare confirmată în Oblio"
              : invoice.collectionSyncStatus === "failed"
                ? `Încasare de verificat în Oblio${invoice.collectionErrorCode ? ` · ${invoice.collectionErrorCode}` : ""}`
                : "Sincronizarea încasării este în așteptare"}
          </p>
        )}
      </div>
      {invoice.documentId ? (
        <a
          href={`/api/v1/admin/documents/${invoice.documentId}/content`}
          target="_blank"
          rel="noreferrer"
          className={buttonStyle}
        >
          Deschide PDF arhivat
        </a>
      ) : (
        <span className="text-xs text-amber-300">PDF local indisponibil</span>
      )}
    </li>
  );
}

export default function InvoiceArchive({
  invoices,
  canExpand,
}: {
  invoices: Invoice[];
  canExpand: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const regionId = useId();
  const load = useServerFn(getAdminInvoiceArchive);
  const last = invoices.at(-1);
  const initial = last ? { createdAt: last.createdAt, id: last.id } : null;
  const queryActive = useWorkspaceActive();
  const query = useInfiniteQuery({
    queryKey: ["admin", "invoice-history", initial],
    initialPageParam: initial,
    queryFn: ({ pageParam }) => {
      if (!pageParam) throw new Error("Arhiva nu are un punct de pornire.");
      return load({ data: { before: pageParam } });
    },
    getNextPageParam: (page) => page.next,
    enabled: queryActive && expanded && canExpand && Boolean(initial),
    staleTime: 30_000,
  });
  return (
    <section aria-label="Arhivă facturi" className="glass-card overflow-hidden rounded-xl">
      <div className="border-b border-white/10 px-3 py-3 sm:px-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
          <FileText className="size-4 text-cyan-200" /> Arhivă facturi
        </h2>
      </div>
      {invoices.length ? (
        <ul className="divide-y divide-white/10">
          {invoices.map((invoice) => (
            <InvoiceRow key={invoice.id} invoice={invoice} />
          ))}
        </ul>
      ) : (
        <p className="p-4 text-center text-sm text-slate-400">Nu există facturi emise.</p>
      )}
      {canExpand && (
        <>
          <div className="border-t border-white/10 px-3 py-2 sm:px-4">
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={regionId}
              className={buttonStyle}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? "Vezi mai puține" : "Vezi mai multe"}
              <ChevronDown className={`size-3.5 ${expanded ? "rotate-180" : ""}`} />
            </button>
          </div>
          <div id={regionId} hidden={!expanded}>
            {expanded && (
              <>
                <ul className="divide-y divide-white/10 border-t border-white/10">
                  {query.data?.pages.flatMap((page) =>
                    page.invoices.map((invoice) => (
                      <InvoiceRow key={invoice.id} invoice={invoice} />
                    )),
                  )}
                </ul>
                {query.isPending && (
                  <p className="p-3 text-xs text-slate-400" role="status">
                    Se încarcă istoricul…
                  </p>
                )}
                {(query.hasNextPage || query.isError) && (
                  <div className="px-3 py-2">
                    <button
                      type="button"
                      disabled={query.isFetching}
                      className={buttonStyle}
                      onClick={() =>
                        void (query.isError && !query.data
                          ? query.refetch()
                          : query.fetchNextPage())
                      }
                    >
                      {query.isError
                        ? "Reîncearcă încărcarea"
                        : query.isFetchingNextPage
                          ? "Se încarcă…"
                          : "Încarcă următoarele facturi"}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}
