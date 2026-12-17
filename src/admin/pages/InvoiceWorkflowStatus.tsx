import { useQuery } from "@tanstack/react-query";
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
  const query = useQuery({
    queryKey: ["admin", "invoice-workflow"],
    queryFn: () => load(),
    staleTime: 15000,
  });
  return (
    <section className="glass-card space-y-2 rounded-xl p-3 sm:p-4">
      <h2 className="font-semibold text-white">Facturare automată · Oblio și SPV</h2>
      <p className="text-xs text-slate-400">
        Emiterea automată așteaptă livrarea completă confirmată de transportator, inclusiv pentru
        plata online. Factura este trimisă pe e-mail după livrare; comenzile marketplace folosesc
        transmiterea dedicată. Refuzurile, retururile și anulările blochează automatizarea. Emiterea
        manuală rămâne disponibilă. Statusul SPV este citit din Oblio.
      </p>
      {query.isError ? (
        <p role="alert" className="text-xs text-rose-200">
          Registrul nu a putut fi încărcat.{" "}
          <button onClick={() => void query.refetch()} className="underline">
            Reîncearcă
          </button>
        </p>
      ) : query.data?.length ? (
        query.data.map((row) => (
          <article
            key={row.order_id}
            className="rounded-lg bg-[#0d1727] p-3 text-xs text-slate-300"
          >
            <div className="flex flex-wrap justify-between gap-2">
              <a
                href={`/admin/orders?orderId=${encodeURIComponent(row.order_id)}`}
                className="text-sm font-semibold text-white underline-offset-2 hover:underline"
              >
                {row.order_number} · {row.invoice_number ?? label(row.status)}
              </a>
              <span className={row.status === "review" ? "text-amber-200" : "text-emerald-300"}>
                {label(row.status)}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
              <span>SPV: {label(row.spv_status)}</span>
              <span>E-mail: {label(row.email_status)}</span>
              {row.trigger_event === "marketplace_order" && (
                <span>Marketplace: {label(row.marketplace_status)}</span>
              )}
            </div>
            {row.error_code && (
              <p className="mt-1 text-amber-200">
                {row.error_code} · verifică în Oblio înainte de reluare
              </p>
            )}
          </article>
        ))
      ) : (
        <p className="text-xs text-slate-400">
          {query.isLoading ? "Se încarcă…" : "Nu există încă facturi automate înregistrate."}
        </p>
      )}
    </section>
  );
}
