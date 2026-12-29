import { useContext, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronDown,
  Clock3,
  Eye,
  LockKeyhole,
  Mail,
  ShoppingBag,
  MousePointerClick,
  Package,
  ShieldCheck,
} from "lucide-react";
import { AdminAccessContext } from "@/admin/access-context";
import type {
  cartDetails,
  listCarts,
  inspectContact,
  recoveryConfiguration,
} from "@/server/services/cart-insights";
import {
  RECOVERY_CONSENT_TEXT,
  RECOVERY_CONSENT_VERSION,
  type RecoverySettings,
} from "@/lib/cart-recovery-contracts";
import {
  STORY_RECOVERY_AFTER_MS,
  GIFT_RECOVERY_AFTER_MS,
  STORY_DISMISS_FOR_MS,
  GIFT_DISMISS_FOR_MS,
} from "@/lib/cart-recovery";

type Page = Awaited<ReturnType<typeof listCarts>>;
type Row = Page["rows"][number];
type Detail = Awaited<ReturnType<typeof cartDetails>>;
type Contact = Awaited<ReturnType<typeof inspectContact>>;
export type RecoveryConfig = Awaited<ReturnType<typeof recoveryConfiguration>>;
const url = "/api/v1/admin/cart-recovery";
const filters = {
  all: "Toate",
  open: "În coș",
  checkout: "În finalizare",
  abandoned: "Abandonate",
  converted: "Cu comandă",
  archive: "Arhivate",
  consent: "Cu acord",
  attention: "Necesită atenție",
};
const states: Record<string, string> = {
  open: "În coș",
  checkout: "În finalizare",
  abandoned: "Abandon observat",
  converted: "Comandă plasată",
  archive: "Arhivă anonimă",
};
const stages: Record<string, string> = {
  cart: "Coș",
  contact: "Contact",
  delivery: "Livrare",
  payment: "Plată",
};
const statuses: Record<string, string> = {
  pending: "În așteptare",
  processing: "În procesare",
  sent: "Trimis",
  failed: "Eșuat",
  uncertain: "De verificat",
  skipped: "Omis",
  cancelled: "Oprit",
  bounced: "Respins",
  complained: "Reclamație",
};
const fmt = new Intl.DateTimeFormat("ro-RO", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Bucharest",
});
const date = (v: string | null) => (v ? fmt.format(new Date(v)) : "—");
const currency = new Intl.NumberFormat("ro-RO", { style: "currency", currency: "RON" });
const money = (b: number | null) => (b == null ? "Indisponibil" : currency.format(b / 100));
function duration(seconds: number) {
  if (seconds < 60) return seconds + " s";
  if (seconds < 3600) return Math.floor(seconds / 60) + " min " + (seconds % 60) + " s";
  if (seconds < 86400)
    return Math.floor(seconds / 3600) + " h " + Math.floor((seconds % 3600) / 60) + " min";
  return Math.floor(seconds / 86400) + " z " + Math.floor((seconds % 86400) / 3600) + " h";
}
const since = (time: string) =>
  duration(Math.max(0, Math.floor((Date.now() - Date.parse(time)) / 1000)));
const btn =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-600 px-3 text-sm text-cyan-100 hover:bg-cyan-200/10 disabled:opacity-40";
const panel = "min-w-0 space-y-3 rounded-xl border border-slate-700/80 bg-slate-950/40 p-3 sm:p-4";
function Facts({ entries }: { entries: [string, React.ReactNode][] }) {
  return (
    <dl className="divide-y divide-white/5">
      {entries.map(([title, value]) => (
        <div key={title} className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-2 text-sm">
          <dt className="text-slate-400">{title}</dt>
          <dd className="min-w-0 font-medium text-slate-100 [overflow-wrap:anywhere]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
async function load<T>(path: string, init?: RequestInit) {
  const response = await fetch(url + path, { cache: "no-store", ...init });
  if (!response.ok) throw Error("Datele nu pot fi citite.");
  return ((await response.json()) as { data: T }).data;
}
function ContactPanel({ row, revision }: { row: Row; revision: number }) {
  const canRead = useContext(AdminAccessContext).includes("customers.read");
  const [contact, setContact] = useState<Contact>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!contact) return;
    const hide = () => setContact(null);
    const timer = setTimeout(
      hide,
      Math.max(0, Math.min(60000, Date.parse(row.expires!) - Date.now())),
    );
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [contact, row.expires]);
  if (!canRead)
    return (
      <p className="text-xs text-slate-400">
        Accesul necesită permisiunea de consultare a clienților.
      </p>
    );
  return (
    <div className="space-y-2">
      {contact && (
        <Facts
          entries={[
            ["Nume", contact.name ?? "Necompletat"],
            ["E-mail", contact.email ?? "Necompletat"],
            ["Telefon", contact.phone ?? "Necompletat"],
          ]}
        />
      )}
      <button
        type="button"
        className={btn}
        disabled={pending}
        onClick={async () => {
          if (contact) {
            setContact(null);
            return;
          }
          setError("");
          setPending(true);
          try {
            const result = await load<Contact>("?view=contact", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ id: row.id, revision }),
            });
            if (!result || document.hidden || Date.parse(row.expires!) <= Date.now())
              setError("Date indisponibile sau coș modificat. Actualizează lista.");
            else setContact(result);
          } catch {
            setError("Datele nu sunt accesibile acum.");
          } finally {
            setPending(false);
          }
        }}
      >
        <LockKeyhole size={15} />
        {pending ? "Se verifică…" : contact ? "Ascunde datele" : "Arată datele de contact"}
      </button>
      {error && (
        <p role="alert" className="text-sm text-amber-200">
          {error}
        </p>
      )}
      <p className="text-xs leading-relaxed text-slate-400">
        Accesul se înregistrează. Datele se ascund după un minut sau la schimbarea filei. Contactul
        completat nu constituie acord pentru marketing.
      </p>
    </div>
  );
}
function Details({ row, enabled }: { row: Row; enabled: boolean }) {
  const q = useQuery({
    queryKey: ["admin", "cart-insights", row.id, row.revision, row.state],
    gcTime: 0,
    retry: false,
    queryFn: ({ signal }) =>
      load<Detail>(
        "?view=detail&id=" +
          encodeURIComponent(row.id) +
          "&archive=" +
          Number(row.state === "archive"),
        { signal },
      ),
  });
  if (q.isPending)
    return (
      <p className="p-4 text-sm" role="status">
        Se verifică selecția…
      </p>
    );
  if (!q.data)
    return (
      <p role="alert" className="p-4 text-sm text-amber-200">
        Coșul nu mai este disponibil. Actualizează lista.
      </p>
    );
  const { progress: p, history, observation } = q.data;
  const v = row.visit;
  const recorded = row.state === "archive";
  const payment = { card: "Card", cash_on_delivery: "Ramburs", bank_transfer: "Transfer bancar" };
  const consent = row.withdrawn
    ? "Retras la " + date(row.withdrawn)
    : row.consent
      ? "Înregistrat la " + date(row.consent)
      : "Fără acord înregistrat";
  const total = row.items.reduce((s, i) => s + i.quantity, 0);
  return (
    <div className="space-y-3 border-t border-slate-700 bg-slate-900/80 p-3 sm:p-4">
      <div className="grid gap-3 md:grid-cols-2">
        <section className={panel}>
          <h3 className="flex items-center gap-2 font-semibold text-white">
            <Package size={17} className="text-amber-200" />
            {recorded ? "Selecția la abandon" : "Produse în coș"} · {total} buc.
          </h3>
          {row.items.map((item, i) => (
            <p key={i} className="text-sm text-slate-200">
              <b className="text-amber-100">{item.quantity} × </b>
              {item.name}
            </p>
          ))}
          {p && (
            <>
              <Facts
                entries={[
                  ["Selecție recalculată", money(p.estimate)],
                  ["Parfumare", p.fragrance + " buc."],
                  ["Opțiuni suplimentare", p.extras],
                  ["Cod introdus", p.code ? "Da" : "Nu"],
                  ["Cadou", p.direct ? "Direct la destinatar" : p.gift ? "Da" : "Nu"],
                ]}
              />
              <p className="text-xs text-slate-400">
                Prețurile de acum includ opțiunile și ofertele pe model. Transportul și codurile se
                verifică la finalizare.
              </p>
            </>
          )}
          {observation && (
            <div className="rounded-lg bg-amber-100/5 p-3 text-sm text-amber-100">
              Abandon la etapa „{stages[observation.stage] ?? "Coș"}” · {money(observation.value)}
              <p className="mt-1 text-xs">{date(observation.at)}</p>
              {!recorded && (
                <p className="mt-2 text-xs text-slate-300">
                  {observation.items.map((i) => i.quantity + " × " + i.name).join(" · ")}
                </p>
              )}
            </div>
          )}
        </section>
        <section className={panel}>
          <h3 className="flex items-center gap-2 font-semibold text-white">
            <Clock3 size={17} className="text-sky-200" />
            Parcurs și durată
          </h3>
          {v ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                {[
                  [duration(v.seconds), "Timp vizibil estimat"],
                  [v.views, "Vizualizări de pagină"],
                  [v.productViews, "Vizualizări de produs"],
                  [v.adds, "Adăugări în coș"],
                  [v.plays, "Porniri audio"],
                ].map(([value, label]) => (
                  <div key={label} className="rounded-lg bg-cyan-300/5 p-2.5">
                    <b className="block text-lg text-cyan-100">{value}</b>
                    <span className="text-xs text-slate-300">{label}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs leading-relaxed text-slate-400">
                Ultima vizită măsurată în filă, până la {date(v.at)}. Include paginile revăzute și
                timpul de citire cu fila vizibilă. Nu dovedește atenția continuă.
              </p>
            </>
          ) : (
            <p className="text-sm text-slate-400">
              {recorded
                ? "Arhiva păstrează doar observația anonimă."
                : "Statisticile de navigare lipsesc pentru această vizită. Durata nu poate fi dedusă din vechimea coșului."}
            </p>
          )}
          {!recorded && (
            <Facts
              entries={[
                ["Coș creat", date(row.created)],
                ["Finalizare începută", date(row.started)],
                ["Ultima salvare", date(row.updated)],
                ["Salvări ale coșului", row.revision],
                ["Expirare", date(row.expires)],
              ]}
            />
          )}
        </section>
        {p && (
          <section className={panel}>
            <h3 className="flex items-center gap-2 font-semibold text-white">
              <ShieldCheck size={17} className="text-emerald-200" />
              Contact și finalizare
            </h3>
            <Facts
              entries={[
                ["Tip vizitator", row.account ? "Autentificat" : "Vizitator"],
                ["Limba formularului", p.language?.toUpperCase() ?? "—"],
                [
                  "Livrare selectată",
                  p.shipping === "easybox"
                    ? p.locker
                      ? "Locker ales"
                      : "Locker"
                    : p.shipping === "home_delivery"
                      ? "La adresă"
                      : "—",
                ],
                ["Metodă de plată", p.payment ? payment[p.payment] : "—"],
                ["Acord pentru coș", consent],
                ["Versiune acord", p.consentVersion ?? "—"],
              ]}
            />
            {p.hasContact ? (
              <ContactPanel row={row} revision={p.revision} />
            ) : (
              <p className="text-sm text-slate-400">
                Nu există date de contact disponibile în formular.
              </p>
            )}
            {p.direct && (
              <p className="text-xs text-slate-400">Datele destinatarului cadoului sunt excluse.</p>
            )}
          </section>
        )}
        <section className={panel}>
          <h3 className="flex items-center gap-2 font-semibold text-white">
            <Mail size={17} className="text-violet-200" />
            Recuperare prin e-mail
          </h3>
          <p className="text-sm leading-6 text-slate-300">
            {recorded
              ? "Sesiunea nu mai este disponibilă."
              : !p
                ? "Coș închis după plasarea comenzii."
                : (p.blocked ??
                  (!enabled
                    ? "Automatizarea este oprită."
                    : p.estimate === null
                      ? "Selecția necesită verificarea stocului sau a prețului."
                      : "Condițiile de trimitere sunt reverificate la fiecare etapă."))}
          </p>
          {history.length === 0 && (
            <p className="text-sm text-slate-400">Nu există etape înregistrate.</p>
          )}
          {history.map((m) => (
            <div key={m.stage} className="rounded-lg border border-white/10 p-3 text-sm">
              <div className="flex flex-wrap justify-between gap-2 font-medium">
                <span>E-mail {m.stage}</span>
                <span className="text-cyan-100">{statuses[m.status] ?? m.status}</span>
              </div>
              <div className="mt-1 space-y-1 text-xs text-slate-300">
                {m.status === "pending" && <p>Termen înregistrat · {date(m.due)}</p>}
                {m.sent && <p>Trimis · {date(m.sent)}</p>}
                {m.delivered && <p>Livrare confirmată · {date(m.delivered)}</p>}
                {m.clicked && <p>Coș reluat · {date(m.clicked)}</p>}
                {!!m.attributed && <p>Comandă asociată reluării</p>}
                {m.incentive > 0 && <p>Beneficiu oferit · {money(m.incentive)}</p>}
                {m.reason && <p className="text-amber-200">{m.reason}</p>}
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
export function RecoveryCarts({ days, enabled }: { days: number; enabled: boolean }) {
  const [filter, setFilter] = useState<keyof typeof filters>("all");
  const [page, setPage] = useState(1);
  const [selected, select] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["admin", "recovery-carts", days, filter, page],
    queryFn: ({ signal }) =>
      load<Page>("?view=carts&days=" + days + "&page=" + page + "&filter=" + filter, { signal }),
    gcTime: 0,
    retry: false,
  });
  const pages = q.data ? Math.ceil(q.data.count / q.data.pageSize) : 0;
  return (
    <section className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-semibold text-white">Coșuri salvate · {q.data?.count ?? "—"}</h3>
          <p className="mt-1 text-xs leading-5 text-slate-400">
            După ultima salvare sau data abandonului. Orele sunt afișate pentru București.
          </p>
        </div>
        <select
          aria-label="Filtrează coșurile"
          className="min-h-11 max-w-full rounded-xl border border-slate-600 bg-slate-950 px-3 text-sm text-white"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value as keyof typeof filters);
            setPage(1);
            select(null);
          }}
        >
          {Object.entries(filters).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {q.isPending ? (
        <p role="status">Se încarcă selecțiile…</p>
      ) : q.isError ? (
        <p role="alert">
          Lista nu poate fi citită.{" "}
          <button className={btn} onClick={() => void q.refetch()}>
            Reîncearcă
          </button>
        </p>
      ) : !q.data.rows.length ? (
        <p className={panel}>Nu există coșuri în această selecție.</p>
      ) : (
        q.data.rows.map((r) => {
          const open = selected === r.id;
          return (
            <article
              key={r.id}
              className="min-w-0 overflow-hidden rounded-xl border border-slate-700 bg-slate-950/40"
            >
              <button
                className="flex w-full min-w-0 items-center gap-3 p-3 text-left hover:bg-white/5 sm:p-4"
                aria-expanded={open}
                onClick={() => select(open ? null : r.id)}
              >
                <ShoppingBag size={20} className="hidden shrink-0 text-amber-200 sm:block" />
                <div className="grid min-w-0 flex-1 items-center gap-3 lg:grid-cols-[1.65fr_1fr_1fr]">
                  <div className="min-w-0">
                    <span className="text-xs font-medium text-slate-400">
                      #{r.id.slice(0, 8).toUpperCase()} · {date(r.updated)}
                    </span>
                    <strong className="mt-1 block text-sm text-white">
                      {r.items[0]?.quantity ?? 0} × {r.items[0]?.name ?? "Selecție modificată"}
                      {r.items.length > 1 && " + " + (r.items.length - 1) + " modele"}
                    </strong>
                    <span className="mt-1 block text-xs text-slate-400">
                      {r.state === "archive"
                        ? "Date anonime"
                        : r.resumed
                          ? "Coș reluat"
                          : r.account
                            ? "Client autentificat"
                            : "Vizitator"}
                      {r.attention === 1 && " · Verifică mesajele"}
                    </span>
                  </div>
                  <div>
                    <span
                      className={
                        "inline-block rounded-full px-2.5 py-1 text-xs font-medium " +
                        (r.state === "converted"
                          ? "bg-emerald-300/10 text-emerald-200"
                          : r.state === "abandoned"
                            ? "bg-amber-300/10 text-amber-100"
                            : "bg-sky-300/10 text-sky-200")
                      }
                    >
                      {states[r.state]}
                    </span>
                    <span className="mt-1.5 block text-xs text-slate-300">
                      {r.state === "archive" || r.state === "converted"
                        ? r.messages === 1
                          ? "1 e-mail trimis"
                          : r.messages + " e-mailuri trimise"
                        : r.withdrawn
                          ? "Acord retras"
                          : r.consent
                            ? "Acord înregistrat"
                            : r.hasEmail
                              ? "E-mail completat · fără acord"
                              : "Fără e-mail valid"}
                    </span>
                  </div>
                  <div className="text-xs text-slate-300">
                    {r.visit ? (
                      <span className="flex flex-wrap items-center gap-2">
                        <Clock3 size={14} />
                        {duration(r.visit.seconds)}
                        <Eye size={14} />
                        {r.visit.views === 1 ? "1 vizualizare" : r.visit.views + " vizualizări"}
                      </span>
                    ) : (
                      <span>Vizită nemăsurată</span>
                    )}
                    <span className="mt-1.5 block">
                      {r.value != null
                        ? "La abandon · " + money(r.value)
                        : r.state === "archive"
                          ? "Valoare indisponibilă"
                          : r.state === "converted"
                            ? "Coș închis"
                            : "Ultima salvare acum " + since(r.updated)}
                    </span>
                  </div>
                </div>
                <ChevronDown size={17} className={"shrink-0 " + (open ? "rotate-180" : "")} />
              </button>
              {open && <Details row={r} enabled={enabled} key={r.id + ":" + r.revision} />}
            </article>
          );
        })
      )}
      {(pages > 1 || page > 1) && (
        <div className="flex items-center justify-between gap-1">
          <button
            className={btn}
            disabled={page <= 1}
            onClick={() => {
              select(null);
              setPage(page - 1);
            }}
          >
            Înapoi
          </button>
          <span className="text-sm">
            {page} / {pages}
          </span>
          <button
            className={btn}
            disabled={page >= pages}
            onClick={() => {
              select(null);
              setPage(page + 1);
            }}
          >
            Înainte
          </button>
        </div>
      )}
    </section>
  );
}
export function RecoveryRules({
  config: c,
  s,
  readiness,
}: {
  config: RecoveryConfig;
  s: RecoverySettings;
  readiness: { resend: boolean; signedWebhook: boolean };
}) {
  const yn = (x: boolean) => (x ? "Da" : "Nu");
  return (
    <section className="space-y-3">
      <div className="grid min-w-0 gap-3 lg:grid-cols-2">
        <section className={panel}>
          <h3 className="flex items-center gap-2 font-medium text-white">
            <Mail size={16} />
            Capacitate și expediere
          </h3>
          <Facts
            entries={[
              ["Cheie Resend configurată", yn(readiness.resend)],
              ["Cheie webhook configurată", yn(readiness.signedWebhook)],
              ["E-mailuri clienți permise", yn(c.customerEmails)],
              ["Criptare configurată", yn(c.encryption)],
              ["Coadă disponibilă", yn(c.queue)],
              ["Expeditor", c.sender],
              ["Răspunsuri", c.replyTo],
              ["Recuperare azi", c.usage.day + " / " + s.dailyLimit],
              ["Recuperare luna aceasta", c.usage.month + " / " + s.monthlyLimit],
              ["Total Resend azi", c.globalUsage.daily + " / " + c.globalLimits.daily],
              ["Total Resend luna aceasta", c.globalUsage.monthly + " / " + c.globalLimits.monthly],
            ]}
          />
          <p className="text-xs leading-5 text-slate-400">
            Cote interne pe zi și lună UTC. Cheile indică doar configurarea. Confirmarea livrării
            apare separat în istoricul fiecărui coș.
          </p>
        </section>
        <section className={panel}>
          <h3 className="flex items-center gap-2 font-medium text-white">
            <Clock3 size={16} />
            Termene și reguli automate
          </h3>
          <Facts
            entries={[
              ["Abandon statistic", "1 h după începerea finalizării și ultima salvare"],
              ["Stare internă pentru coș cu e-mail", c.abandon + " h de inactivitate"],
              ["Păstrare standard", c.retention + " h"],
              ["Păstrare cu acord valid", s.retentionDays + " zile, maximum 30 de la acord"],
              [
                "Etape după ultima salvare",
                c.delays
                  .map((h, i) => h + " h" + (s.stages[i].enabled ? "" : " (oprit)"))
                  .join(" · "),
              ],
              ["Intervale minime între mesaje", "23 h / 48 h"],
              ["Limită pe adresă", "3 mesaje în 7 zile"],
              ["Istoric statistic", "31 de zile"],
              ["Măsurarea vizitei", "Cu acord pentru statistici · pauză de 30 min în fundal"],
              ["Reamintire în site", duration(STORY_RECOVERY_AFTER_MS / 1000)],
              ["Sugestie listă cadouri", duration(GIFT_RECOVERY_AFTER_MS / 1000)],
              [
                "Pauză după închidere",
                duration(STORY_DISMISS_FOR_MS / 1000) +
                  " / " +
                  duration(GIFT_DISMISS_FOR_MS / 1000),
              ],
            ]}
          />
          <p className="text-xs leading-5 text-slate-400">
            Păstrarea standard și starea internă se modifică în configurarea Checkout. Vizitele
            măsurate nu prelungesc coșul.
          </p>
        </section>
      </div>
      <div className={panel}>
        <h3 className="flex items-center gap-2 font-medium text-white">
          <MousePointerClick size={16} />
          Acord separat · {RECOVERY_CONSENT_VERSION}
        </h3>
        <p className="text-sm leading-6 text-slate-300">{RECOVERY_CONSENT_TEXT}</p>
        <p className="text-xs leading-5 text-slate-400">
          Comanda, refuzul, reclamațiile, adresele excluse și un coș mai recent pot opri secvența.
          Beneficiul din etapa a treia necesită costuri verificate și ambele praguri de marjă.
        </p>
      </div>
    </section>
  );
}
