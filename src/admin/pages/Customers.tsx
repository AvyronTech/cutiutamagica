import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  ShoppingBag,
  Sparkles,
  UserRoundCheck,
  Users,
} from "lucide-react";
import { useContext, useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AdminAccessContext } from "@/admin/access-context";
import {
  getAdminCustomerDetail,
  getAdminCustomers,
  updateAdminCustomerAccount,
} from "@/lib/customer-admin.functions";
import type { AccountStatus, CustomerScope } from "@/server/db/customer-admin.repository";

type Detail = Awaited<ReturnType<typeof getAdminCustomerDetail>>;
const money = (bani: number, currency: string) =>
  (bani / 100).toLocaleString("ro-RO", { style: "currency", currency });
const date = (value: string | null) =>
  value && Number.isFinite(Date.parse(value))
    ? new Intl.DateTimeFormat("ro-RO", {
        dateStyle: "medium",
        timeZone: "Europe/Bucharest",
      }).format(new Date(value))
    : "—";
const field =
  "mt-1 min-h-10 w-full rounded-lg border border-slate-600 bg-slate-950/60 px-3 text-sm text-white";
const scopes = [
  {
    id: "orders",
    label: "Clienți cu comenzi",
    note: "Cumpărători cu sau fără cont",
    icon: ShoppingBag,
  },
  {
    id: "registered",
    label: "Clienți înregistrați",
    note: "Conturi de magazin, inclusiv fără comenzi",
    icon: UserRoundCheck,
  },
] as const;
const paymentLabels: Record<string, string> = {
  paid: "Plătită",
  unpaid: "Neplătită",
  authorized: "Autorizată",
  failed: "Plată eșuată",
  refunded: "Rambursată",
  partially_refunded: "Rambursată parțial",
};
const orderLabels: Record<string, string> = {
  pending: "În așteptare",
  confirmed: "Confirmată",
  processing: "În lucru",
  completed: "Finalizată",
  cancelled: "Anulată",
};
const rewardsLabels: Record<string, string> = {
  redeem_credit: "Credit folosit",
  referral_purchase: "Recomandare",
  order_delivered: "Comandă livrată",
  approved_review: "Recenzie aprobată",
  product_share: "Distribuire produs",
  reversal: "Regularizare",
};

function AccountEditor({ customer }: { customer: Detail["customer"] }) {
  const client = useQueryClient();
  const save = useServerFn(updateAdminCustomerAccount);
  const [name, setName] = useState(customer.accountName ?? "");
  const [status, setStatus] = useState<AccountStatus>(customer.accountStatus ?? "active");
  const mutation = useMutation({
    mutationFn: save,
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["admin", "customers"] }),
        client.invalidateQueries({ queryKey: ["admin", "customer-directory-detail"] }),
      ]);
      toast.success("Setările contului au fost salvate.");
    },
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!customer.accountId || customer.accountName === null || !customer.accountStatus) return;
    mutation.mutate({
      data: {
        id: customer.accountId,
        displayName: name.trim(),
        status,
        expectedName: customer.accountName,
        expectedStatus: customer.accountStatus,
      },
    });
  }
  return (
    <form
      onSubmit={submit}
      className="space-y-3 rounded-xl border border-slate-700 bg-slate-950/30 p-3 sm:p-4"
    >
      <h3 className="text-sm font-semibold text-white">Setări cont</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="min-w-0 text-sm">
          Nume afișat
          <input
            className={field}
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength={2}
            maxLength={60}
            required
          />
        </label>
        <label className="min-w-0 text-sm">
          Acces la cont
          <select
            className={field}
            value={status}
            onChange={(event) => setStatus(event.target.value as AccountStatus)}
          >
            <option value="active">Activ</option>
            <option value="blocked">Blocat</option>
          </select>
        </label>
      </div>
      {status === "blocked" && customer.accountStatus !== "blocked" && (
        <p className="text-xs text-amber-200">
          Blocarea închide sesiunile existente și oprește autentificarea până la reactivare.
        </p>
      )}
      {mutation.isError && (
        <p role="alert" className="text-xs text-rose-200">
          {mutation.error.message}
        </p>
      )}
      <button
        type="submit"
        disabled={
          mutation.isPending ||
          (name.trim() === customer.accountName && status === customer.accountStatus)
        }
        className="min-h-10 rounded-lg bg-cyan-200 px-4 text-sm font-semibold text-slate-950 disabled:opacity-50"
      >
        {mutation.isPending ? "Se salvează…" : "Salvează setările contului"}
      </button>
    </form>
  );
}

function CustomerDetail({
  scope,
  id,
  close,
}: {
  scope: CustomerScope;
  id: string;
  close: () => void;
}) {
  const load = useServerFn(getAdminCustomerDetail);
  const canEdit = useContext(AdminAccessContext).includes("customers.write");
  const detail = useQuery({
    queryKey: ["admin", "customer-directory-detail", scope, id],
    queryFn: () => load({ data: { scope, id } }),
  });
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView({ block: "nearest" });
  }, [scope, id]);
  const data = detail.data;
  const customer = data?.customer;
  return (
    <section
      ref={ref}
      id={`client-detail-${id}`}
      tabIndex={-1}
      aria-label="Fișa clientului"
      className="space-y-4 border-t border-cyan-300/25 bg-slate-900 p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-white">
            {customer?.name ?? "Fișa clientului"}
          </h3>
          {customer && (
            <p className="mt-1 break-words text-sm text-slate-400">
              {customer.email ?? "Fără e-mail"}
              {customer.phone ? ` · ${customer.phone}` : ""}
            </p>
          )}
        </div>
        <button
          type="button"
          className="min-h-9 rounded-lg border border-slate-600 px-3 text-xs text-slate-200"
          onClick={close}
        >
          Închide fișa
        </button>
      </div>
      {detail.isPending && (
        <p role="status" className="text-sm text-slate-400">
          Se încarcă fișa…
        </p>
      )}
      {detail.isError && (
        <p role="alert" className="text-sm text-rose-200">
          Fișa nu poate fi încărcată.{" "}
          <button onClick={() => void detail.refetch()} className="underline">
            Reîncearcă
          </button>
        </p>
      )}
      {data && customer && (
        <>
          {customer.accountId && (
            <div className="flex flex-wrap gap-x-5 gap-y-2 rounded-xl border border-slate-700 p-3 text-xs text-slate-200">
              <span>Cont {customer.accountStatus === "blocked" ? "blocat" : "activ"}</span>
              <span>Înregistrat la {date(customer.accountCreatedAt)}</span>
              <span>{customer.loginMode}</span>
              <span className="inline-flex items-center gap-1 text-amber-100">
                <Sparkles size={14} /> {data.availableStars} Magic Stars
              </span>
              {customer.accountEmail !== customer.email && (
                <span className="break-all">E-mail cont · {customer.accountEmail}</span>
              )}
            </div>
          )}
          <div className="grid gap-3 lg:grid-cols-2">
            <section
              aria-label="Istoric comercial"
              className="min-w-0 space-y-3 rounded-xl border border-slate-700 p-3 sm:p-4"
            >
              <h4 className="text-sm font-semibold text-white">Istoric comercial</h4>
              {data.totals.length > 0 && (
                <dl className="space-y-2">
                  {data.totals.map((entry) => (
                    <div
                      key={entry.currency}
                      className="grid grid-cols-2 gap-2 rounded-lg bg-slate-950/50 p-2 text-xs"
                    >
                      <div>
                        <dt className="text-slate-400">Comenzi · livrate</dt>
                        <dd className="mt-1 font-medium">
                          {entry.orders} · {entry.delivered}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Încasări nete</dt>
                        <dd className="mt-1 font-medium">{money(entry.paid, entry.currency)}</dd>
                      </div>
                    </div>
                  ))}
                </dl>
              )}
              {data.orders.length ? (
                <ul
                  className="max-h-72 divide-y divide-slate-700 overflow-y-auto"
                  aria-label="Ultimele 20 de comenzi"
                >
                  {data.orders.map((order) => (
                    <li
                      key={order.orderNumber}
                      className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-2 text-xs"
                    >
                      <div>
                        <strong>{order.orderNumber}</strong>
                        <p className="mt-1 text-slate-400">
                          {order.channel} · {date(order.placedAt)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p>{money(order.totalBani, order.currency)}</p>
                        <p className="mt-1 text-slate-400">
                          {orderLabels[order.orderStatus] ?? order.orderStatus} ·{" "}
                          {paymentLabels[order.paymentStatus] ?? order.paymentStatus}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-400">Încă nu există comenzi asociate.</p>
              )}
            </section>
            {customer.accountId && (
              <div className="min-w-0 space-y-3">
                {canEdit && (
                  <AccountEditor
                    key={`${customer.accountId}:${customer.accountName}:${customer.accountStatus}`}
                    customer={customer}
                  />
                )}
                <details className="rounded-xl border border-slate-700 p-3">
                  <summary className="cursor-pointer text-sm font-medium">
                    <span className="inline-flex items-center gap-2">
                      <CalendarDays size={15} /> Momente salvate
                    </span>
                  </summary>
                  {data.moments.length ? (
                    <ul className="mt-2 space-y-2 text-xs text-slate-300">
                      {data.moments.map((moment) => (
                        <li key={moment.id} className="flex flex-wrap justify-between gap-2">
                          <span>{moment.personName || moment.occasion}</span>
                          <span>
                            {String(moment.eventDay).padStart(2, "0")}/
                            {String(moment.eventMonth).padStart(2, "0")} ·{" "}
                            {moment.emailEnabled ? "Memento activ" : "Fără memento"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-slate-400">Niciun moment salvat.</p>
                  )}
                </details>
                <details className="rounded-xl border border-slate-700 p-3">
                  <summary className="cursor-pointer text-sm font-medium">
                    Activitate Magic Stars
                  </summary>
                  {data.activity.length ? (
                    <ul className="mt-2 space-y-2 text-xs text-slate-300">
                      {data.activity.map((entry) => (
                        <li key={entry.id} className="flex flex-wrap justify-between gap-2">
                          <span>
                            {rewardsLabels[entry.reason] ?? entry.reason.replaceAll("_", " ")} ·{" "}
                            {date(entry.createdAt)}
                          </span>
                          <span className="tabular-nums">
                            {entry.delta > 0 ? "+" : ""}
                            {entry.delta}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-slate-400">Încă nu există activitate.</p>
                  )}
                </details>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}

export default function Customers() {
  const load = useServerFn(getAdminCustomers);
  const [scope, setScope] = useState<CustomerScope>("orders");
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const rowFocus = useRef<HTMLButtonElement | null>(null);
  const query = useQuery({
    queryKey: ["admin", "customers", scope, page, search],
    queryFn: () => load({ data: { scope, page, search } }),
    staleTime: 30_000,
  });
  const summary = query.data?.summary;
  const selectedScope = scopes.find((item) => item.id === scope)!;
  function selectScope(next: CustomerScope) {
    if (next === scope) return;
    setScope(next);
    setSearch("");
    setSearchDraft("");
    setPage(0);
    setSelected(null);
  }
  function changePage(next: number) {
    setPage(next);
    setSelected(null);
  }
  function searchDirectory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearch(searchDraft.trim());
    changePage(0);
  }
  const metrics =
    scope === "registered"
      ? [
          ["Conturi înregistrate", summary?.registered],
          ["În ultimele 30 zile", summary?.recent],
          ["Cu comenzi", summary?.registeredWithOrders],
          ["Conturi blocate", summary?.blocked],
        ]
      : [
          ["Clienți cu comenzi", summary?.orderClients],
          ["Conturi cu comenzi", summary?.registeredWithOrders],
        ];
  return (
    <div className="space-y-4 text-slate-200">
      <header className="space-y-4 rounded-2xl border border-white/10 bg-gradient-to-br from-slate-800 to-slate-900 p-4 sm:p-6">
        <h1 className="flex items-center gap-2 text-xl font-semibold text-white sm:text-2xl">
          <Users size={21} className="text-cyan-200" aria-hidden /> Clienți
        </h1>
        <div role="group" aria-label="Tipul clienților" className="grid gap-2 sm:grid-cols-2">
          {scopes.map(({ id, label, note, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => selectScope(id)}
              aria-pressed={scope === id}
              className={`flex min-h-16 items-center gap-3 rounded-xl border px-3 py-2 text-left sm:px-4 ${scope === id ? "border-cyan-300/55 bg-cyan-300/10 text-cyan-100" : "border-slate-700 bg-slate-950/30 text-slate-200 hover:bg-slate-800"}`}
            >
              <Icon size={20} aria-hidden className="shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold sm:text-base">{label}</span>
                <small className="block text-xs text-slate-300">{note}</small>
              </span>
              <strong className="text-base tabular-nums">
                {(id === "registered"
                  ? summary?.registered
                  : summary?.orderClients
                )?.toLocaleString("ro-RO") ?? "—"}
              </strong>
            </button>
          ))}
        </div>
      </header>
      <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {metrics.map(([label, amount]) => (
          <div key={label} className="rounded-xl border border-slate-700 bg-slate-900/50 p-3">
            <dt className="text-xs text-slate-400">{label}</dt>
            <dd className="mt-1 text-lg font-semibold tabular-nums text-white">
              {amount?.toLocaleString("ro-RO") ?? "—"}
            </dd>
          </div>
        ))}
      </dl>
      <section
        aria-label={selectedScope.label}
        className="overflow-hidden rounded-xl border border-slate-700 bg-slate-900/70"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 p-3 sm:p-4">
          <h2 className="text-base font-semibold text-white">{selectedScope.label}</h2>
          <form
            onSubmit={searchDirectory}
            role="search"
            className="flex w-full min-w-0 gap-2 sm:max-w-sm"
          >
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Caută după nume, e-mail sau telefon</span>
              <Search size={16} className="absolute left-3 top-3 text-slate-500" />
              <input
                type="search"
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
                maxLength={80}
                placeholder="Nume, e-mail sau telefon"
                className="min-h-10 w-full rounded-lg border border-slate-600 bg-slate-950/50 pl-9 pr-2 text-sm text-white"
              />
            </label>
            <button
              type="submit"
              className="rounded-lg border border-slate-600 px-3 text-sm text-slate-200"
            >
              Caută
            </button>
          </form>
        </div>
        {query.isError && (
          <p role="alert" className="p-4 text-sm text-rose-200">
            Lista nu poate fi încărcată.{" "}
            <button onClick={() => void query.refetch()} className="underline">
              Reîncearcă
            </button>
          </p>
        )}
        {query.isPending && (
          <p role="status" className="p-4 text-sm text-slate-400">
            Se încarcă lista…
          </p>
        )}
        {query.data?.customers.length === 0 && (
          <p className="p-4 text-sm text-slate-400">Nu există rezultate pentru această selecție.</p>
        )}
        <div className="divide-y divide-slate-700">
          {query.data?.customers.map((entry) => {
            const open = selected === entry.id;
            return (
              <article key={entry.id}>
                <h3>
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={open ? `client-detail-${entry.id}` : undefined}
                    onClick={(event) => {
                      rowFocus.current = event.currentTarget;
                      setSelected(open ? null : entry.id);
                    }}
                    className="flex min-h-16 w-full items-center gap-2 p-3 text-left hover:bg-white/5 sm:px-4"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-white">
                        {entry.name || "Client"}
                      </span>
                      <span className="block truncate text-xs text-slate-400">
                        {entry.email || entry.phone || "Fără date de contact"}
                      </span>
                    </span>
                    <span className="text-right text-xs text-slate-300">
                      <span className="block tabular-nums">{entry.orders} comenzi</span>
                      <span className="block text-slate-400">
                        {scope === "registered"
                          ? entry.accountStatus === "blocked"
                            ? "Blocat"
                            : `Din ${date(entry.accountCreatedAt)}`
                          : entry.accountId
                            ? "Cu cont"
                            : "Fără cont"}
                      </span>
                    </span>
                    <ChevronDown
                      size={16}
                      aria-hidden
                      className={`shrink-0 text-cyan-200 transition-transform ${open ? "rotate-180" : ""}`}
                    />
                  </button>
                </h3>
                {open && (
                  <CustomerDetail
                    scope={scope}
                    id={entry.id}
                    close={() => {
                      setSelected(null);
                      rowFocus.current?.focus();
                    }}
                  />
                )}
              </article>
            );
          })}
        </div>
        {(page > 0 || query.data?.hasMore) && (
          <div className="flex justify-between gap-3 border-t border-slate-700 p-3 text-xs text-slate-300">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => changePage(page - 1)}
              className="inline-flex min-h-9 items-center gap-1 disabled:opacity-40"
            >
              <ChevronLeft size={15} /> Înapoi
            </button>
            <span className="self-center">Pagina {page + 1}</span>
            <button
              type="button"
              disabled={!query.data?.hasMore}
              onClick={() => changePage(page + 1)}
              className="inline-flex min-h-9 items-center gap-1 disabled:opacity-40"
            >
              Înainte <ChevronRight size={15} />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
