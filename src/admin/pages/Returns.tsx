import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { getAdminReturns, updateReturnStatus } from "@/lib/admin.functions";

const statusLabels = {
  submitted: "Depusă",
  eligibility_review: "În analiză",
  approved: "Aprobată",
  rejected: "Respinsă",
  in_transit: "În tranzit",
  received: "Primită",
  inspecting: "În verificare",
  refund_pending: "Rambursare în așteptare",
  refunded: "Rambursată",
  closed: "Închisă",
  cancelled: "Anulată",
} as const;
type Status = keyof typeof statusLabels;

export default function Returns() {
  const client = useQueryClient();
  const load = useServerFn(getAdminReturns);
  const update = useServerFn(updateReturnStatus);
  const query = useQuery({
    queryKey: ["admin", "returns"],
    queryFn: () => load(),
    staleTime: 15_000,
  });
  const mutation = useMutation({
    mutationFn: ({ returnId, status }: { returnId: string; status: Status }) =>
      update({ data: { returnId, status } }),
    onSuccess: () => {
      toast.success("Statusul returului a fost actualizat");
      void client.invalidateQueries({ queryKey: ["admin", "returns"] });
    },
    onError: (error) =>
      toast.error("Statusul nu a fost actualizat", { description: error.message }),
  });
  return (
    <div className="space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-white">
          <RotateCcw className="h-6 w-6 text-cyan-300" /> Retururi și garanții
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Urmărește cererile clienților și coletele întoarse din livrare.
        </p>
      </header>
      {query.isError && (
        <p role="alert" className="rounded-lg border border-red-400/30 p-4 text-sm text-red-200">
          Retururile nu au putut fi încărcate.{" "}
          <button type="button" className="underline" onClick={() => void query.refetch()}>
            Reîncearcă
          </button>
        </p>
      )}
      {query.isLoading && (
        <div className="grid min-h-48 place-items-center">
          <Loader2
            className="h-6 w-6 animate-spin text-cyan-300"
            role="status"
            aria-label="Se încarcă retururile"
          />
        </div>
      )}
      {query.data && (
        <>
          <section className="overflow-hidden rounded-lg border border-[#28364d] bg-[#111c2e]">
            <h2 className="border-b border-[#28364d] px-5 py-3 text-sm font-semibold text-slate-100">
              Retururi din livrare{" "}
              <span className="ml-1 text-slate-400">· {query.data.deliveries.length}</span>
            </h2>
            {query.data.deliveries.length === 0 ? (
              <p className="p-5 text-sm text-slate-400">Niciun colet întors din livrare.</p>
            ) : (
              <ul className="divide-y divide-[#28364d]">
                {query.data.deliveries.map((entry) => (
                  <li
                    key={entry.orderId}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="flex flex-wrap items-center gap-2 text-sm text-slate-100">
                        <strong>{entry.orderNumber}</strong>
                        <span className="rounded bg-emerald-400/10 px-2 py-0.5 text-xs text-emerald-200">
                          {entry.complete ? "Retur confirmat" : "Colet returnat"}
                        </span>
                        {entry.refused && (
                          <span className="text-xs text-amber-200">Refuzat la livrare</span>
                        )}
                      </p>
                      <p className="break-words text-xs text-slate-300">
                        {entry.customerName} · {entry.platform}
                      </p>
                      <p className="break-words text-xs text-slate-400">
                        {entry.awb ? `AWB ${entry.awb} · ` : ""}
                        Actualizat{" "}
                        {new Date(entry.recordedAt).toLocaleString("ro-RO", {
                          timeZone: "Europe/Bucharest",
                        })}
                        {entry.hasRequest ? " · Cerere înregistrată" : ""}
                      </p>
                    </div>
                    <Link
                      to="/admin/orders"
                      search={{ orderId: entry.orderId }}
                      className="rounded-lg border border-cyan-300/25 px-3 py-2 text-xs font-medium text-cyan-200 hover:border-cyan-200/60"
                    >
                      Deschide comanda
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="overflow-hidden rounded-lg border border-[#28364d] bg-[#111c2e]">
            <h2 className="border-b border-[#28364d] px-5 py-3 text-sm font-semibold text-slate-100">
              Cereri de retur și garanție{" "}
              <span className="ml-1 text-slate-400">· {query.data.requests.length}</span>
            </h2>
            {query.data.requests.length === 0 ? (
              <p className="px-5 py-12 text-center text-sm text-slate-500">
                Nu există cereri de retur.
              </p>
            ) : (
              <div className="divide-y divide-[#28364d]">
                {query.data.requests.map((request) => (
                  <div
                    key={request.id}
                    className="grid gap-3 px-5 py-4 md:grid-cols-[1fr_180px] md:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-white">{request.returnNumber}</p>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] ${request.eligibilityStatus === "eligible" ? "bg-emerald-400/10 text-emerald-300" : "bg-amber-400/10 text-amber-300"}`}
                        >
                          {request.eligibilityStatus === "eligible"
                            ? "Eligibilă"
                            : request.eligibilityStatus === "not_eligible"
                              ? "Termen depășit"
                              : "Verificare manuală"}
                        </span>
                      </div>
                      {request.workshopDeadline && (
                        <p className="mt-1 text-xs text-violet-200">
                          Retur comercial · Doar pentru personalizări · 3 zile calendaristice, până
                          la{" "}
                          {new Intl.DateTimeFormat("ro-RO", {
                            timeZone: "Europe/Bucharest",
                            dateStyle: "medium",
                            timeStyle: "short",
                          }).format(new Date(request.workshopDeadline))}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-slate-400">
                        <Link
                          to="/admin/orders"
                          search={{ orderId: request.orderId }}
                          className="text-cyan-200 hover:underline"
                        >
                          {request.orderNumber}
                        </Link>
                        {" · "}
                        {request.customerName} · {request.requestType}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-600">
                        {new Date(request.submittedAt).toLocaleString("ro-RO")}
                      </p>
                      {(request.requestType !== "withdrawal" ||
                        request.details ||
                        request.handoff) && (
                        <details className="mt-2 text-sm text-slate-300">
                          <summary className="min-h-8 cursor-pointer text-xs font-medium text-cyan-200">
                            Detaliile cererii și ale predării
                          </summary>
                          {request.requestType !== "withdrawal" && <p>{request.reason}</p>}
                          {request.details && (
                            <p className="whitespace-pre-wrap break-words">{request.details}</p>
                          )}
                          {request.handoff?.method === "self_ship" && (
                            <p className="mt-2">Clientul preferă să expedieze coletul.</p>
                          )}
                          {request.handoff?.method === "courier" && (
                            <dl className="mt-2 space-y-1 break-words">
                              <div>
                                <dt className="text-xs text-slate-400">
                                  Adresă propusă pentru ridicare
                                </dt>
                                <dd>
                                  {request.handoff.address}, {request.handoff.city},{" "}
                                  {request.handoff.county}
                                </dd>
                              </div>
                              {request.handoff.availability && (
                                <div>
                                  <dt className="text-xs text-slate-400">Disponibilitate</dt>
                                  <dd>{request.handoff.availability}</dd>
                                </div>
                              )}
                              {request.handoff.instructions && (
                                <div>
                                  <dt className="text-xs text-slate-400">Indicații</dt>
                                  <dd>{request.handoff.instructions}</dd>
                                </div>
                              )}
                            </dl>
                          )}
                        </details>
                      )}
                    </div>
                    <select
                      aria-label={`Status ${request.returnNumber}`}
                      value={request.status}
                      disabled={mutation.isPending}
                      onChange={(event) =>
                        mutation.mutate({
                          returnId: request.id,
                          status: event.target.value as Status,
                        })
                      }
                      className="rounded-lg border border-[#334155] bg-[#0b1526] px-3 py-2 text-xs text-slate-200"
                    >
                      {Object.entries(statusLabels).map(([status, label]) => (
                        <option key={status} value={status}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
