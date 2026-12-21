import { useState, useContext } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AdminAccessContext } from "@/admin/access-context";
import { Link } from "@tanstack/react-router";
import {
  corporateQuote,
  type CorporateProject,
  type CorporateRequest,
  type CorporateStatus,
} from "@/features/corporate/model";
const endpoint = "/api/v1/admin/corporate";
const labels: Record<CorporateStatus, string> = {
  requested: "Cereri noi",
  review: "În analiză",
  approved: "Ofertă acceptată",
  declined: "Închisă",
  ordered: "Comandă înregistrată",
};
const money = (value: number) =>
  `${(value / 100).toLocaleString("ro-RO", { minimumFractionDigits: 2 })} lei`;
type Listing = {
  projects: CorporateProject[];
  settings: { accepting_requests: number };
  counts: { status: CorporateStatus; count: number }[];
};
async function call<T>(body?: unknown): Promise<T> {
  const response = await fetch(
    endpoint,
    body
      ? {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }
      : undefined,
  );
  const result = (await response.json()) as { data: T; error?: string };
  if (!response.ok) throw Error(result.error || "Cererea a eșuat.");
  return result.data;
}
export default function CorporateGifts({ requestId }: { requestId?: string }) {
  const canWrite = useContext(AdminAccessContext).includes("orders.write");
  const client = useQueryClient();
  const listing = useQuery({ queryKey: ["corporate-projects"], queryFn: () => call<Listing>() });
  const [active, setActive] = useState<CorporateStatus | "all">("all");
  const [selected, setSelected] = useState<string | null>(requestId ?? null);
  const mutation = useMutation({
    mutationFn: (body: unknown) => call(body),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["corporate-projects"] });
      await client.invalidateQueries({ queryKey: ["admin", "orders"] });
    },
  });
  const project = listing.data?.projects.find((p) => p.id === selected);
  const usable =
    listing.data?.projects.filter((p) => active === "all" || p.status === active) || [];
  return (
    <div className="space-y-4 min-w-0">
      <header className="rounded-2xl border border-amber-200/20 bg-slate-900 p-4">
        <h1 className="text-2xl font-semibold text-white">Cadouri Corporate</h1>
        <p className="text-sm text-slate-300">
          Cereri și configurații B2B, confirmarea ofertelor și înregistrarea lor în Comenzi.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-amber-200/40 px-3 py-1 text-xs text-amber-100">
            149 lei/bucată · transport gratuit ≥ 10 · reducere 10% ≥ 20
          </span>
          <button
            type="button"
            className="rounded-lg border border-slate-600 px-3 py-2 text-sm text-white"
            disabled={!canWrite || !listing.data || mutation.isPending}
            onClick={() =>
              mutation.mutate({
                action: "settings",
                accepting: !listing.data?.settings.accepting_requests,
              })
            }
          >
            {listing.data?.settings.accepting_requests
              ? "Oprește cererile noi"
              : "Activează cererile"}
          </button>
          <a
            className="rounded-lg border border-slate-600 px-3 py-2 text-sm text-white"
            href="/cadouri-corporate"
            target="_blank"
            rel="noreferrer"
          >
            Vezi pagina Corporate ↗
          </a>
        </div>
      </header>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
        {(Object.keys(labels) as CorporateStatus[]).map((status) => (
          <button
            type="button"
            key={status}
            aria-pressed={active === status}
            onClick={() => setActive(active === status ? "all" : status)}
            className={`rounded-xl border p-3 text-left ${active === status ? "border-amber-300 bg-amber-300/10" : "border-slate-700 bg-slate-900"}`}
          >
            <strong className="block text-xl text-white">
              {listing.isLoading
                ? "…"
                : (listing.data?.counts.find((c) => c.status === status)?.count ?? 0)}
            </strong>
            <span className="text-xs text-slate-300">{labels[status]}</span>
          </button>
        ))}
      </div>
      {listing.isLoading && <p role="status">Se încarcă proiectele…</p>}
      {listing.isError && (
        <p role="alert" className="text-rose-300">
          Datele nu au putut fi preluate.
        </p>
      )}
      {mutation.isError && (
        <p role="alert" className="text-rose-300">
          {mutation.error.message}
        </p>
      )}
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <section className="space-y-2">
          <div className="flex justify-between items-center">
            <h2 className="font-semibold text-white">Proiecte recente</h2>
            <button
              className="text-sm text-amber-200"
              type="button"
              onClick={() => setActive("all")}
            >
              Toate
            </button>
          </div>
          {!usable.length && !listing.isLoading && (
            <p className="rounded-xl bg-slate-900 p-4 text-slate-300 text-sm">
              Nicio cerere în această etapă.
            </p>
          )}
          {usable.map((p) => {
            const d = JSON.parse(p.details_json) as CorporateRequest;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelected(p.id)}
                className={`block text-left w-full rounded-xl border p-3 ${selected === p.id ? "border-amber-300 bg-slate-800" : "border-slate-700 bg-slate-900"}`}
              >
                <span className="block font-semibold text-white break-words">{d.company}</span>
                <span className="block text-sm text-slate-300">
                  {d.quantity} cutiuțe · {money(corporateQuote(d.quantity).merchandise)}
                </span>
                <span className="text-xs text-amber-200">
                  {labels[p.status]} ·{" "}
                  {new Date(p.created_at.replace(" ", "T") + "Z").toLocaleDateString("ro-RO")}
                </span>
              </button>
            );
          })}
        </section>
        {project && (
          <ProjectDetail
            key={project.id + project.status}
            project={project}
            pending={!canWrite || mutation.isPending}
            send={(body) => mutation.mutate(body)}
          />
        )}
      </div>
    </div>
  );
}
function ProjectDetail({
  project,
  pending,
  send,
}: {
  project: CorporateProject;
  pending: boolean;
  send: (body: unknown) => void;
}) {
  const d = JSON.parse(project.details_json) as CorporateRequest,
    q = corporateQuote(d.quantity);
  const [shipping, setShipping] = useState(q.freeShipping ? "0" : ""),
    [address, setAddress] = useState(d.address),
    [billing, setBilling] = useState(d.address),
    [billingTown, setBillingTown] = useState(d.town),
    [billingCounty, setBillingCounty] = useState(d.county),
    [tax, setTax] = useState(d.taxId);
  const [accepted, setAccepted] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"bank_transfer" | "cash_on_delivery">(
    "bank_transfer",
  );
  return (
    <section className="rounded-2xl border border-slate-700 bg-slate-900 p-4 space-y-3 min-w-0">
      <h2 className="text-xl font-semibold text-white break-words">{d.company}</h2>
      <div className="text-xs text-slate-400">
        Proiect {project.id} · {labels[project.status]}
      </div>
      <dl className="grid grid-cols-2 gap-2 text-sm text-slate-200">
        <div>
          <dt className="text-slate-400">Contact</dt>
          <dd>{d.contact}</dd>
          <dd className="break-all">{d.email}</dd>
          <dd>{d.phone}</dd>
        </div>
        <div>
          <dt className="text-slate-400">Destinație</dt>
          <dd>{d.address}</dd>
          <dd>
            {d.town}, {d.county}
          </dd>
          <dd>{d.date || "Termen de confirmat"}</dd>
        </div>
        <div>
          <dt className="text-slate-400">Configurație</dt>
          <dd>
            {d.model} · {d.finish === "black" ? "Negru" : "Bej"}
          </dd>
          <dd>{d.melody}</dd>
        </div>
        <div>
          <dt className="text-slate-400">Ofertă</dt>
          <dd>{d.quantity} × 149 lei</dd>
          <dd>Reducere {money(q.discount)}</dd>
          <dd>
            {money(q.merchandise)} ·{" "}
            {q.freeShipping ? "transport gratuit" : "transport de stabilit"}
          </dd>
        </div>
      </dl>
      {d.notes && (
        <p className="text-sm text-slate-200 whitespace-pre-wrap break-words">{d.notes}</p>
      )}
      {project.logo_key && (
        <div className="rounded-lg border border-slate-700 p-3">
          <h3 className="text-sm font-medium">Logo / imagine</h3>
          <img
            src={`${endpoint}/${project.id}/logo`}
            alt="Logo și imagine trimisă de client"
            className="max-h-28 max-w-full object-contain bg-slate-700 rounded my-2"
          />
          <a
            className="text-sm text-amber-200"
            href={`${endpoint}/${project.id}/logo`}
            download="corporate-logo.png"
          >
            Descarcă fișierul
          </a>
          <p className="text-xs text-slate-300">
            Poziție X {d.frame.x}, Y {d.frame.y} · Scară {d.frame.scale}
          </p>
        </div>
      )}
      {Object.keys(d.names).length > 0 && (
        <details className="rounded-lg border border-slate-700 p-2">
          <summary className="cursor-pointer text-sm">
            Personalizări individuale ({Object.keys(d.names).length})
          </summary>
          <ol className="mt-2 space-y-1 text-sm text-slate-200">
            {Object.entries(d.names).map(([index, p]) => (
              <li key={index} className="break-words">
                {index}. <strong>{p.name}</strong>
                {p.lines.filter(Boolean).map((line, i) => (
                  <div className="pl-4" key={i}>
                    {line}
                  </div>
                ))}
              </li>
            ))}
          </ol>
        </details>
      )}
      {project.order_id ? (
        <Link
          to="/admin/orders"
          search={{ orderId: project.order_id }}
          className="inline-flex rounded-lg bg-amber-300 p-2 text-slate-950 text-sm font-semibold"
        >
          Deschide comanda
        </Link>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["review", "În analiză"],
                ["approved", "Confirmă oferta acceptată de client"],
                ["declined", "Închide cererea"],
              ] as const
            ).map(([status, label]) => (
              <button
                key={status}
                type="button"
                disabled={pending || project.status === status}
                onClick={() => send({ action: "status", id: project.id, status })}
                className="rounded-lg border border-slate-600 px-3 py-2 text-xs text-white disabled:opacity-40"
              >
                {label}
              </button>
            ))}
          </div>
          {project.status === "approved" && (
            <form
              className="grid gap-2 text-sm border-t border-slate-700 pt-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!accepted) return;
                send({
                  action: "order",
                  id: project.id,
                  shippingBani: q.freeShipping ? 0 : Math.round(Number(shipping) * 100),
                  paymentMethod,
                  address,
                  billingAddress: billing,
                  billingTown,
                  billingCounty,
                  taxId: tax,
                });
              }}
            >
              <h3 className="font-semibold">Înregistrează comanda în magazin</h3>
              <p className="text-xs text-slate-300">
                Confirmă în prealabil stocul, designul, prețul, adresele și acceptul clientului.
                Facturarea și expedierea folosesc fluxul curent.
              </p>
              {(
                [
                  ["Cost transport (lei)", shipping, setShipping],
                  ["Adresă livrare", address, setAddress],
                  ["Adresă facturare", billing, setBilling],
                  ["Localitate facturare", billingTown, setBillingTown],
                  ["Județ facturare", billingCounty, setBillingCounty],
                  ["CUI / cod fiscal", tax, setTax],
                ] as const
              ).map(([label, value, setter], i) => (
                <label key={label} className="block text-xs text-slate-300">
                  {label}
                  <input
                    required
                    type={i === 0 ? "number" : "text"}
                    min={i === 0 ? 0 : undefined}
                    step={i === 0 ? 0.01 : undefined}
                    disabled={i === 0 && q.freeShipping}
                    value={value}
                    onChange={(e) => setter(e.target.value)}
                    className="block w-full rounded-md border border-slate-600 bg-slate-950 p-2 text-white mt-1"
                  />
                </label>
              ))}
              <label className="text-xs text-slate-300">
                Metodă plată
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}
                  className="block w-full rounded-md border border-slate-600 bg-slate-950 p-2 text-white mt-1"
                >
                  <option value="bank_transfer">Transfer bancar</option>
                  <option value="cash_on_delivery">Ramburs</option>
                </select>
              </label>
              <label className="flex items-start gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={accepted}
                  onChange={(e) => setAccepted(e.target.checked)}
                  required
                />{" "}
                Am verificat oferta și am acceptul clientului.
              </label>
              <button
                disabled={pending || !accepted}
                className="rounded-lg bg-amber-300 p-2 text-slate-950 font-semibold disabled:opacity-40"
              >
                Creează comanda
              </button>
            </form>
          )}
        </>
      )}
    </section>
  );
}
