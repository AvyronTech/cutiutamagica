import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ExternalLink,
  RefreshCw,
  Sparkles,
  Inbox,
  Library,
  Printer,
  Boxes,
  SlidersHorizontal,
  Music2,
} from "lucide-react";
import { WorkshopProduction } from "./WorkshopProduction";
import { WorkshopOrders, WorkshopProjects } from "./WorkshopOrders";
import { WorkshopSettings } from "./WorkshopSettings";
import { WorkshopProfiles } from "./WorkshopProfiles";
import { useContext, useState } from "react";
import { AdminAccessContext } from "../access-context";
import { getPersonalizationProcurement } from "@/lib/personalization-admin.functions";
import { formatPersonalizationPrice } from "@/lib/personalization";

const productionLabel = {
  received: "Primită",
  contacted: "Contactată",
  approved: "Aprobată",
  in_production: "În producție",
  shipped: "Expediată",
  cancelled: "Anulată",
} as const;

export default function PersonalizationProcurement({ orderId }: { orderId?: string }) {
  const permissions = useContext(AdminAccessContext);
  const canSeeSettings = permissions.includes("catalog.read");
  const [section, setSection] = useState("orders");
  const [visited, setVisited] = useState<string[]>([]);
  const sections = [
    { id: "orders", label: "Comenzi", icon: Inbox },
    { id: "projects", label: "Ciorne și configurații", icon: Library },
    { id: "production", label: "Producție", icon: Printer },
    ...(canSeeSettings
      ? [
          permissions.includes("inventory.read")
            ? { id: "settings", label: "Stocuri și setări", icon: Boxes }
            : { id: "settings", label: "Configurări", icon: SlidersHorizontal },
        ]
      : []),
  ];
  const load = useServerFn(getPersonalizationProcurement);
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [legacyOpen, setLegacyOpen] = useState(false);

  const query = useQuery({
    queryKey: ["admin", "personalization-procurement"],
    queryFn: () => load(),
    enabled: legacyOpen,
  });
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["admin", "personalization-procurement"] });
  async function assignCode(requestId: string) {
    await updateInternalCode({ action: "personalization.assign", requestId }, requestId);
  }
  async function advanceProduction(requestId: string, status: string) {
    await updateInternalCode({ action: "personalization.status", requestId, status }, requestId);
  }
  async function updateInternalCode(body: unknown, requestId: string) {
    setAssigningId(requestId);
    setError("");
    try {
      const response = await fetch("/api/v1/admin/product-identification", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) throw new Error(payload.error?.message || "Codul nu a putut fi alocat.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Codul nu a putut fi alocat.");
    } finally {
      setAssigningId(null);
    }
  }

  return (
    <div className="min-w-0 space-y-5 text-slate-100">
      <header className="relative isolate overflow-hidden rounded-2xl border border-violet-300/20 bg-[radial-gradient(ellipse_at_68%_0%,#50358a80,transparent_64%),linear-gradient(112deg,#161f36,#1a1832_68%,#102839)]">
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute -top-8 right-[12%] -z-10 hidden h-44 w-96 text-violet-300/20 sm:block"
          viewBox="0 0 360 160"
          fill="none"
        >
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              d={`M0 ${100 + i * 4} C 120 ${100 - i * 7} 190 ${-80 + i * 16} 360 ${64 + i * 5}`}
              stroke="currentColor"
              strokeWidth=".85"
            />
          ))}
        </svg>
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-6">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.2em] text-violet-200">
              <Music2 className="size-4" /> Atelier · Centru de comenzi
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
              Cutiuțe personalizate
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Actualizează datele atelierului"
              title="Actualizează datele atelierului"
              onClick={() =>
                void queryClient.invalidateQueries({
                  predicate: ({ queryKey: [key, part] }) =>
                    [
                      "workshop-orders",
                      "workshop-order",
                      "workshop-projects",
                      "studio-production",
                      "studio-settings",
                    ].includes(String(key)) ||
                    (key === "admin" &&
                      ["workshop", "personalization-procurement"].includes(String(part))),
                })
              }
              className="grid size-10 place-items-center rounded-xl border border-white/15 bg-slate-950/25 text-slate-100 hover:bg-white/10"
            >
              <RefreshCw className="size-4" />
            </button>
            <a
              href="/personalizeaza"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-violet-200 px-4 text-xs font-semibold text-violet-950 hover:bg-violet-100"
            >
              Deschide configuratorul <ExternalLink className="size-3.5" />
            </a>
          </div>
        </div>
        <nav
          aria-label="Secțiunile atelierului"
          className="grid grid-cols-2 gap-1 border-t border-white/10 bg-[#0b1325]/60 p-1.5 sm:flex sm:flex-wrap"
        >
          {sections.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={section === id}
              onClick={() => {
                setSection(id);
                setVisited((prev) => (prev.includes(id) ? prev : [...prev, id]));
              }}
              className={`flex min-h-11 items-center gap-2 rounded-lg border px-2.5 text-left text-xs font-medium sm:px-4 ${section === id ? "border-violet-300/25 bg-violet-400/15 text-violet-100" : "border-transparent text-slate-300 hover:bg-white/5"}`}
            >
              <Icon className="size-4 shrink-0" />
              {label}
            </button>
          ))}
        </nav>
      </header>
      <div hidden={section !== "orders"} className="space-y-4">
        <WorkshopOrders key={orderId ?? "all"} orderId={orderId} />
        <details
          onToggle={(event) => setLegacyOpen(event.currentTarget.open)}
          className="rounded-xl border border-slate-700/80 bg-[#101a2b] p-3 sm:p-4"
        >
          <summary className="cursor-pointer text-sm font-medium">
            Cereri de personalizare înregistrate anterior
          </summary>
          {legacyOpen && (
            <div className="mt-3 space-y-3">
              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-400/20 bg-red-950/30 p-3 text-sm text-red-200"
                >
                  {error}
                </p>
              )}
              {query.isError && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-400/20 bg-red-950/30 p-3 text-sm text-red-200"
                >
                  Cererile nu au putut fi încărcate. Reîncearcă.
                </p>
              )}

              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-lg font-semibold">
                    <Sparkles className="h-4 w-4 text-violet-300" /> Cereri
                  </h2>
                  <button
                    onClick={() => void refresh()}
                    className="rounded-lg border border-slate-700 p-2 text-slate-300"
                    aria-label="Reîncarcă"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
                </div>
                {query.isLoading ? <p className="text-sm text-slate-400">Se încarcă…</p> : null}
                {query.data?.requests.length === 0 && (
                  <p className="rounded-xl border border-dashed border-slate-600 bg-[#0d1728] p-6 text-sm text-slate-300">
                    Nu există cereri în acest registru.
                  </p>
                )}
                {query.data?.requests.map((request) => (
                  <article
                    key={request.id}
                    className="grid gap-4 rounded-xl border border-slate-700/70 bg-[#0d1728] p-4 lg:grid-cols-[1fr_auto] lg:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <strong>{request.customerName}</strong>
                      </div>
                      <p className="mt-2 text-sm text-slate-400">
                        {request.boxModel} · {request.boxColor} · {request.melody}
                        {request.engraving ? ` · „${request.engraving}”` : ""}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {request.email} · {request.phone} ·{" "}
                        {formatPersonalizationPrice(request.totalBani)}
                      </p>
                      {request.internalCode ? (
                        <p className="mt-1 font-mono text-xs text-cyan-200">
                          Cod intern: {request.internalCode} ·{" "}
                          {request.internalStatus
                            ? productionLabel[request.internalStatus]
                            : "Înregistrată"}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-2 lg:justify-end">
                      {!request.internalCode ? (
                        <button
                          type="button"
                          disabled={assigningId === request.id}
                          onClick={() => void assignCode(request.id)}
                          className="flex min-h-10 items-center gap-2 rounded-lg border border-cyan-300/25 px-3 text-xs font-semibold text-cyan-200 disabled:opacity-50"
                        >
                          Alocă cod intern
                        </button>
                      ) : null}
                      {request.internalCode &&
                      (request.internalStatus === "received" ||
                        request.internalStatus === "contacted" ||
                        (request.internalStatus === "approved" &&
                          request.procurementStatus === "received")) ? (
                        <button
                          type="button"
                          disabled={assigningId === request.id}
                          onClick={() =>
                            void advanceProduction(
                              request.id,
                              request.internalStatus === "approved" ? "in_production" : "approved",
                            )
                          }
                          className="flex min-h-10 items-center gap-2 rounded-lg border border-emerald-300/25 px-3 text-xs font-semibold text-emerald-200 disabled:opacity-50"
                        >
                          {request.internalStatus === "approved"
                            ? "Începe producția"
                            : "Aprobă producția"}
                        </button>
                      ) : null}
                      {request.internalStatus === "approved" &&
                        request.procurementStatus !== "received" && (
                          <span className="self-center text-xs text-amber-200">
                            Producția așteaptă primirea componentelor.
                          </span>
                        )}
                      {request.internalCode &&
                        request.internalStatus === "in_production" &&
                        request.procurementStatus === "received" && (
                          <button
                            type="button"
                            disabled={assigningId === request.id}
                            onClick={() => void advanceProduction(request.id, "shipped")}
                            className="flex min-h-10 items-center gap-2 rounded-lg border border-emerald-300/25 px-3 text-xs font-semibold text-emerald-200 disabled:opacity-50"
                          >
                            Marchează expediată
                          </button>
                        )}
                    </div>
                  </article>
                ))}
              </section>
            </div>
          )}
        </details>
      </div>
      {section === "projects" && <WorkshopProjects />}
      {visited.includes("production") && (
        <section hidden={section !== "production"} className="space-y-3">
          <h2 className="text-lg font-semibold">Loturi de imprimare din mai multe comenzi</h2>
          <WorkshopProduction />
        </section>
      )}
      {canSeeSettings && visited.includes("settings") && (
        <section
          hidden={section !== "settings"}
          id="configurari-atelier"
          className="min-w-0 space-y-3 scroll-mt-24"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Configurările atelierului</h2>
            <a
              href="/admin/procurement"
              className="text-xs text-violet-200 underline underline-offset-2"
            >
              Aprovizionarea modelelor
            </a>
          </div>
          <WorkshopSettings />
          <details className="rounded-xl border border-slate-700/80 bg-[#101a2b] p-3 sm:p-4">
            <summary className="cursor-pointer text-sm font-medium">
              Dimensiuni și profiluri tehnice
            </summary>
            <div className="mt-3">
              <WorkshopProfiles />
            </div>
          </details>
        </section>
      )}
    </div>
  );
}
