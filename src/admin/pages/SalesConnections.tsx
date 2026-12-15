import { useContext, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, ChevronDown, RefreshCw, Store } from "lucide-react";
import { toast } from "sonner";
import { AdminAccessContext } from "@/admin/access-context";
import { canOpenAdminPath } from "@/lib/admin-access-policy";
import { getAdminIntegrations } from "@/lib/admin.functions";
import {
  salesChannelDefinitions,
  validChannelUrl,
  type SalesChannelCode,
} from "@/lib/sales-channels";
import type { CredentialProvider } from "@/lib/growth-contracts";
import { CredentialPanel } from "./GrowthSettings";

type Profile = {
  code: SalesChannelCode;
  accountUrl: string;
  sellerId: string;
  dataSourceId: string;
  version: number;
};
type Channel = {
  name: string;
  description: string;
  codes: readonly string[];
  profile?: SalesChannelCode;
  credential?: CredentialProvider;
  portal?: string;
};
const channels: Channel[] = [
  {
    name: "Magazin online",
    description: "Comenzi și catalog Cutiuța Magică",
    codes: ["website"],
    portal: "/produse",
  },
  {
    name: "Trendyol",
    description: "Comenzi, listări și stoc",
    codes: ["trendyol"],
    profile: "trendyol",
    credential: "trendyol",
  },
  {
    name: "eMAG",
    description: "Marketplace · cont și acces API",
    codes: ["emag"],
    profile: "emag",
    credential: "emag",
  },
  {
    name: "Meta",
    description: "Facebook, Instagram și Meta Commerce",
    codes: ["meta-marketplace", "facebook", "instagram"],
    credential: "meta",
    portal: "https://business.facebook.com",
  },
  {
    name: "Google Merchant Center",
    description: "Feed de produse din catalog",
    codes: ["google_merchant"],
    profile: "google_merchant",
    credential: "google_merchant",
  },
  {
    name: "OLX",
    description: "Anunțuri și import manual",
    codes: ["olx"],
    profile: "olx",
    credential: "olx",
  },
  {
    name: "Okazii.ro",
    description: "Feed XML și import manual",
    codes: ["okazii"],
    profile: "okazii",
    credential: "okazii",
  },
  {
    name: "TikTok",
    description: "Catalog și atribuire",
    codes: ["tiktok"],
    portal: "https://business.tiktok.com",
  },
  {
    name: "WhatsApp",
    description: "Comunicare comercială",
    codes: ["whatsapp"],
    portal: "https://business.whatsapp.com",
  },
];
const ready = (status: string) => status === "active" || status === "connected";
const statusLabel: Record<string, string> = {
  active: "Activ",
  connected: "Conectat",
  degraded: "Necesită atenție",
  setup_required: "De configurat",
  ready_for_test: "Pregătit pentru test",
  disabled: "Dezactivat",
  revoked: "Revocat",
};
const input =
  "mt-1 min-h-10 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 text-white";
const profileUrl = "/api/v1/admin/sales-channels";

function useSellerProfiles(enabled: boolean) {
  return useQuery({
    queryKey: ["admin", "sales-profiles"],
    queryFn: async () => {
      const response = await fetch(profileUrl);
      if (!response.ok) throw new Error("Conturile nu pot fi încărcate.");
      return ((await response.json()) as { data: Profile[] }).data;
    },
    enabled,
    staleTime: 60_000,
  });
}

function SellerProfile({ code }: { code: SalesChannelCode }) {
  const [busy, setBusy] = useState(false);
  const query = useSellerProfiles(true);
  const def = salesChannelDefinitions[code];
  const profile = query.data?.find((value) => value.code === code);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const response = await fetch(profileUrl, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          code,
          expectedVersion: profile?.version ?? 0,
          accountUrl: form.get("url"),
          sellerId: form.get("seller"),
          dataSourceId: form.get("dataSource") || "",
        }),
      });
      if (!response.ok) {
        const body = (await response.json()) as { error?: { message?: string } };
        throw new Error(body.error?.message ?? "Contul nu poate fi salvat.");
      }
      await query.refetch();
      toast.success("Datele contului au fost salvate.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Salvarea nu a reușit.");
    } finally {
      setBusy(false);
    }
  }
  if (query.isError)
    return (
      <p role="alert" className="text-sm text-rose-200">
        Contul comercial nu poate fi încărcat.{" "}
        <button onClick={() => void query.refetch()} className="underline">
          Reîncearcă
        </button>
      </p>
    );
  if (!query.data)
    return (
      <p role="status" className="text-sm text-slate-400">
        Se încarcă datele contului…
      </p>
    );
  return (
    <form key={profile?.version ?? 0} onSubmit={save} className="space-y-3">
      <p className="text-xs leading-relaxed text-slate-400">{def.help}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block min-w-0 text-sm">
          Link cont / magazin
          <input name="url" type="url" defaultValue={profile?.accountUrl ?? ""} className={input} />
        </label>
        <label className="block min-w-0 text-sm">
          ID seller / cont
          <input
            name="seller"
            maxLength={100}
            pattern="[a-zA-Z0-9_-]*"
            defaultValue={profile?.sellerId ?? ""}
            className={input}
          />
        </label>
        {code === "google_merchant" && (
          <label className="block min-w-0 text-sm">
            ID sursă de date
            <input
              name="dataSource"
              inputMode="numeric"
              pattern="[0-9]*"
              defaultValue={profile?.dataSourceId ?? ""}
              className={input}
            />
          </label>
        )}
      </div>
      <button
        disabled={busy}
        className="min-h-10 rounded-lg bg-cyan-200 px-3 text-sm font-semibold text-slate-950 disabled:opacity-50"
      >
        {busy ? "Se salvează…" : "Salvează contul"}
      </button>
    </form>
  );
}

export default function SalesConnections() {
  const load = useServerFn(getAdminIntegrations);
  const permissions = useContext(AdminAccessContext);
  const canEdit = permissions.includes("integrations.write");
  const [expanded, setExpanded] = useState<string | null>(null);
  const profiles = useSellerProfiles(expanded !== null);
  const query = useQuery({
    queryKey: ["admin", "integrations"],
    queryFn: () => load(),
    staleTime: 60_000,
  });
  const groups = channels.flatMap((channel) => {
    const records =
      query.data?.channels.filter((record) => channel.codes.includes(record.code)) ?? [];
    const providers =
      channel.credential === "meta"
        ? ["meta", "facebook", "instagram"]
        : [channel.credential ?? channel.codes[0]];
    const accounts =
      query.data?.accounts.filter(
        (account) =>
          channel.codes.includes(account.channelCode) && providers.includes(account.provider),
      ) ?? [];
    if (!records.length && !accounts.length) return [];
    const production = accounts.filter((account) => account.environment === "production");
    const usesCatalogFeed = records.some((record) => record.connectionMode === "catalog_feed");
    const statuses = (production.length && !usesCatalogFeed ? production : records).map(
      (item) => item.status,
    );
    return [
      {
        ...channel,
        records,
        accounts,
        status:
          statuses.find(ready) ??
          statuses.find((status) => status === "degraded") ??
          statuses[0] ??
          "setup_required",
      },
    ];
  });
  const active = groups.filter((group) => ready(group.status)).length;
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-white/10 bg-gradient-to-br from-slate-800 to-slate-900 p-4 sm:p-6">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold text-white sm:text-2xl">
            <Store size={21} className="text-cyan-200" aria-hidden /> Canale de vânzare
          </h1>
          <p className="mt-1 text-sm text-slate-300">Catalog, comenzi și conexiuni comerciale.</p>
        </div>
        <button
          type="button"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-600 px-3 text-sm text-slate-100 disabled:opacity-50"
        >
          <RefreshCw size={15} /> Actualizează
        </button>
      </header>
      {query.isPending && (
        <p role="status" className="text-slate-300">
          Se încarcă canalele…
        </p>
      )}
      {query.isError && (
        <p role="alert" className="text-rose-200">
          Canalele de vânzare nu pot fi încărcate.
        </p>
      )}
      {query.data && (
        <p className="text-xs text-slate-400">
          {active} active sau conectate · {groups.length - active} de verificat sau configurat
        </p>
      )}
      <div className="space-y-2">
        {groups.map((group) => {
          const isOpen = expanded === group.name;
          const id = group.codes[0];
          const profile = profiles.data?.find((value) => value.code === group.profile);
          const portal = group.profile
            ? profile?.accountUrl && validChannelUrl(group.profile, profile.accountUrl)
              ? profile.accountUrl
              : salesChannelDefinitions[group.profile].portal
            : group.portal;
          const metrics = [
            ["Comenzi", "validOrdersCount"],
            ["Listări", "activeListings"],
            ["Erori sync", "openSyncFailures"],
          ] as const;
          return (
            <article
              key={id}
              className="overflow-hidden rounded-xl border border-slate-700 bg-slate-900/60 text-slate-200"
            >
              <h2>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`channel-${id}`}
                  onClick={() => setExpanded(isOpen ? null : group.name)}
                  className="flex min-h-16 w-full items-center gap-3 px-3 py-2 text-left hover:bg-white/5 sm:px-4"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-white">{group.name}</span>
                    <span className="block text-xs text-slate-400">{group.description}</span>
                  </span>
                  <span
                    className={`rounded-full border px-2 py-1 text-center text-xs ${ready(group.status) ? "border-emerald-500/30 text-emerald-200" : "border-slate-600 text-slate-300"}`}
                  >
                    {id === "google_merchant" && group.status === "active"
                      ? "Feed activ"
                      : (statusLabel[group.status] ?? group.status)}
                  </span>
                  <ChevronDown
                    size={16}
                    aria-hidden
                    className={`shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
                  />
                </button>
              </h2>
              <div
                id={`channel-${id}`}
                hidden={!isOpen}
                className="space-y-4 border-t border-slate-700 p-3 sm:p-4"
              >
                {isOpen && (
                  <>
                    <dl className="grid grid-cols-3 gap-2 text-sm">
                      {metrics.map(([label, key]) => (
                        <div key={key} className="rounded-lg bg-slate-950/60 p-2">
                          <dt className="text-xs text-slate-400">{label}</dt>
                          <dd className="font-semibold text-white">
                            {group.records.reduce((sum, record) => sum + record[key], 0)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    {group.accounts.length > 0 && (
                      <ul aria-label="Conturi API" className="divide-y divide-slate-700 text-sm">
                        {group.accounts.map((account) => (
                          <li
                            key={account.id}
                            className="flex flex-wrap justify-between gap-2 py-2"
                          >
                            <span>
                              {account.environment === "production"
                                ? "Producție"
                                : account.environment === "sandbox"
                                  ? "Test"
                                  : account.environment}{" "}
                              · {account.label}
                            </span>
                            <span className="text-xs text-slate-300">
                              {statusLabel[account.status] ?? account.status}
                            </span>
                            {account.lastErrorMessage && (
                              <span className="w-full break-words text-xs text-rose-200">
                                {account.lastErrorMessage}
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="flex flex-wrap gap-3 text-sm">
                      {portal && (
                        <a
                          href={portal}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-cyan-200 underline"
                        >
                          Deschide portalul <ArrowUpRight size={14} />
                        </a>
                      )}
                      {id === "google_merchant" && (
                        <>
                          <a href="/google-products.xml" className="text-cyan-200 underline">
                            Feed produse XML
                          </a>
                          {profile?.dataSourceId && (
                            <span className="basis-full text-xs text-slate-400">
                              Sursă de catalog înregistrată în dashboard · #{profile.dataSourceId}.
                              Verifică ultima preluare în portal.
                            </span>
                          )}
                        </>
                      )}
                      {id === "trendyol" && (
                        <a href="/admin/orders#trendyol" className="text-cyan-200 underline">
                          Operațiuni Trendyol
                        </a>
                      )}
                      {id === "meta-marketplace" && (
                        <Link to="/admin/social" className="text-cyan-200 underline">
                          Rețele sociale și postări
                        </Link>
                      )}
                    </div>
                    {canEdit && group.profile && <SellerProfile code={group.profile} />}
                    {canEdit && group.credential && (
                      <CredentialPanel providers={[group.credential]} />
                    )}
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {canOpenAdminPath("/admin/integrations", permissions) && (
        <Link
          to="/admin/integrations"
          className="inline-flex min-h-10 items-center gap-2 text-sm text-cyan-200 underline"
        >
          Servicii și diagnostic <ArrowUpRight size={14} />
        </Link>
      )}
    </div>
  );
}
