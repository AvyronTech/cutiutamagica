import { useId, useState, type FormEvent } from "react";
import { Plus, Save, X } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { saveDirectoryEntry } from "@/lib/supply-partners.functions";
import {
  partnerSchema,
  stages,
  productUnits,
  currencies,
  rateUnits,
  transportModes,
  newOffer,
  newRoute,
  type PartnerInput,
  type Partner,
  type Freight,
  type Quote,
} from "@/lib/supply-partners";

const control =
  "mt-1 block min-h-10 w-full min-w-0 rounded-lg border border-slate-600/90 bg-[#091425] px-3 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-cyan-300 focus:ring-2 focus:ring-cyan-300/15";
const add =
  "inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-600 px-3 text-xs font-medium text-slate-100 hover:border-cyan-200 disabled:opacity-50";
const grid = "grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3";
type FieldProps = {
  label: string;
  value: string;
  set: (value: string) => void;
  hint?: string;
  required?: boolean;
  max?: number;
  type?: "email" | "tel" | "url" | "text";
  numeric?: "decimal" | "numeric";
  wide?: boolean;
  suggestions?: string[];
};
function Field({
  label,
  value,
  set,
  hint,
  required,
  max = 160,
  type = "text",
  numeric,
  wide,
  suggestions,
}: FieldProps) {
  const listId = useId();
  return (
    <label
      className={`block min-w-0 text-xs font-medium text-slate-300 ${wide ? "col-span-full" : ""}`}
    >
      {label}
      {required ? " *" : ""}
      <input
        className={control}
        value={value}
        onChange={(e) => set(e.target.value)}
        placeholder={hint}
        required={required}
        maxLength={max}
        inputMode={numeric}
        type={type}
        list={suggestions ? listId : undefined}
      />
      {suggestions && (
        <datalist id={listId}>
          {suggestions.map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
      )}
    </label>
  );
}
function Choice<T extends string>({
  label,
  value,
  set,
  options,
}: {
  label: string;
  value: T;
  set: (v: T) => void;
  options: readonly T[];
}) {
  return (
    <label className="block min-w-0 text-xs font-medium text-slate-300">
      {label}
      <select className={control} value={value} onChange={(e) => set(e.target.value as T)}>
        {options.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
}
function Line({
  title,
  remove,
  children,
}: {
  title: string;
  remove: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-700 bg-slate-900/60 p-3">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h5 className="text-sm font-semibold text-slate-200">{title}</h5>
        <button
          type="button"
          className="inline-flex min-h-9 items-center gap-1 text-xs text-rose-200"
          aria-label={"Elimină " + title.toLowerCase()}
          onClick={remove}
        >
          <X className="size-4" />
          Elimină
        </button>
      </div>
      <div className={grid}>{children}</div>
    </div>
  );
}
function ProductFields({ value: v, change }: { value: Quote; change: (item: Quote) => void }) {
  const set = (key: keyof Quote) => (value: string) => change({ ...v, [key]: value });
  return (
    <>
      <Field
        label="Produs sau categorie"
        value={v.name}
        set={set("name")}
        required
        hint="Mecanisme muzicale"
      />
      <Field
        label="Cantitate oferită"
        value={v.quantity}
        set={set("quantity")}
        numeric="numeric"
        max={9}
      />
      <Choice label="Unitate" value={v.unit} set={set("unit")} options={productUnits} />
      <Field
        label="Comandă minimă"
        value={v.minimum}
        set={set("minimum")}
        numeric="numeric"
        max={9}
      />
      <Field
        label="Preț unitar"
        value={v.price}
        set={set("price")}
        numeric="decimal"
        hint="De confirmat"
        max={15}
      />
      <Choice label="Monedă produs" value={v.currency} set={set("currency")} options={currencies} />
      <Field
        label="Detalii ofertă"
        value={v.notes}
        set={set("notes")}
        max={350}
        wide
        hint="Material, variante, termen de producție, valabilitatea prețului"
      />
    </>
  );
}
function RouteFields({ value: v, change }: { value: Freight; change: (item: Freight) => void }) {
  const set = (key: keyof Freight) => (value: string) => change({ ...v, [key]: value });
  return (
    <>
      <Choice label="Mod de transport" value={v.mode} set={set("mode")} options={transportModes} />
      <Field label="Plecare" value={v.origin} set={set("origin")} max={100} />
      <Field label="Destinație" value={v.destination} set={set("destination")} max={100} />
      <Field
        label="Cost transport"
        value={v.cost}
        set={set("cost")}
        numeric="decimal"
        hint="De confirmat"
        max={15}
      />
      <Choice
        label="Monedă transport"
        value={v.currency}
        set={set("currency")}
        options={currencies}
      />
      <Choice label="Tarif pe" value={v.basis} set={set("basis")} options={rateUnits} />
      <Field
        label="Durată estimată"
        value={v.duration}
        set={set("duration")}
        max={80}
        hint="7–12 zile"
      />
      <Field
        label="Condiții de livrare"
        value={v.terms}
        set={set("terms")}
        max={120}
        hint="EXW, FOB, DDP…"
      />
      <Field
        label="Servicii și limite"
        value={v.notes}
        set={set("notes")}
        max={350}
        hint="Consolidare, vamă, prag de greutate"
      />
    </>
  );
}
export function SupplyPartnerForm({
  initial,
  close,
}: {
  initial: PartnerInput;
  close: (saved?: Partner) => void;
}) {
  const [p, update] = useState(initial.profile);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const save = useServerFn(saveDirectoryEntry);
  const cache = useQueryClient();
  const freight = initial.kind === "freight";
  const set = (key: keyof Omit<typeof p, "offers" | "routes">) => (value: string) =>
    update((prev) => ({ ...prev, [key]: value }));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const parsed = partnerSchema.safeParse({
      id: initial.id,
      kind: initial.kind,
      version: initial.version,
      profile: { ...p, email: p.email.trim(), url: p.url.trim() },
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const index = issue.path[2];
      const prefix =
        typeof index === "number"
          ? (issue.path[1] === "routes" ? "Transport " : "Produs ") + (index + 1) + " · "
          : "";
      setError(prefix + issue.message);
      return;
    }
    setError("");
    setPending(true);
    try {
      const result = await save({ data: parsed.data });
      const queryKey = ["admin", "supply-directory"];
      if (result.conflict) {
        setError(
          "Fișa a fost modificată între timp. Copiază schimbările tale și redeschide fișa înainte de a salva.",
        );
        await cache.invalidateQueries({ queryKey });
        return;
      }
      await cache.cancelQueries({ queryKey });
      const saved = result.partner;
      cache.setQueryData<Partner[]>(queryKey, (rows) => [
        saved,
        ...(rows ?? []).filter((row) => row.id !== saved.id),
      ]);
      void cache.invalidateQueries({ queryKey });
      close(saved);
    } catch {
      setError(
        "Fișa nu a putut fi salvată. Verifică sesiunea și conexiunea, apoi încearcă din nou.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <form
      onSubmit={submit}
      autoComplete="off"
      className="min-w-0 space-y-4 rounded-xl border border-cyan-300/20 bg-[#101c2e] p-3 sm:p-5"
    >
      <fieldset disabled={pending} className="min-w-0 space-y-4">
        <legend className="mb-3 text-base font-semibold text-white">
          {initial.version
            ? "Editează fișa"
            : freight
              ? "Partener nou de transport"
              : "Furnizor nou"}
        </legend>
        <div className={grid}>
          <Field label="Denumire firmă" value={p.name} set={set("name")} required />
          <Field
            label={freight ? "Tip partener" : "Tip furnizor"}
            value={p.type}
            set={set("type")}
            suggestions={
              freight
                ? [
                    "Casă de expediții",
                    "Transportator",
                    "Curier",
                    "Agent logistic",
                    "Consolidator",
                    "Comisionar vamal",
                  ]
                : [
                    "Producător",
                    "Distribuitor",
                    "Angrosist",
                    "Agent de achiziții",
                    "Atelier",
                    "Furnizor de ambalaje",
                    "Furnizor de componente",
                  ]
            }
            max={90}
            hint={freight ? "Curier, agent logistic…" : "Producător, distribuitor…"}
          />
          <Choice label="Stadiu" value={p.stage} set={set("stage")} options={stages} />
          <Field
            label="Platformă sau sursă"
            value={p.source}
            set={set("source")}
            suggestions={[
              "Alibaba",
              "1688",
              "Made-in-China",
              "Global Sources",
              "Site propriu",
              "Recomandare",
              "Târg comercial",
            ]}
            max={90}
            hint="Alibaba, site propriu…"
          />
          <Field label="Oraș și țară" value={p.location} set={set("location")} />
          <Field
            label="Link către profil"
            value={p.url}
            set={set("url")}
            type="url"
            max={600}
            hint="https://…"
          />
        </div>
        <h4 className="border-t border-slate-700 pt-4 text-sm font-semibold text-white">
          Date de contact
        </h4>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Persoană de contact" value={p.contact} set={set("contact")} />
          <Field label="Telefon" value={p.phone} set={set("phone")} type="tel" max={60} />
          <Field label="E-mail" value={p.email} set={set("email")} type="email" max={254} />
          <Field
            label="WeChat, WhatsApp sau alt canal"
            value={p.messenger}
            set={set("messenger")}
          />
        </div>
        {!freight && (
          <section className="space-y-3 border-t border-slate-700 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-white">
                Produse și prețuri · {p.offers.length}
              </h4>
              <button
                type="button"
                className={add}
                disabled={p.offers.length >= 50}
                onClick={() => update({ ...p, offers: [...p.offers, newOffer()] })}
              >
                <Plus className="size-4" />
                Adaugă produs
              </button>
            </div>
            {p.offers.map((v, i) => (
              <Line
                key={i}
                title={"Produs " + (i + 1)}
                remove={() => update({ ...p, offers: p.offers.filter((_, j) => i !== j) })}
              >
                <ProductFields
                  value={v}
                  change={(item) =>
                    update({ ...p, offers: p.offers.map((entry, j) => (i === j ? item : entry)) })
                  }
                />
              </Line>
            ))}
          </section>
        )}
        <section className="space-y-3 border-t border-slate-700 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-white">
              Opțiuni de transport · {p.routes.length}
            </h4>
            <button
              type="button"
              className={add}
              disabled={p.routes.length >= 30}
              onClick={() => update({ ...p, routes: [...p.routes, newRoute()] })}
            >
              <Plus className="size-4" />
              Adaugă transport
            </button>
          </div>
          {p.routes.map((v, i) => (
            <Line
              key={i}
              title={"Transport " + (i + 1)}
              remove={() => update({ ...p, routes: p.routes.filter((_, j) => i !== j) })}
            >
              <RouteFields
                value={v}
                change={(item) =>
                  update({ ...p, routes: p.routes.map((entry, j) => (i === j ? item : entry)) })
                }
              />
            </Line>
          ))}
        </section>
        <label className="block text-xs text-slate-300">
          Observații interne
          <textarea
            className={control}
            rows={2}
            maxLength={1600}
            placeholder="Condiții de plată, mostre, ce urmează de negociat…"
            value={p.notes}
            onChange={(e) => set("notes")(e.target.value)}
          />
        </label>
        <p className="text-xs text-slate-400">
          Lasă necompletate prețurile neconfirmate. Folosește 0 doar pentru un cost confirmat de
          zero.
        </p>
        {error && (
          <p role="alert" className="text-sm text-rose-200">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-cyan-200 px-4 text-sm font-semibold text-slate-950 disabled:opacity-60"
          >
            <Save className="size-4" />
            {pending ? "Se salvează…" : "Salvează fișa"}
          </button>
          <button type="button" className={add} onClick={() => close()}>
            Renunță
          </button>
        </div>
      </fieldset>
    </form>
  );
}
