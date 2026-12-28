import { useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, CheckCircle2, Loader2, MapPin, Save, Truck } from "lucide-react";
import { toast } from "sonner";
import { getCommerceOperations, saveShippingPolicy } from "@/lib/admin.functions";
import { CredentialPanel } from "@/admin/pages/GrowthSettings";
import { ProviderSetupGuide } from "@/admin/pages/ProviderSetupGuide";
import ShippingInsightsPanel from "@/admin/pages/ShippingInsightsPanel";
import ShippingCostLedger from "./ShippingCostLedger";
import CourierActivity from "@/admin/pages/CourierActivity";
import { CarrierMark } from "@/admin/CarrierMark";
import { SAMEDAY_EAWB_URL } from "@/lib/sameday-eawb";

const inputClass =
  "w-full rounded-lg border border-[#334155] bg-[#0b1526] px-3 py-2.5 text-sm text-slate-100 focus:border-cyan-400/60 focus:outline-none";

export default function Shipping() {
  const settings = useRef<HTMLDetailsElement>(null);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  return (
    <div className="space-y-3 md:space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold text-white sm:text-2xl">Livrare</h1>
        <button
          type="button"
          className="inline-flex min-h-9 items-center rounded-lg border border-white/15 px-3 text-xs font-medium text-cyan-200 hover:border-cyan-300/40"
          onClick={() => {
            if (settings.current) {
              settings.current.open = true;
              settings.current.scrollIntoView({ block: "start" });
            }
          }}
        >
          Configurări de livrare
        </button>
      </div>
      <CourierActivity />
      <ShippingCostLedger />
      <ShippingInsightsPanel />
      <details
        id="configurari-livrare"
        ref={settings}
        onToggle={(event) => {
          if (event.currentTarget.open) setSettingsLoaded(true);
        }}
        className="glass-card scroll-mt-3 rounded-xl p-3 sm:p-4"
      >
        <summary className="cursor-pointer rounded text-sm font-semibold text-white">
          Configurări de livrare
        </summary>
        {settingsLoaded && (
          <div className="mt-3">
            <ShippingSettings />
          </div>
        )}
      </details>
    </div>
  );
}

function ShippingSettings() {
  const client = useQueryClient();
  const load = useServerFn(getCommerceOperations);
  const save = useServerFn(saveShippingPolicy);
  const query = useQuery({
    queryKey: ["admin", "commerce-operations"],
    queryFn: () => load(),
    staleTime: 15_000,
  });
  const mutation = useMutation({
    mutationFn: (data: Parameters<typeof save>[0]) => save(data),
    onSuccess: () => {
      toast.success("Politica de transport a fost salvată");
      client.invalidateQueries({ queryKey: ["admin", "commerce-operations"] });
      client.invalidateQueries({ queryKey: ["admin", "integrations"] });
      client.invalidateQueries({ queryKey: ["commerce", "settings-preview"] });
    },
    onError: (error) =>
      toast.error("Configurația nu a fost salvată", { description: error.message }),
  });
  if (query.isError)
    return (
      <p role="alert">
        Livrările nu au putut fi încărcate.{" "}
        <button onClick={() => query.refetch()}>Reîncearcă</button>
      </p>
    );
  if (query.isLoading || !query.data)
    return <Loader2 className="h-6 w-6 animate-spin text-cyan-300" />;
  const policy = query.data.shippingPolicy;
  const smartship = query.data.providers.find(
    (provider) => provider.provider === "smartship" && provider.environment === "production",
  );

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const amount = (name: string) => {
      const value = String(form.get(name) ?? "").trim();
      return value ? Number(value) : null;
    };
    mutation.mutate({
      data: {
        defaultWeightG: Number(form.get("defaultWeightG")),
        defaultLengthCm: Number(form.get("defaultLengthCm")),
        defaultWidthCm: Number(form.get("defaultWidthCm")),
        defaultHeightCm: Number(form.get("defaultHeightCm")),
        allowedCountries: String(form.get("allowedCountries") || "RO"),
        internationalReady: form.get("internationalReady") === "on",
        standardPrice: amount("standardPrice"),
        lockerPrice: amount("lockerPrice"),
        freeOver: amount("freeOver"),
        easyboxEnabled: form.get("easyboxEnabled") === "on",
        useLiveQuotes: form.get("useLiveQuotes") === "on",
        markVerified: form.get("markVerified") === "on",
        senderName: String(form.get("senderName") ?? ""),
        senderAddress: String(form.get("senderAddress") ?? ""),
        senderEmail: String(form.get("senderEmail") ?? ""),
        senderPhone: String(form.get("senderPhone") ?? ""),
        senderCityId: amount("senderCityId"),
        senderSector: Number(form.get("senderSector") || 0),
      },
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-white/10 bg-[#0d1727] p-2.5">
        <CarrierMark name="SAMEDAY Easybox" />
        <p className="min-w-0 flex-1 text-xs text-slate-300">
          SAMEDAY eAWB ·{" "}
          {policy.easyboxEnabled
            ? "Easybox disponibil în politica magazinului"
            : "Easybox dezactivat în politica magazinului"}
        </p>
        <a
          href={SAMEDAY_EAWB_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-9 items-center rounded-lg border border-white/15 px-3 text-xs font-medium text-cyan-200"
        >
          Portalul SAMEDAY
        </a>
      </div>
      <CredentialPanel providers={["smartship", "smartship_cod_iban"]} />
      <ProviderSetupGuide provider="smartship" />
      <div
        className={`flex gap-3 rounded-lg border p-4 text-sm ${smartship?.secretConfigured ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100" : "border-amber-400/30 bg-amber-400/10 text-amber-100"}`}
      >
        {smartship?.secretConfigured ? (
          <CheckCircle2 className="h-5 w-5 shrink-0" />
        ) : (
          <AlertTriangle className="h-5 w-5 shrink-0" />
        )}
        <span>
          {smartship?.secretConfigured
            ? "Cheia SmartShip este configurată în Worker."
            : "Secretul SMARTSHIP_API_KEY lipsește. Cotațiile live și AWB-urile rămân dezactivate."}
        </span>
      </div>
      <div className="grid gap-3 xl:grid-cols-[1fr_.8fr]">
        <form
          onSubmit={submit}
          className="rounded-lg border border-[#28364d] bg-[#111c2e] p-3 sm:p-4"
        >
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Truck className="h-4 w-4 text-cyan-300" /> Politica România
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Field label="Curier la adresă · tarif de rezervă (RON)">
              <input
                name="standardPrice"
                type="number"
                min="0"
                step="0.01"
                defaultValue={
                  policy.standardPriceBani == null ? "" : policy.standardPriceBani / 100
                }
                className={inputClass}
              />
            </Field>
            <Field label="Easybox · tariful magazinului (RON)">
              <input
                name="lockerPrice"
                type="number"
                min="0"
                step="0.01"
                defaultValue={policy.lockerPriceBani == null ? "" : policy.lockerPriceBani / 100}
                className={inputClass}
              />
            </Field>
            <Field label="Gratuit de la (RON)">
              <input
                name="freeOver"
                type="number"
                min="0"
                step="0.01"
                defaultValue={policy.freeOverBani == null ? "" : policy.freeOverBani / 100}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="mt-5 space-y-3 text-xs text-slate-300">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Greutate implicită (g)">
                <input
                  name="defaultWeightG"
                  type="number"
                  min="100"
                  max="10000"
                  required
                  defaultValue={policy.defaultWeightG}
                  className={inputClass}
                />
              </Field>
              {(
                [
                  ["defaultLengthCm", "Lungime (cm)"],
                  ["defaultWidthCm", "Lățime (cm)"],
                  ["defaultHeightCm", "Înălțime (cm)"],
                ] as const
              ).map(([name, label]) => (
                <Field key={name} label={label}>
                  <input
                    name={name}
                    type="number"
                    min="1"
                    max="500"
                    required
                    defaultValue={policy[name]}
                    className={inputClass}
                  />
                </Field>
              ))}
              <Field label="Țări pregătite (coduri ISO, separate prin virgulă)">
                <input
                  name="allowedCountries"
                  defaultValue={policy.allowedCountries.join(", ")}
                  className={inputClass}
                />
              </Field>
            </div>
            <div className="border-t border-[#28364d] pt-4">
              <h3 className="mb-3 text-sm font-semibold text-white">Expeditor SmartShip</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Nume / firmă expeditor">
                  <input
                    name="senderName"
                    defaultValue={policy.senderName}
                    className={inputClass}
                  />
                </Field>
                <Field label="E-mail expeditor">
                  <input
                    name="senderEmail"
                    type="email"
                    defaultValue={policy.senderEmail}
                    className={inputClass}
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Field label="Adresă completă de ridicare">
                    <input
                      name="senderAddress"
                      defaultValue={policy.senderAddress}
                      className={inputClass}
                    />
                  </Field>
                </div>
                <Field label="Telefon românesc (10 cifre)">
                  <input
                    name="senderPhone"
                    inputMode="tel"
                    defaultValue={policy.senderPhone}
                    placeholder="07xxxxxxxx"
                    className={inputClass}
                  />
                </Field>
                <Field label="ID localitate SmartShip">
                  <input
                    name="senderCityId"
                    type="number"
                    min="1"
                    defaultValue={policy.senderCityId ?? ""}
                    className={inputClass}
                  />
                </Field>
                <Field label="Sector București (0 în afara Bucureștiului)">
                  <input
                    name="senderSector"
                    type="number"
                    min="0"
                    max="6"
                    defaultValue={policy.senderSector}
                    className={inputClass}
                  />
                </Field>
                <ReadOnlyField label="Țară" value={policy.senderCountryCode} />
              </div>
              <p className="mt-3 text-[11px] leading-5 text-slate-500">
                ID-ul localității provine din nomenclatorul SmartShip. Datele sunt folosite numai
                server-side pentru cotații și AWB; cheia API rămâne criptată separat.
              </p>
            </div>
            <Check name="internationalReady" defaultChecked={policy.internationalReady}>
              Pregătește livrări internaționale; tarifele și checkout-ul extern necesită validare
              separată
            </Check>
            <Check name="easyboxEnabled" defaultChecked={policy.easyboxEnabled}>
              Permite alegerea Easybox în checkout
            </Check>
            <Check
              name="useLiveQuotes"
              defaultChecked={policy.useLiveQuotes}
              disabled={!smartship?.secretConfigured}
            >
              Afișează cotații SmartShip live pentru livrarea la adresă
            </Check>
            <p className="text-xs leading-5 text-slate-400">
              La adresă, tariful de rezervă se aplică dacă ofertele SmartShip nu pot fi calculate.
              Pentru Easybox se aplică tariful magazinului și pragul de transport gratuit.
            </p>
            <Check name="markVerified" defaultChecked={policy.validationStatus === "verified"}>
              Confirm că prețurile, pragul și contractul au fost verificate
            </Check>
          </div>
          <button
            disabled={mutation.isPending}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-cyan-300 px-4 py-2.5 text-sm font-semibold text-[#07111f] disabled:opacity-50"
          >
            <Save className="h-4 w-4" /> Salvează politica
          </button>
        </form>
        <section className="rounded-lg border border-[#28364d] bg-[#111c2e] p-3 sm:p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <MapPin className="h-4 w-4 text-cyan-300" /> Flux operațional
          </h2>
          <ol className="mt-4 space-y-3 text-xs leading-5 text-slate-400">
            <li>1. Normalizează județul, localitatea, codul poștal și greutatea produselor.</li>
            <li>
              {policy.useLiveQuotes
                ? "2. Cere cotația SmartShip înainte de selectarea serviciului."
                : "2. Afișează tariful fix clientului și verifică ofertele live în administrare la emiterea AWB."}
            </li>
            <li>
              3. În SAMEDAY eAWB păstrează destinația din comandă. Numai ruta easybox → easybox
              poate folosi un loc din pachet. Dacă intervine curierul, verifică tariful separat.
            </li>
            <li>
              4. Verifică plata confirmată sau suma de ramburs înainte de emitere. Salvează în
              Comenzi AWB-ul emis în SAMEDAY eAWB.
            </li>
            <li>
              5. Dacă răspunsul este incert, verifică AWB după numărul comenzii înainte de orice
              reemitere.
            </li>
          </ol>
          <Link
            to="/admin/orders"
            className="mt-5 inline-flex min-h-10 items-center rounded-lg border border-cyan-300/40 px-4 text-xs font-semibold text-cyan-200"
          >
            Deschide comenzile și AWB-urile
          </Link>
          <p className="mt-5 rounded-lg border border-amber-400/20 bg-amber-400/5 p-3 text-xs leading-5 text-amber-200">
            Până la completarea contractului, adreselor de expediere și zonelor active, politica
            poate fi salvată ca neverificată; checkout-ul va cere confirmare manuală și nu va încasa
            online un total incomplet.
          </p>
        </section>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="space-y-1.5 text-xs text-slate-400">
      <span>{label}</span>
      {children}
    </label>
  );
}
function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1.5 text-xs text-slate-400">
      <span>{label}</span>
      <p className={`${inputClass} text-slate-400`}>{value}</p>
    </div>
  );
}
function Check({
  name,
  defaultChecked,
  disabled,
  children,
}: {
  name: string;
  defaultChecked: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className={`flex items-start gap-2 ${disabled ? "opacity-50" : ""}`}>
      <input
        name={name}
        type="checkbox"
        defaultChecked={defaultChecked}
        disabled={disabled}
        className="mt-0.5"
      />
      <span>{children}</span>
    </label>
  );
}
