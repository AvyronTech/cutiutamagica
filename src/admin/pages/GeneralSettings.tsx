import { useContext, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, SlidersHorizontal, Store } from "lucide-react";
import { AdminLink } from "@/admin/access";
import { AdminAccessContext } from "@/admin/access-context";
import {
  saveDisplayPreference,
  useAdminPreferences,
  type AdminPreferences,
} from "@/admin/admin-preferences";
import type { CommercePublicConfig } from "@/lib/commerce-operations-contracts";
import GrowthSettings from "./GrowthSettings";

const panel = "glass-card space-y-3 rounded-xl border border-slate-700 bg-slate-900/40 p-4";
const field =
  "mt-1 min-h-11 w-full rounded-lg border border-slate-600 bg-slate-950/60 px-3 text-sm text-white";
const destinations = [
  ["/admin/shipping", "Livrare și transport gratuit"],
  ["/admin/financiar", "Plăți și încasări"],
  ["/admin/billing", "Facturare și SPV"],
  ["/admin/platforms", "Sincronizări marketplace"],
  ["/admin/traffic-sources", "Importuri Google"],
  ["/admin/email", "E-mailuri tranzacționale"],
  ["/admin/backups", "Copii de siguranță"],
  ["/admin/security", "Securitate și acces"],
] as const;
export default function GeneralSettings() {
  const prefs = useAdminPreferences();
  const permissions = useContext(AdminAccessContext);
  const [notice, setNotice] = useState("");
  const [reports, setReports] = useState(false);
  const query = useQuery({
    queryKey: ["commerce", "settings-preview"],
    queryFn: async () => {
      const response = await fetch("/api/v1/commerce/config", { cache: "no-store" });
      if (!response.ok) throw new Error("Configurație indisponibilă");
      const { data } = (await response.json()) as { data: CommercePublicConfig };
      return data;
    },
    staleTime: 30_000,
  });
  const shipping = query.data?.shipping;
  const change = (value: Partial<AdminPreferences>) =>
    setNotice(
      saveDisplayPreference(value)
        ? "Preferința a fost salvată în acest browser."
        : "Browserul nu a permis salvarea.",
    );
  return (
    <>
      <section className={panel}>
        <h2 className="flex items-center gap-2 font-semibold text-white">
          <Store className="text-cyan-200" size={18} />
          Magazin și fluxuri operaționale
        </h2>
        {query.isPending ? (
          <p role="status">Verific opțiunile din checkout…</p>
        ) : !shipping ? (
          <button type="button" className="text-cyan-200" onClick={() => void query.refetch()}>
            Reîncearcă încărcarea politicii de livrare
          </button>
        ) : (
          <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {[
              ["Țări de livrare", shipping.allowedCountries.join(", ") || "Nespecificate"],
              [
                "Transport gratuit de la",
                shipping.requiresConfirmation
                  ? "De confirmat"
                  : shipping.freeOver == null
                    ? "Fără prag"
                    : new Intl.NumberFormat("ro-RO", {
                        style: "currency",
                        currency: shipping.currency,
                      }).format(shipping.freeOver),
              ],
              ["SAMEDAY easybox", shipping.easyboxEnabled ? "Disponibil" : "Indisponibil"],
              [
                "Cotații la adresă",
                shipping.liveQuotesEnabled
                  ? "În timp real"
                  : shipping.homeQuoteRequired
                    ? "Indisponibile"
                    : shipping.standardPrice == null || shipping.requiresConfirmation
                      ? "De confirmat"
                      : "Tarif fix",
              ],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg bg-slate-950/60 p-3">
                <dt className="text-xs text-slate-400">{label}</dt>
                <dd className="mt-1 text-sm font-medium text-white">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {destinations.map(([to, title]) => (
            <AdminLink
              key={to}
              to={to}
              className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs text-cyan-100 hover:bg-cyan-300/5"
            >
              {title}
              <ExternalLink size={13} aria-hidden className="shrink-0" />
            </AdminLink>
          ))}
        </div>
        {permissions.includes("integrations.read") &&
          permissions.includes("integrations.write") && (
            <details
              className="rounded-lg border border-slate-700 p-3"
              onToggle={(event) => {
                if (event.currentTarget.open) setReports(true);
              }}
            >
              <summary className="cursor-pointer text-sm font-medium text-cyan-200">
                Raport lunar · program, destinatari și indicatori
              </summary>
              {reports && (
                <div className="mt-4">
                  <GrowthSettings section="owner_reports" embedded showCredentials={false} />
                </div>
              )}
            </details>
          )}
      </section>
      <section className={panel}>
        <h2 className="flex items-center gap-2 font-semibold text-white">
          <SlidersHorizontal className="text-cyan-200" size={18} />
          Preferințe dashboard
        </h2>
        <p className="text-xs leading-5 text-slate-400">
          Se salvează automat în acest browser. Perioada se aplică la deschiderea graficelor din
          Prezentare generală, Financiar și facturare, Livrare.
        </p>
        <div className="grid gap-3 text-xs text-slate-300 sm:grid-cols-2 lg:grid-cols-4">
          <label>
            Perioada inițială
            <select
              value={prefs.days}
              className={field}
              onChange={(e) => change({ days: Number(e.target.value) as AdminPreferences["days"] })}
            >
              {[7, 30, 90].map((n) => (
                <option key={n} value={n}>
                  {n} zile
                </option>
              ))}
            </select>
          </label>
          <label>
            Comenzi recente
            <select
              value={prefs.recent}
              className={field}
              onChange={(e) =>
                change({ recent: Number(e.target.value) as AdminPreferences["recent"] })
              }
            >
              {[3, 4, 6].map((n) => (
                <option key={n} value={n}>
                  {n} comenzi
                </option>
              ))}
            </select>
          </label>
          <label>
            Meniu lateral
            <select
              value={prefs.menu}
              className={field}
              onChange={(e) => change({ menu: e.target.value as AdminPreferences["menu"] })}
            >
              <option value="standard">Standard</option>
              <option value="active">Doar grupul activ</option>
              <option value="expanded">Toate deschise</option>
            </select>
          </label>
          <label>
            Actualizare notificări
            <select
              className={field}
              value={prefs.notifications}
              onChange={(e) =>
                change({
                  notifications: Number(e.target.value) as AdminPreferences["notifications"],
                })
              }
            >
              <option value={30}>30 secunde</option>
              <option value={60}>1 minut</option>
              <option value={120}>2 minute</option>
            </select>
          </label>
        </div>
        <label className="flex min-h-10 items-center gap-3 text-sm text-slate-200">
          <input
            type="checkbox"
            checked={prefs.sound}
            onChange={(e) => change({ sound: e.target.checked })}
          />
          Sunet la notificări noi
        </label>
        {notice && (
          <p role="status" className="text-xs text-slate-200">
            {notice}
          </p>
        )}
      </section>
    </>
  );
}
