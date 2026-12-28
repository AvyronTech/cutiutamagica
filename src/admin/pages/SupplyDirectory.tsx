import { useContext, useState, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Building2,
  ChevronDown,
  ContactRound,
  ExternalLink,
  Package,
  PenLine,
  Plus,
  Search,
  Ship,
  Star,
  Truck,
} from "lucide-react";
import { AdminAccessContext } from "../access-context";
import { useWorkspaceActive } from "../workspace-activity";
import { getSupplyDirectory } from "@/lib/supply-partners.functions";
import {
  matchesPartner,
  newPartner,
  stages,
  type Partner,
  type PartnerKind,
  type PartnerInput,
  type Freight,
  type Quote,
} from "@/lib/supply-partners";
import { SupplyPartnerForm } from "./SupplyPartnerForm";

const money = (value: string, currency: string, basis: string) =>
  value === "" ? "De confirmat" : value.replace(".", ",") + " " + currency + " / " + basis;
const join = (...items: string[]) => items.filter(Boolean).join(" · ");
const displayDate = new Intl.DateTimeFormat("ro-RO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Bucharest",
});
function ProductQuote({ quote: q, full }: { quote: Quote; full: boolean }) {
  return (
    <span className="block space-y-1">
      <span className="block text-sm font-medium text-slate-100">{q.name}</span>
      <span className="block text-xs leading-5 text-slate-300">
        {join(
          q.quantity && q.quantity + " " + q.unit,
          q.minimum && "min. " + q.minimum + " " + q.unit,
        )}
        {q.minimum || q.quantity ? " · " : ""}
        <span className="font-semibold tabular-nums text-amber-100">
          {money(q.price, q.currency, q.unit)}
        </span>
      </span>
      {full && q.notes && <span className="block text-xs leading-5 text-slate-400">{q.notes}</span>}
    </span>
  );
}
function Rate({ route: r, full }: { route: Freight; full: boolean }) {
  return (
    <span className="block space-y-1">
      <span className="block text-sm font-medium text-slate-100">
        {join(r.mode, [r.origin, r.destination].filter(Boolean).join(" → "))}
      </span>
      <span className="block text-xs leading-5 text-slate-300">
        <span className="font-semibold tabular-nums text-cyan-100">
          {money(r.cost, r.currency, r.basis)}
        </span>
        {r.duration && " · " + r.duration}
        {r.terms && " · " + r.terms}
      </span>
      {full && r.notes && <span className="block text-xs leading-5 text-slate-400">{r.notes}</span>}
    </span>
  );
}
function PartnerCard({
  partner,
  edit,
  canEdit,
}: {
  partner: Partner;
  edit: () => void;
  canEdit: boolean;
}) {
  const p = partner.profile;
  const freight = partner.kind === "freight";
  const [open, setOpen] = useState(false);
  const contact = join(p.contact, p.phone, p.email || p.messenger);
  const count = p.offers.length;
  const Icon = freight ? Ship : Building2;
  return (
    <article className="min-w-0 overflow-hidden rounded-xl border border-slate-700/80 bg-[#101b2c] [overflow-wrap:anywhere]">
      <button
        type="button"
        className="block w-full min-w-0 p-3 text-left hover:bg-white/[.025] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cyan-200 sm:p-4"
        aria-expanded={open}
        aria-controls={"partner-" + partner.id}
        aria-label={(open ? "Închide fișa " : "Deschide fișa ") + p.name}
        onClick={() => setOpen(!open)}
      >
        <span className="flex items-start gap-3">
          <span
            className={`grid size-10 shrink-0 place-items-center rounded-xl ${freight ? "bg-cyan-400/10 text-cyan-200" : "bg-amber-300/10 text-amber-200"}`}
          >
            <Icon className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <strong className="text-base text-white">{p.name}</strong>
              <span
                className={`inline-flex items-center gap-1 rounded-full border border-current/20 px-2 py-0.5 text-[11px] ${p.stage === "Preferat" ? "bg-emerald-300/10 text-emerald-200" : p.stage === "Inactiv" ? "text-slate-400" : "text-sky-200"}`}
              >
                {p.stage === "Preferat" && <Star className="size-3" />}
                {p.stage}
              </span>
            </span>
            <span className="mt-1 block text-xs text-slate-400">
              {join(p.type, p.source, p.location)}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-2 pt-2 text-xs text-slate-300">
            <span className="hidden sm:inline">{open ? "Restrânge" : "Vezi fișa"}</span>
            <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
          </span>
        </span>
        <span
          className={`mt-4 grid min-w-0 gap-4 border-t border-slate-700/70 pt-3 sm:grid-cols-2 ${!freight ? "lg:grid-cols-3" : ""}`}
        >
          {!freight && (
            <span className="min-w-0">
              <span className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-200">
                <Package className="size-3.5" />
                Produse · {count}
              </span>
              {p.offers[0] ? (
                <>
                  <ProductQuote quote={p.offers[0]} full={false} />
                  {count > 1 && (
                    <span className="mt-1 block text-xs text-slate-400">
                      +{" "}
                      {p.offers
                        .slice(1, 3)
                        .map((q) =>
                          join(
                            q.name,
                            q.quantity && q.quantity + " " + q.unit,
                            money(q.price, q.currency, q.unit),
                          ),
                        )
                        .join(" / ")}
                      {count > 3 ? "…" : ""}
                    </span>
                  )}
                </>
              ) : (
                <span className="text-xs text-slate-400">Fără oferte încă</span>
              )}
            </span>
          )}
          <span className="min-w-0">
            <span className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-cyan-200">
              <Truck className="size-3.5" />
              Transport · {p.routes.length}
            </span>
            {p.routes[0] ? (
              <Rate route={p.routes[0]} full={false} />
            ) : (
              <span className="text-xs text-slate-400">Tarif de confirmat</span>
            )}
            {p.routes.length > 1 && (
              <span className="mt-1 block text-xs text-slate-400">
                +{" "}
                {p.routes
                  .slice(1, 4)
                  .map((r) => r.mode + " · " + money(r.cost, r.currency, r.basis))
                  .join(" / ")}
                {p.routes.length > 4 ? "…" : ""}
              </span>
            )}
          </span>
          <span className="min-w-0">
            <span className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-violet-200">
              <ContactRound className="size-3.5" />
              Contact
            </span>
            <span className="block text-sm leading-5 text-slate-200">
              {contact || "Date de completat"}
            </span>
          </span>
        </span>
      </button>
      <div
        id={"partner-" + partner.id}
        hidden={!open}
        className="border-t border-slate-700 bg-slate-950/30 p-3 sm:p-4"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-400">
            Actualizat pe {displayDate.format(new Date(partner.updatedAt))}
          </p>
          {canEdit && (
            <button
              type="button"
              onClick={edit}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-600 px-3 text-xs font-medium text-white hover:border-cyan-300"
            >
              <PenLine className="size-4" />
              Editează fișa
            </button>
          )}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {!!p.offers.length && (
            <div>
              <h4 className="mb-2 text-sm font-semibold text-amber-100">Oferte de produse</h4>
              <div className="space-y-3">
                {p.offers.map((q, i) => (
                  <ProductQuote key={i} quote={q} full />
                ))}
              </div>
            </div>
          )}
          {!!p.routes.length && (
            <div>
              <h4 className="mb-2 text-sm font-semibold text-cyan-100">
                Tarife și servicii de transport
              </h4>
              <div className="space-y-3">
                {p.routes.map((r, i) => (
                  <Rate key={i} route={r} full />
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="mt-4 space-y-2 border-t border-slate-700/60 pt-3 text-sm text-slate-300">
          {contact && <p>{join(p.contact, p.phone, p.email, p.messenger)}</p>}
          {p.url && (
            <a
              href={p.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-cyan-200 underline underline-offset-2"
            >
              Deschide profilul <ExternalLink className="size-3.5" />
            </a>
          )}
          {p.notes && <p className="whitespace-pre-wrap leading-6">{p.notes}</p>}
        </div>
      </div>
    </article>
  );
}

export function SupplyDirectory({ kind }: { kind: PartnerKind }) {
  const active = useWorkspaceActive();
  const permissions = useContext(AdminAccessContext);
  const write = permissions.includes("inventory.write");
  const load = useServerFn(getSupplyDirectory);
  const query = useQuery({
    queryKey: ["admin", "supply-directory"],
    queryFn: () => load(),
    enabled: active,
    staleTime: 30000,
    gcTime: 0,
    retry: 1,
  });
  const header = useRef<HTMLElement>(null);
  const [editing, setEditing] = useState<PartnerInput | null>(null);
  const [notice, setNotice] = useState("");
  const [search, searchFor] = useState("");
  const [stage, filterBy] = useState("");
  const rows = (query.data ?? []).filter((row) => row.kind === kind);
  const preferred = (v: Partner) =>
    v.profile.stage === "Preferat" ? 0 : v.profile.stage === "Inactiv" ? 2 : 1;
  const visible = rows
    .filter(({ profile }) => (!stage || profile.stage === stage) && matchesPartner(profile, search))
    .sort((a, b) => preferred(a) - preferred(b));
  const freight = kind === "freight";
  const Icon = freight ? Ship : Building2;
  const title = freight ? "Modalități de transport pentru import din China" : "Furnizori";
  const add = freight ? "Adaugă partener" : "Adaugă furnizor";
  const scrollToHeader = () =>
    requestAnimationFrame(() => header.current?.scrollIntoView({ block: "start" }));
  const edit = (row: PartnerInput) => {
    setNotice("");
    setEditing(row);
    scrollToHeader();
  };
  const close = (saved?: Partner) => {
    setEditing(null);
    scrollToHeader();
    if (saved) {
      searchFor("");
      filterBy("");
      setNotice("Fișă salvată · " + saved.profile.name);
    }
  };
  return (
    <section ref={header} aria-label={title} className="scroll-mt-24 min-w-0 space-y-3">
      <div
        className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 sm:p-5 ${freight ? "border-cyan-300/20 bg-[linear-gradient(115deg,#102835,#111b2d_72%)]" : "border-amber-200/20 bg-[linear-gradient(115deg,#292537,#121e30_72%)]"}`}
      >
        <div className="min-w-0 flex-1 basis-64">
          <p
            className={`mb-1.5 flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[.16em] ${freight ? "text-cyan-200" : "text-amber-200"}`}
          >
            <Icon className="size-4" />
            {freight ? "Logistică" : "Aprovizionare"}
            {query.data && (
              <span>
                · {rows.length} {rows.length === 1 ? "fișă" : "fișe"}
              </span>
            )}
          </p>
          <h2 className="text-lg font-semibold text-white sm:text-xl">{title}</h2>
          <p className="mt-1 text-sm leading-5 text-slate-300">
            {freight
              ? "Compară rute, tarife și timpi de tranzit pentru fiecare partener."
              : "O singură fișă pentru toate ofertele și datele de contact ale unei firme."}
          </p>
        </div>
        {write && !editing && (
          <button
            type="button"
            disabled={!query.data}
            className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-slate-950 disabled:opacity-50 ${freight ? "bg-cyan-200 hover:bg-cyan-100" : "bg-amber-200 hover:bg-amber-100"}`}
            onClick={() => edit(newPartner(kind))}
          >
            <Plus className="size-4" />
            {add}
          </button>
        )}
      </div>
      {notice && (
        <p className="break-words text-sm text-emerald-200" role="status">
          {notice}
        </p>
      )}
      {query.isPending && (
        <p role="status" className="text-sm text-slate-400">
          Se încarcă fișele…
        </p>
      )}
      {query.isError && (
        <p role="alert" className="text-sm text-rose-200">
          Fișele nu au putut fi actualizate.{" "}
          <button className="underline" onClick={() => void query.refetch()}>
            Reîncearcă
          </button>
        </p>
      )}
      {editing && write ? (
        <SupplyPartnerForm initial={editing} close={close} key={editing.id} />
      ) : (
        query.data && (
          <>
            {rows.length > 0 ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="relative min-w-0 flex-1 basis-full sm:basis-48">
                    <Search className="absolute left-3 top-3 size-4 text-slate-400" />
                    <input
                      type="search"
                      aria-label={freight ? "Caută parteneri de transport" : "Caută furnizori"}
                      className="h-10 w-full rounded-lg border border-slate-700 bg-slate-950/40 pl-9 pr-3 text-sm text-slate-100"
                      placeholder={freight ? "Firmă, rută, serviciu…" : "Firmă, produs, contact…"}
                      value={search}
                      onChange={(e) => searchFor(e.target.value)}
                    />
                  </label>
                  <select
                    aria-label={freight ? "Stadiu transportator" : "Stadiu furnizor"}
                    value={stage}
                    onChange={(e) => filterBy(e.target.value)}
                    className="min-h-10 max-w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-slate-200"
                  >
                    <option value="">Toate stadiile</option>
                    {stages.map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                  <span className="px-1 text-xs tabular-nums text-slate-400">
                    {visible.length} din {rows.length}
                  </span>
                </div>
                {visible.map((row) => (
                  <PartnerCard key={row.id} partner={row} canEdit={write} edit={() => edit(row)} />
                ))}
                {!visible.length && (
                  <button
                    type="button"
                    onClick={() => {
                      searchFor("");
                      filterBy("");
                    }}
                    className="text-sm text-cyan-200"
                  >
                    Nicio potrivire. Șterge filtrele
                  </button>
                )}
              </>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-700 p-4 text-sm text-slate-400">
                {freight
                  ? "Nu ai înregistrat încă parteneri de transport."
                  : "Nu ai înregistrat încă furnizori."}
              </p>
            )}
          </>
        )
      )}
    </section>
  );
}
