import { useContext, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { AdminAccessContext } from "@/admin/access-context";
import {
  Archive,
  CheckCircle2,
  CircleAlert,
  Mail,
  RefreshCw,
  Save,
  Send,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";
import {
  addPartnerContact,
  getEmailHub,
  saveEmailSettings,
  saveEmailTemplate,
  sendEmailTest,
  sendPartnerMessage,
  setPartnerContactStatus,
} from "@/lib/email.functions";
import {
  allowedTemplateVariables,
  type EmailChannel,
  type EmailTemplateCode,
} from "@/lib/email-contracts";
import GrowthSettings, { CredentialPanel } from "./GrowthSettings";

const sections = {
  activity: "Activitate",
  templates: "Șabloane",
  configuration: "Configurare",
  reports: "Rapoarte",
  partners: "Parteneri",
} as const;

const input =
  "w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-white outline-none transition focus:border-cyan-400";
const button =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-300 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-200 transition hover:border-cyan-400/60 hover:text-white disabled:opacity-50";

function Field({
  label,
  name,
  defaultValue,
  type = "text",
  hint,
  required = true,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  type?: string;
  hint?: string;
  required?: boolean;
}) {
  return (
    <label className="space-y-1.5 text-sm text-slate-300">
      <span>{label}</span>
      <input
        className={input}
        name={name}
        type={type}
        defaultValue={defaultValue}
        required={required}
        maxLength={254}
      />
      {hint && <span className="block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export default function EmailHub() {
  const client = useQueryClient();
  const load = useServerFn(getEmailHub);
  const saveSettings = useServerFn(saveEmailSettings);
  const saveTemplate = useServerFn(saveEmailTemplate);
  const addPartner = useServerFn(addPartnerContact);
  const setPartnerStatus = useServerFn(setPartnerContactStatus);
  const testEmail = useServerFn(sendEmailTest);
  const messagePartner = useServerFn(sendPartnerMessage);
  const [testChannel, setTestChannel] = useState<EmailChannel | null>(null);
  const permissions = useContext(AdminAccessContext);
  const canEdit = permissions.includes("integrations.write");
  const [section, setSection] = useState<keyof typeof sections>("activity");
  const [filter, setFilter] = useState("all");
  const [showAll, setShowAll] = useState(false);
  const query = useQuery({
    queryKey: ["admin", "email-hub"],
    queryFn: () => load(),
    staleTime: 20_000,
  });
  const invalidate = () => client.invalidateQueries({ queryKey: ["admin", "email-hub"] });

  const settingsMutation = useMutation({
    mutationFn: saveSettings,
    onSuccess: async () => {
      await invalidate();
      toast.success("Configurația e-mail a fost salvată");
    },
    onError: (error) => toast.error(error.message),
  });
  const templateMutation = useMutation({
    mutationFn: saveTemplate,
    onSuccess: async () => {
      await invalidate();
      toast.success("Șablonul a fost actualizat");
    },
    onError: (error) => toast.error(error.message),
  });
  const partnerMutation = useMutation({
    mutationFn: addPartner,
    onSuccess: async () => {
      await invalidate();
      toast.success("Partenerul a fost adăugat");
    },
    onError: (error) => toast.error(error.message),
  });

  if (query.isError)
    return (
      <div
        role="alert"
        className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-rose-100"
      >
        Centrul e-mail nu a putut fi încărcat.{" "}
        <button onClick={() => void query.refetch()} className="underline">
          Reîncearcă
        </button>
      </div>
    );
  if (!query.data) return <p role="status">Se încarcă centrul e-mail...</p>;

  const data = query.data;
  const counts = data.counts;
  const operations = data.operations.filter(
    (operation) => filter === "all" || operation.status === filter,
  );
  const summaryCards: Array<{ label: string; value: number; icon: LucideIcon }> = [
    { label: "Clienți cu e-mail", value: counts.customers, icon: Users },
    { label: "Parteneri activi", value: counts.partners, icon: Users },
    { label: "Abonați confirmați", value: counts.subscribers, icon: Mail },
    { label: "Acceptate în 30 zile", value: counts.sent30d, icon: CheckCircle2 },
    { label: "Eșuate în 30 zile", value: counts.failed30d, icon: CircleAlert },
  ];

  const quotaWindows = (["daily", "monthly"] as const).map((period) => {
    const official = data.quotas.accountUsage?.[period];
    const used = official?.used ?? data.quotas.localUsage[period];
    return {
      period,
      label: period === "daily" ? "Astăzi" : "Luna curentă",
      used,
      limit: official ? official.limit : data.quotas.free[period],
      resetsAt: official?.resets_at,
      storeUsed: data.quotas.localUsage[period],
      storeLimit: data.quotas.store[period],
    };
  });

  function submitSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) || "");
    settingsMutation.mutate({
      data: {
        provider: value("provider") as "cloudflare_email" | "resend",
        senderName: value("senderName"),
        defaultFromEmail: value("defaultFromEmail"),
        ordersFromEmail: value("ordersFromEmail"),
        returnsFromEmail: value("returnsFromEmail"),
        partnersFromEmail: value("partnersFromEmail"),
        replyToEmail: value("replyToEmail"),
        inboundAddress: value("inboundAddress"),
        forwardingTarget: value("forwardingTarget"),
        orderNotificationEmail: value("orderNotificationEmail"),
        customerEmailsEnabled: form.get("customerEmailsEnabled") === "on",
        partnerEmailsEnabled: form.get("partnerEmailsEnabled") === "on",
      },
    });
  }

  async function runTest(channel: EmailChannel, resendOnly = false) {
    setTestChannel(channel);
    try {
      await testEmail({ data: { channel, resendOnly } });
      await invalidate();
      toast.success("Mesajul de test a fost trimis către contul tău de administrator");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Test nereușit");
    } finally {
      setTestChannel(null);
    }
  }

  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-white/10 bg-gradient-to-br from-slate-800 to-slate-900 p-4 sm:p-6">
        <div>
          <h1 className="text-xl font-semibold text-white sm:text-2xl">E-mail și rapoarte</h1>
          <p className="mt-1 text-sm text-slate-300">
            Monitorizează mesajele, cota Resend și rapoartele magazinului.
          </p>
        </div>
        <button
          className={secondaryButton}
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          <RefreshCw size={16} /> Actualizează
        </button>
      </header>
      <nav className="flex flex-wrap gap-2" aria-label="Secțiuni e-mail și rapoarte">
        {(Object.keys(sections) as Array<keyof typeof sections>).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={section === key}
            onClick={() => setSection(key)}
            className={`min-h-10 rounded-lg border px-3 text-sm font-medium ${section === key ? "border-cyan-300/50 bg-cyan-300/10 text-cyan-100" : "border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"}`}
          >
            {sections[key]}
          </button>
        ))}
      </nav>

      {section === "activity" && (
        <div className="space-y-4">
          <section
            className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5"
            aria-label="Rezumat e-mail"
          >
            {summaryCards.map(({ label, value, icon: Icon }) => (
              <article
                key={label}
                className="rounded-lg border border-slate-700 bg-slate-900/60 p-3"
              >
                <Icon className="h-4 w-4 text-cyan-300" />
                <p className="mt-2 text-xl font-semibold text-white">{value}</p>
                <p className="text-xs text-slate-400">{label}</p>
              </article>
            ))}
          </section>

          <section className="space-y-3 rounded-xl border border-slate-700 bg-slate-900/50 p-3 sm:p-4">
            <div>
              <h2 className="font-semibold text-white">Consum Resend</h2>
              <p className="mt-1 text-sm text-slate-400">
                {data.quotas.accountUsage
                  ? "Consum raportat de Resend pentru întregul cont, cu ferestre UTC."
                  : "Estimare din trimiterile magazinului acceptate de Resend. Alte aplicații și mesajele primite pot consuma din același plan."}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {quotaWindows.map(
                ({ period, label, used, limit, resetsAt, storeUsed, storeLimit }) => (
                  <article
                    key={period}
                    className="rounded-lg border border-slate-700 bg-slate-950/60 p-4"
                  >
                    <h3 className="text-sm font-medium text-slate-300">{label}</h3>
                    <p className="mt-1 text-xl font-semibold text-white">
                      {used.toLocaleString("ro-RO")}{" "}
                      {limit == null ? "mesaje" : `/ ${limit.toLocaleString("ro-RO")}`}
                    </p>
                    {limit != null && limit > 0 && (
                      <progress
                        aria-label={`Cotă Resend · ${label}`}
                        value={Math.min(used, limit)}
                        max={limit}
                        className="mt-2 h-2 w-full accent-cyan-300"
                      />
                    )}
                    {limit != null && (
                      <p className="mt-2 text-xs text-slate-400">
                        {Math.max(0, limit - used).toLocaleString("ro-RO")} disponibile
                        {data.quotas.accountUsage ? "" : " estimate"}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-slate-400">
                      Plafon magazin {storeUsed.toLocaleString("ro-RO")} /{" "}
                      {storeLimit.toLocaleString("ro-RO")}
                    </p>
                    {resetsAt && (
                      <p className="mt-1 text-xs text-slate-400">
                        Resetare {new Date(resetsAt).toLocaleString("ro-RO", { timeZone: "UTC" })}{" "}
                        UTC
                      </p>
                    )}
                  </article>
                ),
              )}
            </div>
          </section>

          <section className="space-y-3 rounded-xl border border-slate-700 bg-slate-900/50 p-3 sm:p-4">
            <div>
              <h2 className="font-semibold text-white">
                E-mailuri automate pentru comenzile din magazin
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Activitate în ultimele 30 de zile și mesaje aflate în coadă.
                {data.resendWebhookConfigured
                  ? " Livrarea apare când Resend o confirmă prin webhook."
                  : " Confirmările de livrare vor apărea când webhookul Resend este configurat."}
              </p>
            </div>
            <div className="grid gap-3 xl:grid-cols-3">
              {data.lifecycle.map((row) => (
                <article
                  key={row.stage}
                  className="min-w-0 rounded-lg border border-slate-700 bg-slate-950/60 p-4"
                >
                  <h3 className="font-medium text-white">{row.label}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {row.stage === "customer.confirmation"
                      ? "La înregistrare pentru ramburs. După confirmarea plății pentru card."
                      : row.stage === "customer.shipped"
                        ? "După ce curierul confirmă preluarea coletului."
                        : "La cel puțin 48 de ore după confirmarea livrării ultimului colet."}
                  </p>
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-xs text-slate-400">
                    {(
                      [
                        ["Acceptate", row.accepted],
                        ["Livrate confirmat", row.delivered],
                        ["În coadă", row.pending],
                        ["Cu probleme", row.issues],
                        ["Omise conform regulilor", row.skipped],
                      ] as const
                    ).map(([label, count]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd className="text-lg font-medium text-white">
                          {count.toLocaleString("ro-RO")}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  {row.nextAt && (
                    <p className="mt-3 text-xs text-slate-400">
                      Următorul mesaj este eligibil de la{" "}
                      {new Date(row.nextAt).toLocaleString("ro-RO", {
                        timeZone: "Europe/Bucharest",
                      })}
                    </p>
                  )}
                </article>
              ))}
            </div>
            <p className="text-xs text-slate-400">
              Pentru eMAG și Trendyol, comunicarea cu cumpărătorii are loc în canalele platformelor.
            </p>
          </section>

          <section className="space-y-3 rounded-xl border border-slate-700 bg-slate-900/50 p-3 text-slate-200 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-white">Istoric trimiteri</h2>
              <label className="text-xs text-slate-300">
                Stare{" "}
                <select
                  className="ml-1 min-h-9 rounded-lg border border-slate-600 bg-slate-950 px-2"
                  value={filter}
                  onChange={(event) => {
                    setFilter(event.target.value);
                    setShowAll(false);
                  }}
                >
                  <option value="all">Toate</option>
                  <option value="succeeded">Acceptate</option>
                  <option value="failed">Eșuate</option>
                </select>
              </label>
            </div>
            {!operations.length ? (
              <p className="text-sm text-slate-400">Nu există trimiteri pentru filtrul ales.</p>
            ) : (
              <ul className="divide-y divide-slate-700">
                {operations.slice(0, showAll ? undefined : 6).map((operation) => (
                  <li
                    key={String(operation.id)}
                    className="grid gap-1 py-2 text-xs sm:grid-cols-[minmax(0,1.3fr)_100px_minmax(0,1fr)] sm:items-center"
                  >
                    <div className="min-w-0 break-words">
                      <p className="font-semibold">{String(operation.entityType)}</p>
                      <p className="text-slate-400">
                        {operation.provider === "resend" ? "Resend" : "Cloudflare"} ·{" "}
                        {new Date(String(operation.createdAt)).toLocaleString("ro-RO")}
                      </p>
                    </div>
                    <span
                      className={operation.status === "failed" ? "text-rose-200" : "text-slate-300"}
                    >
                      {operation.status === "succeeded"
                        ? "Acceptat"
                        : operation.status === "failed"
                          ? "Eșuat"
                          : String(operation.status)}
                    </span>
                    <span className="min-w-0 break-words text-slate-400">
                      {operation.deliveryStatus === "delivered"
                        ? "Livrare confirmată"
                        : operation.deliveryStatus === "bounced"
                          ? "Adresă respinsă"
                          : operation.deliveryStatus === "complained"
                            ? "Reclamație de spam"
                            : operation.errorCode
                              ? String(operation.errorCode)
                              : "Confirmare de livrare indisponibilă"}
                      {operation.responseCode ? ` · HTTP ${operation.responseCode}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {operations.length > 6 && (
              <button
                className={secondaryButton}
                type="button"
                onClick={() => setShowAll(!showAll)}
              >
                {showAll ? "Arată ultimele 6" : `Arată toate (${operations.length})`}
              </button>
            )}
          </section>
          <Link
            to="/admin/cart-recovery"
            className="inline-flex min-h-10 items-center text-sm text-cyan-200 underline"
          >
            Vezi Magic Recovery Cart
          </Link>
        </div>
      )}
      {section === "templates" && (
        <fieldset disabled={!canEdit} className="min-w-0">
          {" "}
          <section className="space-y-4">
            <div>
              <h2 className="font-semibold text-white">Șabloane tranzacționale</h2>
              <p className="mt-1 text-xs text-slate-400">
                HTML-ul este generat server-side din text escapizat. Variabilele disponibile sunt
                afișate pentru fiecare șablon.
              </p>
            </div>
            <div className="grid gap-4 xl:grid-cols-2">
              {data.templates.map((template) => {
                const code = template.code as EmailTemplateCode;
                const variables = allowedTemplateVariables[code]
                  .map((variable) => `{{${variable}}}`)
                  .join(", ");
                return (
                  <details
                    key={code}
                    className="rounded-xl border border-slate-700 bg-slate-900/50 p-3 sm:p-4"
                  >
                    <summary className="cursor-pointer text-sm font-semibold text-white">
                      {template.name}{" "}
                      <span className="font-normal text-slate-400">
                        · {template.enabled ? "Activ" : "Oprit"}
                      </span>
                    </summary>
                    <form
                      className="mt-3 space-y-3 border-t border-slate-700 pt-3"
                      onSubmit={(event) => {
                        event.preventDefault();
                        const form = new FormData(event.currentTarget);
                        templateMutation.mutate({
                          data: {
                            code,
                            enabled: form.get("enabled") === "on",
                            subjectTemplate: String(form.get("subjectTemplate") || ""),
                            textTemplate: String(form.get("textTemplate") || ""),
                          },
                        });
                      }}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <label className="flex items-center gap-2 text-xs text-slate-300">
                          <input
                            type="checkbox"
                            name="enabled"
                            defaultChecked={Boolean(template.enabled)}
                          />
                          Activ
                        </label>
                      </div>
                      <label className="block space-y-1.5 text-xs text-slate-400">
                        Subiect
                        <input
                          name="subjectTemplate"
                          className={input}
                          defaultValue={String(template.subjectTemplate)}
                          maxLength={180}
                          required
                        />
                      </label>
                      <label className="block space-y-1.5 text-xs text-slate-400">
                        Conținut text
                        <textarea
                          name="textTemplate"
                          className={`${input} min-h-40 resize-y`}
                          defaultValue={String(template.textTemplate)}
                          maxLength={10_000}
                          required
                        />
                      </label>
                      <p className="text-xs text-slate-500">Variabile: {variables}</p>
                      <button className={button} disabled={templateMutation.isPending}>
                        <Save size={15} /> Salvează șablonul
                      </button>
                    </form>
                  </details>
                );
              })}
            </div>
          </section>
        </fieldset>
      )}
      {section === "configuration" &&
        (canEdit ? (
          <div className="space-y-4">
            {" "}
            <section className="rounded-lg border border-slate-700 bg-slate-900/50 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-white">Starea serviciului</h2>
                  <p className="mt-1 text-sm text-slate-400">
                    Cloudflare Email Sending:{" "}
                    {data.emailService
                      ? "binding prezent (livrarea necesită test)"
                      : "neconfigurat"}
                    .
                    {data.resend?.configured
                      ? ` Resend: cheie configurată (${data.resend.status}); transport principal: ${data.settings.provider === "resend" ? "Resend" : "Cloudflare"}.`
                      : " Resend nu este configurat."}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(["default", "orders", "returns", "partners"] as EmailChannel[]).map(
                    (channel) => (
                      <button
                        key={channel}
                        className={secondaryButton}
                        disabled={
                          (!data.emailService && !data.resend?.configured) || testChannel !== null
                        }
                        onClick={() => runTest(channel)}
                      >
                        <Send size={14} /> Test {channel}
                      </button>
                    ),
                  )}
                  <button
                    className={secondaryButton}
                    disabled={!data.resend?.configured || testChannel !== null}
                    onClick={() => runTest("default", true)}
                  >
                    <Send size={14} /> Test Resend
                  </button>
                </div>
              </div>
            </section>
            <form
              onSubmit={submitSettings}
              className="space-y-5 rounded-lg border border-slate-700 p-5"
            >
              <div>
                <h2 className="font-semibold text-white">Identitate și adrese</h2>
                <p className="mt-1 text-xs text-slate-400">
                  Expeditorii trebuie să aparțină domeniului cutiutamagica.eu. Inboxul poate fi
                  redirecționat prin Cloudflare Email Routing către adresa proprietarului.
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="space-y-1.5 text-sm text-slate-300">
                  Transport principal
                  <select className={input} name="provider" defaultValue={data.settings.provider}>
                    <option value="cloudflare_email">Cloudflare Email Sending</option>
                    <option value="resend">Resend</option>
                  </select>
                  <span className="block text-xs text-slate-500">
                    Alternativa este încercată doar când furnizorul principal nu este configurat sau
                    refuză explicit destinatarul. O trimitere incertă nu este duplicată automat.
                  </span>
                </label>
                <Field
                  label="Nume expeditor"
                  name="senderName"
                  defaultValue={data.settings.senderName}
                />
                <Field
                  label="Adresă generală de expediere"
                  name="defaultFromEmail"
                  type="email"
                  defaultValue={data.settings.defaultFromEmail}
                />
                <Field
                  label="Comenzi · expeditor"
                  name="ordersFromEmail"
                  type="email"
                  defaultValue={data.settings.ordersFromEmail}
                />
                <Field
                  label="Retururi · expeditor"
                  name="returnsFromEmail"
                  type="email"
                  defaultValue={data.settings.returnsFromEmail}
                />
                <Field
                  label="Parteneri · expeditor"
                  name="partnersFromEmail"
                  type="email"
                  defaultValue={data.settings.partnersFromEmail}
                />
                <Field
                  label="Reply-To"
                  name="replyToEmail"
                  type="email"
                  defaultValue={data.settings.replyToEmail}
                />
                <Field
                  label="Adresă publică de inbox"
                  name="inboundAddress"
                  type="email"
                  defaultValue={data.settings.inboundAddress}
                />
                <Field
                  label="Destinație redirecționare inbox"
                  name="forwardingTarget"
                  type="email"
                  defaultValue={data.settings.forwardingTarget}
                  hint="Configurarea efectivă se confirmă în Cloudflare Email Routing."
                />
                <Field
                  label="Notificări comenzi noi"
                  name="orderNotificationEmail"
                  type="email"
                  defaultValue={data.settings.orderNotificationEmail}
                  hint="Primește automat detaliile fiecărei comenzi înregistrate."
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex items-start gap-3 rounded-lg border border-slate-700 p-4 text-sm text-slate-300">
                  <input
                    type="checkbox"
                    name="customerEmailsEnabled"
                    defaultChecked={data.settings.customerEmailsEnabled}
                    className="mt-1"
                  />
                  <span>
                    <strong className="block text-white">Mesaje tranzacționale clienți</strong>
                    Confirmări pentru comenzi și retururi, fără marketing.
                  </span>
                </label>
                <label className="flex items-start gap-3 rounded-lg border border-slate-700 p-4 text-sm text-slate-300">
                  <input
                    type="checkbox"
                    name="partnerEmailsEnabled"
                    defaultChecked={data.settings.partnerEmailsEnabled}
                    className="mt-1"
                  />
                  <span>
                    <strong className="block text-white">Mesaje manuale către parteneri</strong>
                    Activează numai după verificarea domeniului și a adresei partenerului.
                  </span>
                </label>
              </div>
              <button className={button} disabled={settingsMutation.isPending}>
                <Save size={16} /> Salvează identitatea e-mail
              </button>
            </form>
            <CredentialPanel providers={["resend", "resend_marketing"]} />
          </div>
        ) : (
          <p className="text-sm text-slate-300">
            Configurarea expeditorilor necesită permisiune de editare.
          </p>
        ))}
      {section === "reports" && (
        <GrowthSettings section="owner_reports" embedded showCredentials={false} />
      )}
      {section === "partners" && (
        <div className="space-y-4">
          {" "}
          <section className="grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
            {canEdit && (
              <form
                className="space-y-4 rounded-lg border border-slate-700 p-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  const target = event.currentTarget;
                  const form = new FormData(target);
                  partnerMutation.mutate(
                    {
                      data: {
                        name: String(form.get("name") || ""),
                        company: String(form.get("company") || ""),
                        email: String(form.get("email") || ""),
                        notes: String(form.get("notes") || ""),
                      },
                    },
                    { onSuccess: () => target.reset() },
                  );
                }}
              >
                <h2 className="font-semibold text-white">Adaugă partener</h2>
                <Field label="Persoană de contact" name="name" />
                <Field label="Companie" name="company" required={false} />
                <Field label="E-mail" name="email" type="email" />
                <label className="block space-y-1.5 text-sm text-slate-300">
                  Note interne
                  <textarea name="notes" className={`${input} min-h-24`} maxLength={1_000} />
                </label>
                <button className={button} disabled={partnerMutation.isPending}>
                  <Users size={16} /> Adaugă
                </button>
              </form>
            )}

            <div className="space-y-3 rounded-lg border border-slate-700 p-5">
              <h2 className="font-semibold text-white">Parteneri și mesaje</h2>
              {!data.contacts.length ? (
                <p className="text-sm text-slate-400">Nu există încă parteneri salvați.</p>
              ) : (
                data.contacts.map((contact) => (
                  <article
                    key={String(contact.id)}
                    className="rounded-lg border border-slate-700 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-white">{String(contact.name)}</p>
                        <p className="text-xs text-slate-400">
                          {contact.company ? `${contact.company} · ` : ""}
                          {contact.email}
                        </p>
                      </div>
                      {canEdit && (
                        <button
                          className={secondaryButton}
                          onClick={async () => {
                            await setPartnerStatus({
                              data: {
                                contactId: String(contact.id),
                                status: contact.status === "active" ? "archived" : "active",
                              },
                            });
                            await invalidate();
                          }}
                        >
                          <Archive size={14} />
                          {contact.status === "active" ? "Arhivează" : "Reactivează"}
                        </button>
                      )}
                    </div>
                    {canEdit && contact.status === "active" && (
                      <form
                        className="mt-4 grid gap-3"
                        onSubmit={async (event) => {
                          event.preventDefault();
                          const target = event.currentTarget;
                          const form = new FormData(target);
                          try {
                            await messagePartner({
                              data: {
                                contactId: String(contact.id),
                                subject: String(form.get("subject") || ""),
                                message: String(form.get("message") || ""),
                              },
                            });
                            target.reset();
                            await invalidate();
                            toast.success("Mesaj trimis partenerului");
                          } catch (error) {
                            toast.error(
                              error instanceof Error ? error.message : "Trimitere nereușită",
                            );
                          }
                        }}
                      >
                        <input
                          name="subject"
                          className={input}
                          placeholder="Subiect"
                          minLength={3}
                          maxLength={180}
                          required
                        />
                        <textarea
                          name="message"
                          className={`${input} min-h-24`}
                          placeholder="Mesaj profesional pentru partener"
                          minLength={10}
                          maxLength={10_000}
                          required
                        />
                        <button
                          className={`${button} justify-self-start`}
                          disabled={!data.settings.partnerEmailsEnabled}
                        >
                          <Send size={15} /> Trimite
                        </button>
                      </form>
                    )}
                  </article>
                ))
              )}
            </div>
          </section>
          <section className="rounded-lg border border-cyan-300/20 bg-cyan-300/5 p-5 text-sm text-slate-300">
            <h2 className="font-semibold text-white">Campanii și Magic Rewards</h2>
            <p className="mt-2">
              Campaniile se pregătesc doar pentru abonații confirmați. Cele {counts.subscribers}{" "}
              adrese confirmate nu includ automat clienții magazinului sau membrii Magic Rewards.
              Notificările despre Magic Stars se activează separat de fiecare client, în contul său.
            </p>
            <p className="mt-2 text-xs text-slate-400">
              Resend Free: 100 mesaje tranzacționale pe zi, 3.000 pe lună și 1.000 de contacte de
              marketing. Trimiterile automate Magic Rewards au un plafon intern mai mic și se opresc
              înainte de limita planului.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
