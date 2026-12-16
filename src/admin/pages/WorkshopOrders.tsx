import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Archive,
  ChevronDown,
  ClipboardList,
  ExternalLink,
  PackageCheck,
  Search,
} from "lucide-react";
import { useState } from "react";
import type {
  WorkshopArtwork,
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
      className="group overflow-hidden rounded-xl border border-slate-700/80 bg-[#101a2b]"
    >
      <summary className="flex min-h-20 cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-2 px-3 py-3 [&::-webkit-details-marker]:hidden sm:px-4">
        <div className="min-w-0 flex-1">
          <span className="block break-words text-sm font-semibold text-slate-100">
            {order.orderNumber}{" "}
            <span className="font-normal text-slate-300">· {order.customer}</span>
          </span>
          <span className="mt-1 block text-xs text-slate-400">
            {dateLabel(order.placedAt)} · {order.units} {order.units === 1 ? "cutiuță" : "cutiuțe"}
            {order.manual ? " · Comandă asistată" : ""}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-violet-300/10 px-2 py-1 text-[11px] text-violet-200">
            {order.status}
          </span>
          {order.paymentPending && (
            <span className="rounded-full bg-amber-300/10 px-2 py-1 text-[11px] text-amber-200">
              Plată de confirmat
            </span>
          )}
          {order.producedUnits > 0 && (
            <span className="rounded-full bg-emerald-300/10 px-2 py-1 text-[11px] text-emerald-200">
              Dosar de producție
            </span>
          )}
          <span className="text-sm font-semibold text-slate-100">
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
          <div className="flex justify-end">
            <Link className={secondary} to="/admin/orders" search={{ orderId: order.id }}>
              Deschide comanda <ExternalLink className="size-3" />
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
  const query = useInfiniteQuery({
    queryKey: ["workshop-orders", search],
    initialPageParam: undefined as WorkshopOrderCursor | undefined,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ q: search });
      if (pageParam) {
        params.set("beforeAt", pageParam.placedAt);
        params.set("beforeId", pageParam.id);
      }
      return workshopRequest<WorkshopOrdersPage>(`orders?${params}`);
    },
    getNextPageParam: (page) => page.next ?? undefined,
    staleTime: 15_000,
  });
  const rows = query.data?.pages.flatMap((page) => page.orders) ?? [];
  return (
    <section className="space-y-3" aria-labelledby="workshop-orders-title">
      <h2
        id="workshop-orders-title"
        className="flex items-center gap-2 text-lg font-semibold text-white"
      >
        <ClipboardList className="size-5 text-violet-300" /> Comenzi personalizate
      </h2>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(input.trim());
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
            placeholder="Număr de comandă, client sau Magic ID"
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
          {search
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

export function WorkshopProjects() {
  const [open, setOpen] = useState(false);
  const query = useQuery({
    queryKey: ["workshop-projects"],
    queryFn: () => workshopRequest<WorkshopProject[]>("projects"),
    enabled: open,
    staleTime: 15_000,
  });
  return (
    <details
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="rounded-xl border border-slate-700/80 bg-[#101a2b] p-3 sm:p-4"
    >
      <summary className="cursor-pointer text-sm font-medium text-slate-200">
        <Archive className="mr-2 inline size-4 text-slate-400" /> Ciorne și configurații fără
        comandă
      </summary>
      {open && (
        <div className="mt-3 space-y-2">
          <p className="text-xs text-slate-400">
            Cele mai recente 50 de proiecte aflate în perioada de păstrare.
          </p>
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
          {query.data?.length === 0 && (
            <p className="text-sm text-slate-400">
              Nu sunt proiecte salvate în perioada de păstrare.
            </p>
          )}
          {query.data?.map((project) => (
            <details
              key={project.kind + project.id}
              className="rounded-lg border border-white/10 p-2.5"
            >
              <summary className="cursor-pointer break-words text-sm text-slate-200">
                {[
                  project.finish || project.body,
                  project.melody,
                  project.kind === "draft"
                    ? project.cartPending
                      ? "Salvată în coș"
                      : "Ciornă"
                    : "Configurație confirmată",
                ]
                  .filter(Boolean)
                  .join(" · ")}
                <span className="ml-2 text-xs text-slate-400">{dateLabel(project.updatedAt)}</span>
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
        </div>
      )}
    </details>
  );
}
