import { useWorkspaceActive } from "@/admin/workspace-activity";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getDispatchNotices, openDispatchNotice } from "@/lib/delivery-invoice.functions";
import { toast } from "sonner";

export default function DispatchNoticePanel({ orderId }: { orderId?: string }) {
  const load = useServerFn(getDispatchNotices);
  const open = useServerFn(openDispatchNotice);
  const [opening, setOpening] = useState<string | null>(null);
  const queryActive = useWorkspaceActive();
  const query = useQuery({
    enabled: queryActive,
    queryKey: ["admin", "dispatch-notices", orderId],
    queryFn: () => load({ data: { orderId } }),
    staleTime: 0,
    refetchInterval: (query) =>
      query.state.data?.some((row) => ["pending", "processing"].includes(row.status))
        ? 5000
        : false,
  });
  const showPdf = async (id: string) => {
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    setOpening(id);
    try {
      const url = await open({ data: { orderId: id } });
      if (tab) tab.location.href = url;
      else window.location.assign(url);
    } catch {
      tab?.close();
      toast.error("Avizul nu a putut fi deschis. Verifică documentul în Oblio.");
    } finally {
      setOpening(null);
    }
  };
  return (
    <section className="glass-card mb-3 space-y-2 rounded-xl p-3 sm:p-4">
      <h2 className="font-semibold text-white">Avize de însoțire · CMAV</h2>
      <p className="text-xs text-slate-400">
        Aviz automat la înregistrarea AWB-ului pentru marfa cu ramburs care va fi facturată după
        livrare. Valoarea avizului este valoarea mărfii, fără transport; totalul comenzii și
        rambursul includ separat transportul datorat de client.
      </p>
      {query.isError ? (
        <p role="alert" className="text-xs text-rose-200">
          Registru indisponibil.{" "}
          <button onClick={() => void query.refetch()} className="underline">
            Reîncearcă
          </button>
        </p>
      ) : query.data?.length ? (
        query.data.map((row) => (
          <article
            key={row.order_id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-900 p-2 text-xs text-slate-300"
          >
            <div className="min-w-0">
              <p className="font-semibold text-white">
                {row.number
                  ? `${row.series} ${row.number}`
                  : row.status === "review"
                    ? "Verificare necesară"
                    : row.status === "closed"
                      ? "Închis"
                      : "În pregătire"}
              </p>
              {!orderId && (
                <a
                  href={`/admin/orders?orderId=${encodeURIComponent(row.order_id)}`}
                  className="underline"
                >
                  {row.order_number}
                </a>
              )}
              {row.goods_bani !== null && (
                <p>
                  Marfă ·{" "}
                  {(row.goods_bani / 100).toLocaleString("ro-RO", {
                    style: "currency",
                    currency: "RON",
                  })}
                </p>
              )}
              {row.invoice_number && <p>Factura {row.invoice_number} · deja emisă</p>}
              {row.error_code && (
                <p className="text-amber-200">
                  {row.error_code} · verifică Oblio înainte de predare.
                </p>
              )}
            </div>
            {row.status === "issued" && (
              <button
                type="button"
                className="rounded border border-slate-600 px-3 py-2 text-cyan-200"
                disabled={opening === row.order_id}
                onClick={() => void showPdf(row.order_id)}
              >
                {opening === row.order_id ? "Se deschide…" : "Deschide / imprimă aviz"}
              </button>
            )}
          </article>
        ))
      ) : (
        <p className="text-xs text-slate-400">
          {query.isLoading ? "Se încarcă…" : "Niciun aviz înregistrat."}
        </p>
      )}
    </section>
  );
}
