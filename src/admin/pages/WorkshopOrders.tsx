import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Archive,
  ImageIcon,
  Layers3,
  Inbox,
  Clock3,
  WalletCards,
  ChevronRight,
  ChevronDown,
  ClipboardList,
  ExternalLink,
  PackageCheck,
  Search,
} from "lucide-react";
import { useState } from "react";
import type {
  WorkshopArtwork,
  WorkshopQueue,
  WorkshopOrderCursor,
  WorkshopOrderDetails,
  WorkshopOrdersPage,
  WorkshopOrderSummary,
  WorkshopProject,
  WorkshopSavedSelection,
} from "@/lib/workshop-admin";
import { workshopRequest } from "../workshop-request";
import { WorkshopProduction } from "./WorkshopProduction";

const secondary =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-600 px-3 text-xs font-medium text-slate-200 hover:border-violet-300/60 focus-visible:outline-2 focus-visible:outline-violet-200";
const money = (bani: number, currency = "RON") =>
  new Intl.NumberFormat("ro-RO", { style: "currency", currency }).format(bani / 100);
const date = new Intl.DateTimeFormat("ro-RO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Bucharest",
});
const dateLabel = (iso: string) => {
  const value = new Date(iso.includes("T") ? iso : iso.replace(" ", "T") + "Z");
  return Number.isNaN(value.getTime()) ? iso : date.format(value);
};

function Artwork({
  label,
  item,
  showEmpty = false,
}: {
  label: string;
  item: WorkshopArtwork;
  showEmpty?: boolean;
}) {
  if (!showEmpty && !item.design && !item.attached && !item.brief) return null;
  return (
    <div className="min-w-0 rounded-lg bg-white/[.04] px-3 py-2">
      <dt className="text-[11px] font-medium text-slate-400">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-slate-200">
        {item.design ??
          (item.attached
            ? "Fotografie încărcată"
            : item.brief
              ? "Design la cerere"
              : "În așteptare")}
        {item.imageId && (
          <a
            className="ml-2 text-xs text-cyan-200 underline underline-offset-2"
            href={"/api/v1/admin/workshop/images/" + encodeURIComponent(item.imageId)}
            target="_blank"
            rel="noreferrer"
          >
            Deschide imaginea
          </a>
        )}
        {item.attached && item.crop && (
          <span className="mt-1 block text-xs text-slate-400">
            Încadrare salvată · sursă {item.crop.sourceWidth} × {item.crop.sourceHeight} px
          </span>
        )}
        {item.brief && (
          <span className="mt-1 block whitespace-pre-wrap text-xs text-slate-300">
            {item.brief}
          </span>
        )}
      </dd>
    </div>
  );
}

function SelectionDetails({ value }: { value: WorkshopSavedSelection }) {
  return (
    <dl className="grid min-w-0 gap-2 sm:grid-cols-2">
      <Artwork label="Imagine interioară" item={value.inside} showEmpty />
      <Artwork label="Imagine exterioară" item={value.outside} />
      {value.innerSize && (
        <div className="text-xs text-slate-300 sm:col-span-2">
          <dt className="inline">Suprafață interioară · </dt>
          <dd className="inline">
            {value.innerSize.width} × {value.innerSize.height} mm
            {value.version ? ` · Profil v${value.version}` : ""}
          </dd>
        </div>
      )}
      {value.original && (
        <div className="text-xs text-slate-300 sm:col-span-2">
          <dt className="inline">Original pentru restaurare · </dt>
          <dd className="inline">
            {value.originalId ? (
              <a
                href={"/api/v1/admin/workshop/images/" + encodeURIComponent(value.originalId)}
                target="_blank"
                rel="noreferrer"
                className="text-cyan-200 underline"
              >
                Deschide originalul
              </a>
            ) : (
              "Salvat în proiect"
            )}
          </dd>
        </div>
      )}
      {value.extras.length > 0 && (
        <div className="text-xs text-slate-300 sm:col-span-2">
          <dt className="inline font-semibold">Extra Magie · </dt>
          <dd className="inline">{value.extras.join(", ")}</dd>
        </div>
      )}
    </dl>
  );
}

function WorkshopOrder({
  order,
  initiallyOpen,
}: {
  order: WorkshopOrderSummary;
  initiallyOpen: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const detail = useQuery({
    queryKey: ["workshop-order", order.id],
    queryFn: () => workshopRequest<WorkshopOrderDetails>(`orders/${encodeURIComponent(order.id)}`),
    staleTime: 15_000,
    enabled: open,
  });
  const materialState: Record<string, string> = {
    held: "Rezervat",
    consumed: "Consumat",
    released: "Eliberat",
  };
  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="group overflow-hidden rounded-xl border border-slate-700/80 bg-[#101a2b] open:border-violet-300/40 hover:border-slate-500"
    >
      <summary className="flex min-h-20 cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-2 px-3 py-3 [&::-webkit-details-marker]:hidden sm:px-4">
        <div className="min-w-0 basis-full sm:min-w-56 sm:flex-1">
          <span className="block break-words text-sm font-semibold text-slate-100">
            {order.orderNumber}{" "}
            <span className="font-normal text-slate-300">· {order.customer}</span>
          </span>
          <span className="mt-1 block text-xs text-slate-400">
            {dateLabel(order.placedAt)} · {order.units} {order.units === 1 ? "cutiuță" : "cutiuțe"}
            {order.manual ? " · Comandă asistată" : ""}
          </span>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${order.status === "Nouă" ? "bg-cyan-300/10 text-cyan-200" : order.status === "Anulată" || order.status === "Returnată" ? "bg-rose-300/10 text-rose-200" : order.status === "Livrată" ? "bg-emerald-300/10 text-emerald-200" : "bg-violet-300/10 text-violet-200"}`}
          >
            {order.draft ? "Ciornă" : order.status}
          </span>
          {order.paymentPending && (
            <span className="rounded-full bg-amber-300/10 px-2 py-1 text-[11px] text-amber-200">
              Plată de verificat
            </span>
          )}
          {order.producedUnits > 0 && (
            <span className="rounded-full bg-emerald-300/10 px-2 py-1 text-[11px] text-emerald-200">
              Dosar de producție
            </span>
          )}
          <span className="ml-auto whitespace-nowrap text-sm font-semibold tabular-nums text-slate-100">
            {money(order.totalBani, order.currency)}
          </span>
          <ChevronDown
            className="size-4 shrink-0 text-slate-400 transition group-open:rotate-180 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </div>
      </summary>
      {open && (
        <div className="space-y-4 border-t border-slate-700/80 px-3 py-4 sm:px-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-300">
              {order.paymentPending
                ? "Verifică plata înainte de preluare."
                : order.producedUnits > 0
                  ? `Exemplare cu dosar · ${order.producedUnits} din ${order.units}`
                  : "Detalii de personalizare"}
            </span>
            <Link className={secondary} to="/admin/orders" search={{ orderId: order.id }}>
              {order.status === "Nouă" && !order.paymentPending
                ? "Verifică și preia comanda"
                : "Deschide comanda"}{" "}
              <ExternalLink className="size-3" />
            </Link>
          </div>
          {detail.isPending && (
            <p role="status" className="text-sm text-slate-400">
              Se încarcă dosarul comenzii…
            </p>
          )}
          {detail.isError && (
            <p role="alert" className="text-sm text-rose-200">
              Dosarul nu a putut fi încărcat.{" "}
              <button className="underline" onClick={() => void detail.refetch()}>
                Reîncearcă
              </button>
            </p>
          )}
          {detail.data && (
            <>
              <section aria-label="Configurațiile comenzii" className="space-y-2">
                {detail.data.lines.map((line) => (
                  <article
                    key={line.id}
                    className="space-y-2 rounded-lg border border-white/10 p-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="break-words text-sm font-semibold text-white">
                          {line.title} × {line.quantity}
                        </h3>
                        <p className="text-xs text-slate-300">
                          {[line.finish, line.melody, line.sku].filter(Boolean).join(" · ")}
                        </p>
                        {line.code && (
                          <p className="break-all text-[11px] text-slate-400">{line.code}</p>
                        )}
                      </div>
                      <span className="text-xs text-slate-200">
                        {money(line.totalBani, order.currency)}
                      </span>
                    </div>
                    {line.manualPhoto === "awaiting_upload" && (
                      <p className="text-xs text-amber-200">
                        Fotografia se poate atașa din fișa comenzii.
                      </p>
                    )}
                    {line.manualPhoto === "expired" && (
                      <p className="text-xs text-amber-200">
                        Fotografia a expirat conform perioadei de păstrare.
                      </p>
                    )}
                    <SelectionDetails value={line} />
                  </article>
                ))}
              </section>
              <section
                className="rounded-lg border border-white/10 p-3"
                aria-label="Materialele comenzii"
              >
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <PackageCheck className="size-4 text-emerald-300" /> Materialele comenzii
                </h3>
                {detail.data.materials.length ? (
                  <ul className="mt-2 divide-y divide-white/10 text-xs">
                    {detail.data.materials.map((m) => (
                      <li
                        key={m.id + m.state}
                        className="flex flex-wrap items-center justify-between gap-2 py-2"
                      >
                        <span>
                          {m.name} <span className="text-slate-400">· {m.code}</span>
                        </span>
                        <span>
                          {m.units} {m.unit}{" "}
                          <span className="ml-1 text-slate-300">
                            · {materialState[m.state] ?? m.state}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1.5 text-xs text-slate-400">
                    Comanda nu are consum de materiale înregistrat.
                  </p>
                )}
              </section>
            </>
          )}
          <WorkshopProduction orderId={order.id} />
        </div>
      )}
    </details>
  );
}

export function WorkshopOrders({ orderId }: { orderId?: string }) {
  const [input, setInput] = useState("");
  const [submitted, setSubmitted] = useState<string>();
  const search = submitted ?? orderId ?? "";
  const [queue, setQueue] = useState<WorkshopQueue>("all");
  const query = useInfiniteQuery({
    queryKey: ["workshop-orders", search, queue],
    initialPageParam: undefined as WorkshopOrderCursor | undefined,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ q: search, queue });
      if (pageParam) {
        params.set("beforeAt", pageParam.placedAt);
        params.set("beforeId", pageParam.id);
      }
      return workshopRequest<WorkshopOrdersPage>(`orders?${params}`);
    },
    getNextPageParam: (page) => page.next ?? undefined,
    staleTime: 15_000,
  });
  const totals = query.data?.pages[0]?.totals;
  const rows = query.data?.pages.flatMap((page) => page.orders) ?? [];
  return (
    <section className="space-y-3" aria-labelledby="workshop-orders-title">
      <div
        role="group"
        aria-label="Filtrează comenzile"
        className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3"
      >
        {(
          [
            {
              id: "all",
              label: "Toate dosarele",
              icon: Layers3,
              tone: "text-violet-300",
              glow: "bg-violet-400/10",
            },
            {
              id: "new",
              label: "De preluat",
              icon: Inbox,
              tone: "text-cyan-300",
              glow: "bg-cyan-400/10",
            },
            {
              id: "processing",
              label: "În procesare",
              icon: Clock3,
              tone: "text-emerald-300",
              glow: "bg-emerald-400/10",
            },
            {
              id: "payment",
              label: "Plată de verificat",
              icon: WalletCards,
              tone: "text-amber-300",
              glow: "bg-amber-400/10",
            },
          ] as const
        ).map(({ id, label, icon: Icon, tone, glow }) => (
          <button
            key={id}
            type="button"
            aria-pressed={queue === id}
            onClick={() => setQueue(id)}
            className={`relative flex min-w-0 flex-col gap-2 rounded-2xl border p-3 text-left transition-colors sm:p-4 ${queue === id ? "border-violet-300/60 bg-violet-400/10" : "border-slate-700/80 bg-[#101a2b] hover:border-slate-500"}`}
          >
            <span className="flex w-full items-center justify-between">
              <span className="text-2xl font-semibold tabular-nums text-white sm:text-3xl">
                {totals?.[id] ?? "—"}
              </span>
              <span className={`grid size-8 place-items-center rounded-xl ${glow} ${tone}`}>
                <Icon className="size-4" />
              </span>
            </span>
            <span className="text-xs font-medium text-slate-200">{label}</span>
          </button>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <h2
          id="workshop-orders-title"
          className="flex items-center gap-2 text-lg font-semibold text-white"
        >
          <ClipboardList className="size-5 text-violet-300" /> Comenzi personalizate
        </h2>
        <span className="text-xs text-slate-400" role="status">
          {search ? "În selecția curentă · " : ""}
          {totals?.[queue] != null ? `${rows.length} din ${totals[queue]}` : ""}
          {query.isFetching ? " · Se actualizează…" : ""}
        </span>
      </div>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(input.trim());
          setQueue("all");
        }}
      >
        <label className="relative min-w-36 flex-1">
          <span className="sr-only">Caută în comenzile personalizate</span>
          <Search className="absolute left-3 top-3 size-4 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            maxLength={128}
            placeholder="Comandă, client sau Magic ID"
            className="min-h-10 w-full rounded-lg border border-slate-600 bg-[#0b1525] px-3 pl-9 text-sm text-white"
          />
        </label>
        <button className={secondary}>Caută</button>
        {search && (
          <button
            type="button"
            className={secondary}
            onClick={() => {
              setInput("");
              setSubmitted("");
              setQueue("all");
            }}
          >
            Vezi toate
          </button>
        )}
      </form>
      {query.isPending && (
        <p role="status" className="text-sm text-slate-400">
          Se încarcă comenzile…
        </p>
      )}
      {query.isError && (
        <p role="alert" className="text-sm text-rose-200">
          Comenzile nu au putut fi încărcate.{" "}
          <button className="underline" onClick={() => void query.refetch()}>
            Reîncearcă
          </button>
        </p>
      )}
      {query.isSuccess && !rows.length && (
        <p className="rounded-lg border border-dashed border-slate-600 p-4 text-sm text-slate-300">
          {queue !== "all"
            ? "Nicio comandă pentru filtrul ales."
            : search
              ? "Nu am găsit comenzi pentru această căutare."
              : "Comenzile personalizate vor apărea aici după înregistrare."}
        </p>
      )}
      <div className="space-y-2">
        {rows.map((order) => (
          <WorkshopOrder
            key={order.id}
            order={order}
            initiallyOpen={submitted === undefined && order.id === orderId}
          />
        ))}
      </div>
      {query.hasNextPage && (
        <button
          className={secondary}
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          Mai multe comenzi
        </button>
      )}
    </section>
  );
}

function ProjectImage({ project }: { project: WorkshopProject }) {
  const [failed, setFailed] = useState(false);
  const attached = project.inside.attached || project.outside.attached || project.original;
  const params = new URLSearchParams({
    kind: project.kind,
    id: project.id,
    revision: String(project.revision ?? 0),
  });
  return (
    <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-white/10 bg-slate-950/60 text-slate-500">
      {attached && !failed ? (
        <img
          src={`/api/v1/admin/workshop/projects/thumbnail?${params}`}
          alt="Miniatura fotografiei încărcate"
          width="56"
          height="56"
          className="size-full object-contain"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <ImageIcon
          className="size-5"
          aria-label={failed ? "Miniatură indisponibilă" : "Fără fotografie"}
        />
      )}
    </span>
  );
}
export function WorkshopProjects() {
  const [filter, setFilter] = useState("all");
  const query = useQuery({
    queryKey: ["workshop-projects"],
    queryFn: () => workshopRequest<WorkshopProject[]>("projects"),
    staleTime: 15_000,
    gcTime: 0,
  });
  const projects = query.data ?? [];
  const bucket = (p: WorkshopProject) =>
    p.kind === "configuration" ? "configuration" : p.cartPending ? "cart" : "draft";
  const visible = projects.filter((p) => filter === "all" || bucket(p) === filter);
  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <Archive className="size-5 text-violet-300" />
        Ciorne și configurații fără comandă
      </h2>
      <p className="text-xs leading-relaxed text-slate-400">
        Ultimele 50 de proiecte din perioada de păstrare. Numerele reprezintă proiecte, inclusiv
        variante salvate de același client.
      </p>
      <div className="flex flex-wrap gap-2">
        {[
          ["all", "Toate"],
          ["draft", "Ciorne"],
          ["cart", "În coș"],
          ["configuration", "Configurații"],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
            className={
              secondary + " aria-pressed:border-violet-300/60 aria-pressed:bg-violet-400/10"
            }
          >
            {label}{" "}
            <span className="text-violet-200">
              {query.data ? projects.filter((p) => id === "all" || bucket(p) === id).length : "—"}
            </span>
          </button>
        ))}
      </div>
      {query.isPending && (
        <p role="status" className="text-sm text-slate-400">
          Se încarcă proiectele…
        </p>
      )}
      {query.isError && (
        <p role="alert" className="text-sm text-rose-200">
          Proiectele nu au putut fi încărcate.{" "}
          <button className="underline" onClick={() => void query.refetch()}>
            Reîncearcă
          </button>
        </p>
      )}
      {query.data && !visible.length && (
        <p className="text-sm text-slate-400">Nu există proiecte în această selecție.</p>
      )}
      {visible.map((project) => (
        <details
          key={project.kind + project.id + project.updatedAt + project.revision}
          className="group rounded-xl border border-slate-700/80 bg-[#101a2b] p-3 open:border-violet-300/40"
        >
          <summary className="flex cursor-pointer list-none items-center gap-3 text-sm text-slate-200 [&::-webkit-details-marker]:hidden">
            <ProjectImage project={project} />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-medium text-violet-200">
                {project.kind === "configuration"
                  ? "Configurație confirmată"
                  : project.cartPending
                    ? "Salvată în coș"
                    : "Ciornă"}
              </span>
              <span className="block break-words py-0.5 font-medium text-white">
                {[project.finish || project.body, project.melody].filter(Boolean).join(" · ") ||
                  "Model în lucru"}
              </span>
              <span className="block text-xs text-slate-400">{dateLabel(project.updatedAt)}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-slate-400 group-open:rotate-90" />
          </summary>
          <div className="mt-2 space-y-2">
            <p className="text-xs text-slate-300">
              {project.revision
                ? `Revizia ${project.revision}`
                : project.totalBani != null
                  ? money(project.totalBani)
                  : ""}
              {project.version ? ` · Profil v${project.version}` : ""}
            </p>
            <SelectionDetails value={project} />
          </div>
        </details>
      ))}
    </section>
  );
}
