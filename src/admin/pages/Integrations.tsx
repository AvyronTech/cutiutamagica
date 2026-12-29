import { AdminLink } from "@/admin/access";
import { CredentialPanel } from "./GrowthSettings";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, ExternalLink, Plug, RefreshCw, Save } from "lucide-react";
import { toast } from "sonner";
import type { CommercePublicConfig } from "@/lib/commerce-operations-contracts";
import type { AdminIntegrationAccount } from "@/lib/admin-contracts";
import {
  getAdminIntegrations,
  getCommerceOperations,
  saveAvyronCrmAccount,
} from "@/lib/admin.functions";

const STATUS_LABELS: Record<string, string> = {
  operational: "În funcțiune",
  configured: "Configurat",
  checking: "Se verifică…",
  unknown: "Stare necunoscută",
  unavailable: "Indisponibilă temporar",
  on_quote: "În funcție de ofertă",
  checkout_enabled: "Activ în checkout",
  inactive: "Inactiv",
  active: "Activ",
  connected: "Conectat",
  ready_for_test: "Pregătit pentru test",
  setup_required: "Necesită configurare",
  degraded: "Atenție",
  disabled: "Dezactivat",
  revoked: "Revocat",
};

const OPERATIONAL_PROVIDERS: Record<
  string,
  {
    label: string;
    route:
      | "/admin/billing"
      | "/admin/shipping"
      | "/admin/financiar"
      | "/admin/email"
      | "/admin/integrations";
  }
> = {
  oblio: { label: "Oblio", route: "/admin/billing" },
  smartship: { label: "SmartShip", route: "/admin/shipping" },
  stripe: { label: "Stripe", route: "/admin/financiar" },
  revolut_merchant: { label: "Revolut Pay · Merchant direct", route: "/admin/financiar" },
  resend: { label: "Resend", route: "/admin/email" },
};

function StatusPill({ status }: { status: string }) {
  const ready =
    ["on_quote", "checkout_enabled", "operational"].includes(status) ||
    status === "active" ||
    status === "connected" ||
    status === "Disponibil în checkout";
  if (["inactive", "unavailable", "configured", "disabled"].includes(status))
    return (
      <span className="shrink-0 rounded-md border border-slate-600 bg-slate-800 px-2 py-1 text-[11px] text-slate-300">
        {STATUS_LABELS[status]}
      </span>
    );
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-medium ${
        ready
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
          : "border-amber-500/30 bg-amber-500/10 text-amber-300"
      }`}
    >
      {ready ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

function AvyronCrmConnector({
  account,
  onSaved,
}: {
  account: AdminIntegrationAccount | undefined;
  onSaved: () => Promise<unknown>;
}) {
  const saveAccount = useServerFn(saveAvyronCrmAccount);
  const mutation = useMutation({
    mutationFn: saveAccount,
    onSuccess: async () => {
      await onSaved();
      toast.success("Contul CRM a fost salvat. Sincronizarea rămâne oprită până la aprobare.");
    },
    onError: (error) => toast.error(error.message),
  });
  return (
    <section className="glass-card rounded-xl p-4 md:p-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-300">
            Conector CRM opțional
          </p>
          <h2 className="mt-1 text-base font-semibold text-white">CRM intern · AVYRON</h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-400">
            Pregătit pentru clienți, comenzi și statusuri printr-un webhook HTTPS semnat. Magazinul
            rămâne independent, iar datele nu părăsesc platforma până la activarea aprobată de un
            administrator.
          </p>
        </div>
        <StatusPill status={account?.status ?? "setup_required"} />
      </div>
      <form
        className="mt-4 grid items-end gap-3 xl:grid-cols-[1fr_1fr_1.4fr_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          mutation.mutate({
            data: {
              accountId: String(form.get("accountId") || ""),
              accountLabel: String(form.get("accountLabel") || "CRM intern · AVYRON"),
              apiBaseUrl: String(form.get("apiBaseUrl") || ""),
            },
          });
        }}
      >
        <label className="space-y-2 text-sm text-slate-300">
          <span>ID cont / organizație</span>
          <input
            name="accountId"
            required
            minLength={2}
            maxLength={120}
            defaultValue={account?.externalAccountId ?? ""}
            placeholder="Se introduce la conectare"
            className="w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-white"
          />
        </label>
        <label className="space-y-2 text-sm text-slate-300">
          <span>Denumire conexiune</span>
          <input
            name="accountLabel"
            required
            minLength={2}
            maxLength={120}
            defaultValue={account?.label ?? "CRM intern · AVYRON"}
            className="w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-white"
          />
        </label>
        <label className="space-y-2 text-sm text-slate-300">
          <span>Endpoint webhook HTTPS</span>
          <input
            name="apiBaseUrl"
            required
            type="url"
            inputMode="url"
            defaultValue={account?.apiBaseUrl ?? ""}
            placeholder="https://crm.exemplu.ro/webhooks/cutiuta"
            className="w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-white"
          />
        </label>
        <button
          disabled={mutation.isPending}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-300 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50"
        >
          <Save className="h-4 w-4" /> Salvează contul
        </button>
      </form>
      <div className="mt-4">
        <CredentialPanel providers={["avyron_crm"]} />
      </div>
      <p className="mt-3 text-xs text-slate-500">
        Secretul HMAC este criptat și nu se afișează după salvare. Conectorul este doar pregătit;
        activarea și primul transfer necesită aprobare explicită.
      </p>
    </section>
  );
}

export default function Integrations() {
  const fetchIntegrations = useServerFn(getAdminIntegrations);
  const fetchOperations = useServerFn(getCommerceOperations);
  const integrationsQuery = useQuery({
    queryKey: ["admin", "integrations"],
    queryFn: () => fetchIntegrations(),
    staleTime: 60_000,
  });
  const operationsQuery = useQuery({
    queryKey: ["admin", "commerce-operations"],
    queryFn: () => fetchOperations(),
    staleTime: 30_000,
  });
  const checkoutQuery = useQuery({
    queryKey: ["commerce", "payment-options"],
    queryFn: async () => {
      const response = await fetch("/api/v1/commerce/config");
      if (!response.ok) throw new Error("Starea checkoutului nu este disponibilă.");
      const { data } = (await response.json()) as { data: CommercePublicConfig };
      return data.payments.options;
    },
    staleTime: 30_000,
  });
  const data = integrationsQuery.data;
  const operationalProviders = (operationsQuery.data?.providers ?? []).filter(
    (provider) =>
      provider.environment === "production" &&
      ["oblio", "smartship", "stripe", "revolut_merchant", "resend"].includes(provider.provider) &&
      ["invoicing", "shipping", "payments", "email"].includes(provider.capability),
  );
  return (
    <div className="space-y-3 md:space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-white md:text-2xl">Integrări și diagnostic</h1>
          <p className="mt-1 text-xs text-slate-400 md:text-sm">
            Servicii pentru facturare, plăți, e-mail, livrare și CRM.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            Promise.all([
              integrationsQuery.refetch(),
              operationsQuery.refetch(),
              checkoutQuery.refetch(),
            ])
          }
          disabled={integrationsQuery.isFetching || operationsQuery.isFetching}
          className="flex items-center justify-center gap-2 rounded-lg border border-[#334155] bg-[#1E293B] px-3 py-2 text-xs text-slate-200 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${integrationsQuery.isFetching || operationsQuery.isFetching ? "animate-spin" : ""}`}
          />{" "}
          Verifică starea
        </button>
      </div>

      {integrationsQuery.isError && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
          Starea integrărilor nu a putut fi citită din D1.
        </div>
      )}

      <section>
        <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-white">
          <Plug className="h-5 w-5 text-cyan-300" /> Servicii operaționale
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {operationalProviders.map((provider) => {
            const meta = OPERATIONAL_PROVIDERS[provider.provider] ?? {
              label: provider.provider,
              route: "/admin/integrations" as const,
            };
            const checkoutId =
              provider.provider === "revolut_merchant" ? "revolut_pay" : provider.provider;
            const shownAtCheckout =
              provider.capability === "payments" &&
              checkoutQuery.data?.some((option) => option.id === checkoutId);
            const smartship = provider.provider === "smartship" ? data?.smartship : undefined;
            const checkedAt = smartship ? smartship.checkedAt : provider.lastHealthcheckAt;
            const effectiveStatus =
              (provider.provider === "smartship"
                ? (smartship?.status ?? (integrationsQuery.isPending ? "checking" : "unknown"))
                : null) ??
              (provider.secretConfigured || provider.status === "disabled"
                ? provider.status
                : "setup_required");
            return (
              <article key={provider.id} className="glass-card rounded-xl p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-white">{meta.label}</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {provider.capability === "shipping" ? "Curierat" : provider.capability}
                    </p>
                  </div>
                  <StatusPill
                    status={shownAtCheckout ? "Disponibil în checkout" : effectiveStatus}
                  />
                </div>
                <dl className="mt-4 space-y-2 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Cheie</dt>
                    <dd
                      className={provider.secretConfigured ? "text-emerald-300" : "text-amber-300"}
                    >
                      {provider.secretConfigured ? "Configurată" : "Lipsește"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Ultima verificare</dt>
                    <dd className="text-right text-slate-300">
                      {checkedAt ? new Date(checkedAt).toLocaleString("ro-RO") : "Niciuna"}
                    </dd>
                  </div>
                  {smartship && (
                    <div className="flex flex-wrap justify-between gap-1">
                      <dt className="text-slate-400">Ultima cotație sau AWB</dt>
                      <dd>
                        {smartship.lastActivity
                          ? new Date(smartship.lastActivity).toLocaleString("ro-RO", {
                              timeZone: "Europe/Bucharest",
                            })
                          : "Fără activitate confirmată"}
                      </dd>
                    </div>
                  )}
                </dl>
                {provider.lastError && (
                  <p className="mt-3 text-xs text-red-300">{provider.lastError}</p>
                )}
                {provider.provider === "revolut_merchant" && (
                  <p className="mt-3 text-xs text-slate-400">
                    Portofelul Revolut Pay din Stripe Checkout se configurează în Stripe.
                  </p>
                )}
                <Link
                  to={meta.route}
                  {...(meta.route === "/admin/financiar"
                    ? { search: { tab: "payments" as const } }
                    : {})}
                  className="mt-4 flex items-center justify-center rounded-lg border border-[#334155] py-2 text-xs font-medium text-slate-300 hover:text-white"
                >
                  Configurează
                </Link>
              </article>
            );
          })}
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        <Link
          to="/admin/platforms"
          className="inline-flex rounded-lg border border-slate-600 px-4 py-2 text-sm text-cyan-100"
        >
          Vezi canalele de vânzare
        </Link>
        <AdminLink
          to="/admin/traffic-sources"
          className="inline-flex rounded-lg border border-slate-600 px-4 py-2 text-sm text-cyan-100"
        >
          Configurează sursele de trafic
        </AdminLink>
        <AdminLink
          to="/admin/accounts"
          className="inline-flex rounded-lg border border-slate-600 px-4 py-2 text-sm text-cyan-100"
        >
          Conturi și dispozitive
        </AdminLink>
      </div>
      <details className="rounded-2xl border border-white/10 bg-white/[.035] p-4 md:p-5">
        <summary className="cursor-pointer text-sm font-semibold text-white">
          Conexiune CRM intern
        </summary>
        <div className="mt-3">
          <AvyronCrmConnector
            account={data?.accounts.find((account) => account.provider === "avyron_crm")}
            onSaved={() => integrationsQuery.refetch()}
          />
        </div>
      </details>

      <details className="rounded-2xl border border-white/10 bg-white/[.035] p-4 md:p-5">
        <summary className="cursor-pointer text-sm font-semibold text-white">
          Diagnostic conexiuni și curierat
        </summary>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {(data?.accounts ?? [])
            .filter((account) =>
              [
                "oblio",
                "smartship",
                "stripe",
                "revolut",
                "revolut_merchant",
                "netopia",
                "resend",
              ].includes(account.provider),
            )
            .map((account) => (
              <div key={account.id} className="glass-card rounded-xl p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-white">{account.label}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {account.provider} · {account.environment}
                    </p>
                  </div>
                  <StatusPill status={account.status} />
                </div>
                {account.lastErrorMessage && (
                  <p className="mt-3 text-xs text-red-300">
                    {account.lastErrorCode}: {account.lastErrorMessage}
                  </p>
                )}
                {account.provider === "smartship" &&
                account.environment === "production" &&
                data?.smartship.lastActivity ? (
                  <p className="mt-3 text-xs text-slate-400">
                    Ultima cotație sau AWB ·{" "}
                    {new Date(data.smartship.lastActivity).toLocaleString("ro-RO", {
                      timeZone: "Europe/Bucharest",
                    })}
                  </p>
                ) : (
                  !account.lastSuccessAt && (
                    <p className="mt-3 text-xs text-slate-500">
                      Nu a existat încă nicio sincronizare reușită.
                    </p>
                  )
                )}
              </div>
            ))}
          {(data?.shippingMethods ?? []).map((method) => (
            <div key={method.id} className="glass-card rounded-xl p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-sm font-semibold text-white">{method.name}</p>
                <StatusPill status={method.status} />
              </div>
              <p className="mt-2 text-xs leading-5 text-slate-400">{method.description}</p>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
