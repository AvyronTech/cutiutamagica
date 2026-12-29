import { RecoveryCarts, RecoveryRules, type RecoveryConfig } from "./RecoveryCarts";
import { useQuery } from "@tanstack/react-query";
import { useContext, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AdminAccessContext } from "@/admin/access-context";
import { recoverySettingsSchema, type RecoverySettings } from "@/lib/cart-recovery-contracts";
import { toast } from "sonner";
import { Mail, RefreshCw, Save } from "lucide-react";
type Stats = {
  configuration: RecoveryConfig;
  readiness: { resend: boolean; signedWebhook: boolean };
  settings: RecoverySettings;
  version: number;
  days: number;
  totals: { carts: number; abandonedValue: number; unvalued: number };
  mail: {
    sent: number;
    clicked: number;
    recoveredCarts: number;
    recovered: number;
    recoveredValue: number;
    incentiveCost: number;
  };
  products: { name: string; slug: string; quantity: number; carts: number }[];
  stages: { stage: string; carts: number; value: number }[];
  daily: { day: string; carts: number; value: number }[];
  recent: {
    id: string;
    stage: number;
    status: string;
    cart_value_bani: number;
    incentive_bani: number;
    sent_at: string | null;
    delivered_at: string | null;
    due_at: string;
    clicked_at: string | null;
    reason: string | null;
  }[];
};
const when = (time: string | null) =>
  time
    ? new Date(time).toLocaleString("ro-RO", {
        timeZone: "Europe/Bucharest",
        dateStyle: "short",
        timeStyle: "short",
      })
    : "—";
const api = "/api/v1/admin/cart-recovery";
const money = (b: number) =>
  new Intl.NumberFormat("ro-RO", { style: "currency", currency: "RON" }).format((b || 0) / 100);
const cartCount = (n: number) => (n === 1 ? "1 coș" : n + " coșuri");
const tabs = {
  overview: "Raport",
  carts: "Coșuri și vizite",
  configuration: "Toate configurările",
  history: "Istoric",
} as const;
const field = "w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-white";
export default function CartRecoveryCenter() {
  const canEdit = useContext(AdminAccessContext).includes("integrations.write");
  const [tab, setTab] = useState<keyof typeof tabs>("overview");
  const [editVersion, setEditVersion] = useState<number | null>(null);
  const [days, setDays] = useState(30),
    [draft, setDraft] = useState<RecoverySettings | null>(null),
    [busy, setBusy] = useState(false),
    [preview, setPreview] = useState("");
  const query = useQuery({
    queryKey: ["admin", "cart-recovery", days],
    queryFn: async () => {
      const r = await fetch(api + "?days=" + days);
      if (!r.ok) throw Error("Raportul nu este disponibil.");
      return ((await r.json()) as { data: Stats }).data;
    },
    staleTime: 30_000,
  });
  const data = query.data,
    settings = draft ?? data?.settings;
  const update = (patch: Partial<RecoverySettings>) => {
    if (settings) {
      if (!draft) setEditVersion(data?.version ?? 0);
      setDraft({ ...settings, ...patch });
    }
  };
  async function save() {
    if (!data || !settings) return;
    setBusy(true);
    try {
      const valid = recoverySettingsSchema.parse(settings),
        r = await fetch(api, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ settings: valid, expectedVersion: editVersion ?? data.version }),
        }),
        p = (await r.json()) as { error?: { message: string } };
      if (!r.ok) throw Error(p.error?.message ?? "Salvarea nu a reușit.");
      setDraft(null);
      setEditVersion(null);
      await query.refetch();
      toast.success("Setările de recuperare au fost salvate.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function showPreview(stage: number, english = false) {
    if (!settings) return;
    try {
      const r = await fetch(api, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ stage, english, settings: { ...settings, enabled: false } }),
        }),
        p = (await r.json()) as { data?: { html: string }; error?: { message: string } };
      if (!r.ok || !p.data) throw Error(p.error?.message ?? "Previzualizare indisponibilă.");
      setPreview(p.data.html);
      requestAnimationFrame(() =>
        document.getElementById("recovery-preview")?.scrollIntoView({ block: "start" }),
      );
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  const carts = data?.totals.carts ?? 0,
    recovered = data?.mail.recovered ?? 0,
    rate = carts
      ? new Intl.NumberFormat("ro-RO", { style: "percent", maximumFractionDigits: 1 }).format(
          (data?.mail.recoveredCarts ?? 0) / carts,
        )
      : "—",
    max = Math.max(1, ...(data?.daily.map((d) => d.carts) ?? []));
  return (
    <section
      id="magic-cart-intelligence"
      className="space-y-5 rounded-2xl border border-white/10 bg-slate-900/70 p-4 text-slate-200 sm:p-6"
    >
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-white sm:text-2xl">Magic Recovery Cart</h1>
          <p className="mt-1 text-sm text-slate-400">
            Parcursul clienților, acorduri, mesaje și comenzi recuperate.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data && (
            <span
              className={`rounded-full border px-3 py-1 text-xs ${data.settings.enabled ? "border-emerald-500/30 text-emerald-200" : "border-slate-600 text-slate-300"}`}
            >
              Automatizare {data.settings.enabled ? "activă" : "oprită"}
            </span>
          )}
          <Link
            to="/admin/email"
            className="inline-flex min-h-9 items-center text-xs text-cyan-200 underline"
          >
            E-mail și rapoarte
          </Link>
        </div>
      </header>
      <nav className="flex flex-wrap gap-2" aria-label="Secțiuni Magic Recovery Cart">
        {(Object.keys(tabs) as Array<keyof typeof tabs>).map((key) => (
          <button
            type="button"
            key={key}
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
            className={`min-h-10 rounded-lg border px-3 text-sm font-medium ${tab === key ? "border-amber-200/50 bg-amber-100/10 text-amber-100" : "border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"}`}
          >
            {tabs[key]}
          </button>
        ))}
        {draft && (
          <span role="status" className="self-center text-xs text-amber-200">
            Modificări nesalvate
          </span>
        )}
      </nav>
      {tab !== "configuration" && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-base font-semibold text-white">
            {tab === "overview"
              ? "Rezultatele recuperării"
              : tab === "carts"
                ? "Detalii pe coș"
                : "Istoricul secvențelor"}
          </h2>
          <div className="flex items-end gap-2">
            <label className="text-xs">
              Interval
              <select
                className={`${field} mt-1 min-h-10`}
                aria-label="Interval"
                value={days}
                onChange={(event) => setDays(Number(event.target.value))}
              >
                <option value={7}>Ultimele 7 zile</option>
                <option value={14}>Ultimele 14 zile</option>
                <option value={30}>Ultimele 30 de zile</option>
              </select>
            </label>
            <button
              type="button"
              aria-label="Actualizează raportul"
              title="Actualizează datele"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
              className="rounded-lg border border-slate-600 p-3 disabled:opacity-50"
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>
      )}
      {query.isPending ? (
        <p role="status">Se încarcă raportul…</p>
      ) : query.isError ? (
        <p role="alert" className="text-rose-200">
          Datele nu pot fi încărcate.{" "}
          <button onClick={() => void query.refetch()} className="underline">
            Reîncearcă
          </button>
        </p>
      ) : (
        tab === "overview" && (
          <>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
              {[
                ["Coșuri abandonate", carts],
                ["Valoare abandonată", money(data?.totals.abandonedValue ?? 0)],
                ["Comenzi recuperate", recovered],
                ["Valoare recuperată", money(data?.mail.recoveredValue ?? 0)],
                ["Rată de recuperare", rate],
              ].map(([label, value]) => (
                <article
                  key={label}
                  className="rounded-xl border border-white/10 bg-white/[.03] p-4"
                >
                  <p className="text-xs text-slate-400">{label}</p>
                  <strong className="mt-2 block text-base text-amber-100 sm:text-xl [overflow-wrap:anywhere]">
                    {value}
                  </strong>
                </article>
              ))}
            </div>
            {!!data?.totals.unvalued && (
              <p className="text-xs text-amber-200">
                Coșuri cu preț neverificabil · {data.totals.unvalued}. Sunt numărate, dar valoarea
                lor nu intră în total.
              </p>
            )}
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-white/10 p-4">
                <h3 className="font-medium">Coșuri abandonate în timp</h3>
                {data?.daily.length ? (
                  <div
                    className="mt-4 flex h-28 items-end gap-1"
                    role="img"
                    aria-label={data.daily.map((d) => d.day + ": " + cartCount(d.carts)).join("; ")}
                  >
                    {data.daily.map((d) => (
                      <div
                        key={d.day}
                        title={`${d.day}: ${cartCount(d.carts)} · ${money(d.value)}`}
                        className="min-w-1 flex-1 rounded-t bg-gradient-to-t from-amber-700 to-amber-200 motion-safe:transition-[height] motion-safe:duration-500"
                        style={{ height: Math.max(3, (d.carts / max) * 100) + "%" }}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-slate-400">
                    Nu există încă observații în acest interval.
                  </p>
                )}
              </div>
              <div className="rounded-xl border border-white/10 p-4">
                <h3 className="font-medium">Activitatea recuperării</h3>
                <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
                  {[
                    ["E-mailuri trimise", data?.mail.sent ?? 0],
                    ["Mesaje cu clic de reluare", data?.mail.clicked ?? 0],
                    ["Cost stimulente folosite", money(data?.mail.incentiveCost ?? 0)],
                  ].map(([l, v]) => (
                    <div key={l}>
                      <dt className="text-xs text-slate-400">{l}</dt>
                      <dd className="mt-2 font-semibold">{v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-4 text-xs leading-relaxed text-slate-400">
                  Rata reprezintă coșurile recuperate dintre abandonurile din interval. Atribuirea
                  cere o reluare confirmată. Plățile online neconfirmate și comenzile anulate sunt
                  excluse. Costul include doar beneficiile folosite.
                </p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <h3 className="mb-2 font-medium">Produse abandonate frecvent</h3>
                {data?.products.length ? (
                  data.products.map((p) => (
                    <p
                      key={p.slug}
                      className="flex justify-between gap-3 border-b border-white/5 py-2 text-sm"
                    >
                      <span>{p.name}</span>
                      <span>
                        {cartCount(p.carts)} · {p.quantity} buc.
                      </span>
                    </p>
                  ))
                ) : (
                  <p className="text-sm text-slate-400">Nu există date suficiente.</p>
                )}
              </div>
              <div>
                <h3 className="mb-2 font-medium">Etapa de abandon</h3>
                {data?.stages.map((s) => (
                  <p
                    key={s.stage}
                    className="flex justify-between border-b border-white/5 py-2 text-sm"
                  >
                    <span>
                      {{ cart: "Coș", contact: "Contact", delivery: "Livrare", payment: "Plată" }[
                        s.stage
                      ] ?? s.stage}
                    </span>
                    <span>
                      {s.carts} · {money(s.value)}
                    </span>
                  </p>
                ))}
              </div>
            </div>
          </>
        )
      )}
      {tab === "carts" && data && (
        <RecoveryCarts
          key={days + ":" + query.dataUpdatedAt}
          days={days}
          enabled={
            data.settings.enabled &&
            data.settings.legalAcknowledged &&
            data.configuration.customerEmails
          }
        />
      )}
      {tab === "configuration" && settings && data && (
        <>
          <RecoveryRules config={data.configuration} s={settings} readiness={data.readiness} />
          <fieldset
            disabled={!canEdit || busy}
            className="min-w-0 space-y-4 border-t border-slate-700 pt-4"
          >
            <h3 className="text-lg font-medium">Automatizare și protecții</h3>
            <p className="text-sm text-slate-300">
              Configurare salvată · versiunea {data.version}
              {draft ? " · modificări în lucru" : ""}
            </p>
            <label className="flex gap-3 text-sm">
              <input
                type="checkbox"
                checked={settings.enabled}
                onChange={(e) => update({ enabled: e.target.checked })}
              />
              Activează secvența pentru acordurile noi și valide
            </label>
            <label className="flex gap-3 text-sm">
              <input
                type="checkbox"
                checked={settings.legalAcknowledged}
                onChange={(e) => update({ legalAcknowledged: e.target.checked })}
              />
              Am validat textele de consimțământ și confidențialitate pentru publicare
            </label>
            <p className="text-xs leading-relaxed text-slate-400">
              Mesajele se trimit doar cu acord separat, prin Resend. Dezabonarea sau plasarea
              comenzii oprește secvența. Trimiterile incerte apar în Istoric pentru verificare.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {(
                [
                  ["retentionDays", "Retenție recuperare (zile)", 4, 30],
                  ["dailyLimit", "Maximum mesaje / zi", 1, 50],
                  ["monthlyLimit", "Maximum mesaje / lună", 1, 500],
                  ["incentiveBani", "Reducere în lei (0 = oprit)", 0, 10000],
                  ["minimumMarginBani", "Marjă minimă rămasă (lei)", 0, 100000],
                  ["minimumMarginPercent", "Marjă minimă (%)", 0, 100],
                  ["costReserveBani", "Rezervă livrare, taxe și operare (lei)", 0, 100000],
                ] as const
              ).map(([key, label, min, max]) => (
                <label key={key} className="text-sm">
                  <span>{label}</span>
                  <input
                    type="number"
                    className={field + " mt-1"}
                    min={min}
                    max={key.endsWith("Bani") ? max / 100 : max}
                    step={key.endsWith("Bani") || key === "minimumMarginPercent" ? 0.01 : 1}
                    value={key.endsWith("Bani") ? settings[key] / 100 : settings[key]}
                    onChange={(e) =>
                      update({
                        [key]: key.endsWith("Bani")
                          ? Math.round(Number(e.target.value) * 100)
                          : Number(e.target.value),
                      })
                    }
                  />
                </label>
              ))}
            </div>
            <label className="flex gap-3 text-sm">
              <input
                type="checkbox"
                checked={settings.incentiveCostsVerified}
                onChange={(e) => update({ incentiveCostsVerified: e.target.checked })}
              />
              Am verificat costurile produselor și rezerva operațională pentru stimulente.
            </label>
            <p className="text-xs text-amber-200">
              Reducerea individuală se emite doar dacă prețurile de cost sunt complete și marja
              configurată este acoperită.
            </p>
            {settings.stages.map((s, i) => (
              <section key={i} className="space-y-3 rounded-xl border border-white/10 p-3 sm:p-4">
                <h4 className="text-base font-semibold text-white">
                  E-mail {i + 1} · {i === 0 ? "după o oră" : `după ${[1, 24, 72][i]} ore`}{" "}
                  <span className="font-normal text-slate-400">
                    · {s.enabled ? "Activ" : "Oprit"}
                  </span>
                </h4>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={s.enabled}
                    onChange={(e) =>
                      update({
                        stages: settings.stages.map((v, n) =>
                          n === i ? { ...v, enabled: e.target.checked } : v,
                        ),
                      })
                    }
                  />
                  Etapă activă
                </label>
                <label className="block text-sm">
                  Subiect
                  <input
                    className={field + " mt-1"}
                    value={s.subject}
                    onChange={(e) =>
                      update({
                        stages: settings.stages.map((v, n) =>
                          n === i ? { ...v, subject: e.target.value } : v,
                        ),
                      })
                    }
                  />
                </label>
                <label className="block text-sm">
                  Mesaj
                  <textarea
                    className={field + " mt-1 min-h-40"}
                    value={s.body}
                    onChange={(e) =>
                      update({
                        stages: settings.stages.map((v, n) =>
                          n === i ? { ...v, body: e.target.value } : v,
                        ),
                      })
                    }
                  />
                </label>
                <div className="space-y-3">
                  <h5 className="text-sm text-slate-300">Varianta în engleză (opțional)</h5>
                  <label className="block text-sm">
                    Subiect EN
                    <input
                      className={field}
                      value={s.subjectEn ?? ""}
                      placeholder="Se folosește mesajul EN implicit dacă lași necompletat"
                      onChange={(e) =>
                        update({
                          stages: settings.stages.map((v, n) =>
                            n === i ? { ...v, subjectEn: e.target.value || undefined } : v,
                          ),
                        })
                      }
                    />
                  </label>
                  <label className="block text-sm">
                    Mesaj EN
                    <textarea
                      className={field + " min-h-32"}
                      value={s.bodyEn ?? ""}
                      onChange={(e) =>
                        update({
                          stages: settings.stages.map((v, n) =>
                            n === i ? { ...v, bodyEn: e.target.value || undefined } : v,
                          ),
                        })
                      }
                    />
                  </label>
                </div>
                <button
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-600 px-3 text-sm"
                  onClick={() => void showPreview(i + 1)}
                >
                  <Mail size={15} />
                  Previzualizare RO
                </button>{" "}
                <button
                  type="button"
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-600 px-3 text-sm"
                  onClick={() => void showPreview(i + 1, true)}
                >
                  <Mail size={15} />
                  Previzualizare EN
                </button>
                <p className="text-xs text-slate-400">
                  Previzualizarea folosește un exemplu și nu trimite e-mailuri.
                </p>
              </section>
            ))}
            <p className="text-xs text-slate-400">
              Variabile: {"{{first_name}} · {{product_names}} · {{selection_total}} · {{benefit}}"}.
              Intervalele sunt raportate la ultima activitate; nu recuperăm mai multe e-mailuri
              restante deodată. Retenția coșurilor fără acord se configurează în Checkout, maximum 7
              zile.
            </p>
            <button
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-amber-200 px-4 font-medium text-slate-950 disabled:opacity-50"
              onClick={() => void save()}
              disabled={busy || !draft}
            >
              <Save size={17} />
              {busy ? "Se salvează…" : "Salvează configurarea"}
            </button>
            {draft && (
              <button
                type="button"
                className="ml-3 min-h-10 text-sm text-slate-300 underline"
                onClick={() => {
                  setDraft(null);
                  setEditVersion(null);
                  setPreview("");
                }}
              >
                Renunță la modificări
              </button>
            )}
          </fieldset>
        </>
      )}
      {tab === "configuration" && preview && (
        <section className="space-y-3">
          <div className="flex justify-between">
            <h3>Previzualizare · selecție demonstrativă, nu statistică</h3>
            <button onClick={() => setPreview("")} className="underline">
              Închide
            </button>
          </div>
          <iframe
            id="recovery-preview"
            title="Previzualizare e-mail de recuperare"
            sandbox=""
            srcDoc={preview}
            className="h-[620px] w-full rounded-xl border border-slate-600 bg-white"
          />
        </section>
      )}
      {tab === "history" &&
        data &&
        (data.recent.length ? (
          <div
            className="overflow-x-auto rounded-lg border border-slate-700"
            tabIndex={0}
            role="region"
            aria-label="Istoricul secvențelor"
          >
            <table className="w-full min-w-[900px] text-left text-xs">
              <thead>
                <tr>
                  {[
                    "Etapă",
                    "Stare",
                    "Selecție",
                    "Beneficiu emis",
                    "Termen",
                    "Trimis",
                    "Livrat",
                    "Reluat",
                    "Detalii",
                  ].map((h) => (
                    <th key={h} className="p-2">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.recent.map((d) => (
                  <tr key={d.id} className="border-t border-slate-700">
                    <td className="p-2">{d.stage}</td>
                    <td>
                      {{
                        pending: "Programat",
                        processing: "În procesare",
                        sent: "Trimis",
                        failed: "De verificat",
                        uncertain: "De reconciliat",
                        skipped: "Omis",
                        cancelled: "Oprit",
                        bounced: "Respins",
                        complained: "Reclamație",
                      }[d.status] ?? d.status}
                    </td>
                    <td>{d.cart_value_bani > 0 ? money(d.cart_value_bani) : "—"}</td>
                    <td>{d.incentive_bani > 0 ? money(d.incentive_bani) : "—"}</td>
                    <td>{when(d.due_at)}</td>
                    <td>{when(d.sent_at)}</td>
                    <td>{when(d.delivered_at)}</td>
                    <td>{when(d.clicked_at)}</td>
                    <td>{d.reason ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-slate-400">Nu există secvențe în intervalul ales.</p>
        ))}
    </section>
  );
}
