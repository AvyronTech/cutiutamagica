import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { MailCheck, Clock3, MailMinus, ShieldAlert, RefreshCw, Search, Mail } from "lucide-react";
import { getNewsletterSubscribers } from "@/lib/newsletter.functions";
import { pageSize, type NewsletterSearch, type SubscriberState } from "@/lib/newsletter";

const categories = [
  ["active", "Abonați activi", MailCheck, "text-emerald-200"],
  ["pending", "În așteptare", Clock3, "text-amber-200"],
  ["unsubscribed", "Dezabonați", MailMinus, "text-slate-300"],
  ["blocked", "Adrese blocate", ShieldAlert, "text-rose-200"],
] as const;
const states: Record<SubscriberState, string> = {
  active: "Activ",
  pending: "Neconfirmat",
  unsubscribed: "Dezabonat",
  bounced: "Livrare respinsă",
  complained: "Reclamație",
};
const date = new Intl.DateTimeFormat("ro-RO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Bucharest",
});
const format = (v: string) =>
  Number.isFinite(Date.parse(v)) ? date.format(new Date(v)) : "Dată indisponibilă";
const btn =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-600 px-3 text-sm text-slate-100 hover:bg-white/10 disabled:opacity-40";

export default function Newsletter() {
  const load = useServerFn(getNewsletterSubscribers);
  return <NewsletterList load={(data) => load({ data })} />;
}

function NewsletterList({
  load,
}: {
  load: (input: NewsletterSearch) => Promise<Awaited<ReturnType<typeof getNewsletterSubscribers>>>;
}) {
  const [q, setQ] = useState<NewsletterSearch>({ filter: "active", search: "", page: 1 });
  const [term, setTerm] = useState("");
  useEffect(() => {
    const t = setTimeout(
      () =>
        setQ((old) =>
          old.search === term.trim() ? old : { ...old, search: term.trim(), page: 1 },
        ),
      300,
    );
    return () => clearTimeout(t);
  }, [term]);
  const query = useQuery({
    queryKey: ["admin", "newsletter", q],
    queryFn: () => load(q),
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: "always",
  });
  const info = query.data;
  const pages = Math.max(1, Math.ceil((info?.count ?? 0) / pageSize));
  const filter = (filter: NewsletterSearch["filter"]) => setQ({ ...q, filter, page: 1 });
  return (
    <div className="min-w-0 space-y-5 text-slate-200">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-gradient-to-br from-slate-800 to-slate-900 p-4 sm:p-6">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold text-white sm:text-2xl">
            <Mail size={21} className="text-cyan-200" />
            Newsletter
          </h1>
          <p className="mt-1 max-w-xl text-sm leading-6 text-slate-300">
            Acorduri pentru oferte și noutăți prin e-mail. Mesajele despre comenzi și facturi se
            gestionează separat.
          </p>
        </div>
        <button className={btn} disabled={query.isFetching} onClick={() => void query.refetch()}>
          <RefreshCw size={15} />
          Actualizează
        </button>
      </header>
      <div
        role="group"
        aria-label="Filtre după starea abonării"
        className="grid grid-cols-2 gap-3 xl:grid-cols-4"
      >
        {categories.map(([id, label, Icon, tone]) => (
          <button
            key={id}
            onClick={() => filter(id)}
            aria-pressed={q.filter === id}
            className={
              "rounded-2xl border p-3 text-left transition-colors sm:p-4 " +
              (q.filter === id
                ? "border-cyan-300/60 bg-cyan-300/10"
                : "border-slate-700 bg-slate-900/60 hover:border-slate-500")
            }
          >
            <span className="flex items-center justify-between gap-1">
              <strong className="text-2xl font-semibold tabular-nums text-white">
                {info?.totals[id] ?? "—"}
              </strong>
              <Icon size={18} className={tone} />
            </span>
            <span className="mt-2 block text-sm">{label}</span>
          </button>
        ))}
      </div>
      <section className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-900/60">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <h2 className="text-base font-semibold text-white">
            {categories.find(([id]) => id === q.filter)?.[1] ?? "Toate adresele"}{" "}
            <span className="text-xs font-normal text-slate-400" aria-live="polite">
              {info && " · " + info.count + (info.count === 1 ? " rezultat" : " rezultate")}
            </span>
          </h2>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <label className="relative min-w-0 grow">
              <Search className="absolute left-3 top-3.5 text-slate-400" size={15} />
              <input
                type="search"
                autoComplete="off"
                maxLength={120}
                className="h-11 w-full rounded-lg border border-slate-600 bg-slate-950 pl-9 pr-2 text-sm text-white"
                placeholder="Caută nume sau e-mail"
                aria-label="Caută nume sau e-mail"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
              />
            </label>
            <button className={btn} aria-pressed={q.filter === "all"} onClick={() => filter("all")}>
              Toate ({info?.totals.total ?? "—"})
            </button>
          </div>
        </div>
        <p className="px-4 pb-4 text-sm text-slate-300">
          {q.filter === "active"
            ? "Verifică sursa și dovada acordului înaintea oricărei campanii."
            : q.filter === "pending"
              ? "Solicitările neconfirmate nu primesc oferte."
              : q.filter === "unsubscribed"
                ? "Adresele retrase sunt excluse din campanii."
                : q.filter === "blocked"
                  ? "Livrările respinse și reclamațiile blochează reabonarea din cont."
                  : "Istoricul include și adrese care nu pot primi campanii."}
        </p>
        {query.isError ? (
          <p role="alert" className="p-4 text-rose-200">
            Lista nu a putut fi încărcată. Folosește „Actualizează” pentru a reîncerca.
          </p>
        ) : query.isPending ? (
          <p className="p-4" role="status">
            Se verifică abonările…
          </p>
        ) : (
          info && (
            <>
              {info.rows.length === 0 ? (
                <div className="border-t border-slate-700 px-5 py-9 text-center text-sm text-slate-300">
                  {q.search
                    ? "Nu am găsit potriviri în filtrul ales."
                    : q.filter === "active"
                      ? "Încă nu există abonări active. Acordurile din cont vor apărea aici."
                      : "Nu există adrese în această selecție."}
                </div>
              ) : (
                <ul
                  aria-label="Adrese newsletter"
                  className="divide-y divide-slate-700 border-t border-slate-700"
                >
                  {info.rows.map((row) => {
                    const positive = row.status === "active";
                    const detail =
                      positive && row.confirmed
                        ? ["Confirmat", row.confirmed]
                        : row.status === "unsubscribed" && row.withdrawn
                          ? ["Retras", row.withdrawn]
                          : row.status === "pending"
                            ? ["Solicitat", row.created]
                            : ["Actualizat", row.updated];
                    return (
                      <li
                        key={row.id}
                        className="grid items-center gap-3 p-4 text-sm md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]"
                      >
                        <div className="min-w-0 [overflow-wrap:anywhere]">
                          <strong className="block font-medium text-white">{row.email}</strong>
                          {row.name && <span className="text-xs text-slate-400">{row.name}</span>}
                        </div>
                        <div className="min-w-0 [overflow-wrap:anywhere]">
                          <span
                            className={
                              positive
                                ? "text-emerald-200"
                                : row.status === "pending"
                                  ? "text-amber-200"
                                  : "text-slate-300"
                            }
                          >
                            {states[row.status]}
                          </span>
                          <p className="text-xs text-slate-400">
                            {row.source === "customer_account" ? "Cont client" : row.source}
                            {positive &&
                              (row.policy ? " · Acord înregistrat" : " · Verifică dovada")}
                          </p>
                        </div>
                        <div className="text-sm text-slate-200">
                          <span className="block text-xs text-slate-400">{detail[0]}</span>
                          {format(detail[1])}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              {(pages > 1 || q.page > 1) && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-700 p-3 text-sm">
                  <button
                    className={btn}
                    disabled={q.page === 1}
                    onClick={() => setQ({ ...q, page: q.page - 1 })}
                  >
                    Înapoi
                  </button>
                  {q.page} / {pages}
                  <button
                    className={btn}
                    disabled={q.page >= pages}
                    onClick={() => setQ({ ...q, page: q.page + 1 })}
                  >
                    Înainte
                  </button>
                </div>
              )}
            </>
          )
        )}
      </section>
      <footer className="text-xs leading-5 text-slate-400">
        {info && "Campanii aprobate, programate sau în curs · " + info.totals.campaigns + " · "}Ora
        Bucureștiului. Consultarea listei nu trimite e-mailuri.
      </footer>
    </div>
  );
}
