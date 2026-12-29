import { useState } from "react";
import { Pencil, Plus, CalendarDays, Tags, X } from "lucide-react";
import { bundleRule, bundleState, unitForRule, type BundleRule } from "@/lib/bundle-offers";
import { MAX_ITEM_QUANTITY } from "@/lib/pricing";
import { magicBundlePrice } from "@/lib/magic-cart";

type Model = { slug: string; name: string; price: number };
type Props = {
  rules: BundleRule[];
  models: Model[];
  version: number;
  today: string;
  canEdit: boolean;
  save: (data: { version: number; rule: BundleRule }) => Promise<void>;
};
const currency = new Intl.NumberFormat("ro-RO", { style: "currency", currency: "RON" });
const money = (n: number) => currency.format(n / 100);
function focusEditor(el: HTMLFormElement | null) {
  if (el) {
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "nearest" });
  }
}
const field =
  "mt-1.5 block min-w-0 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 h-11 text-sm text-white [color-scheme:dark] focus:border-cyan-300";
const primary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-cyan-200 px-4 text-sm font-semibold text-slate-950 disabled:opacity-50 hover:bg-cyan-100";
const secondary =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3 text-sm text-cyan-100 hover:bg-white/10 disabled:opacity-50";
const day = (v: string | null) => v?.split("-").reverse().join(".");
function summary(r: BundleRule) {
  return r.type === "percent"
    ? "−" + r.value + "%"
    : (r.type === "fixed" ? "−" : "") + money(r.value);
}
const scope = (r: BundleRule) => (r.id === "duo" ? "Exact 2 buc." : "De la " + r.min + " buc.");

export default function BundleOffers({ rules, models, today, version, canEdit, save }: Props) {
  const [edit, setEdit] = useState<{ rule: BundleRule; version: number; amount: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sample, setSample] = useState("");
  const [notice, setNotice] = useState("");
  function open(rule: BundleRule) {
    setEdit({
      rule,
      version,
      amount: String(rule.type === "percent" ? rule.value : rule.value / 100),
    });
    setError("");
    setNotice("");
    setSample("");
  }
  const patch = (changes: Partial<BundleRule>) =>
    setEdit(
      (old) =>
        old && {
          ...old,
          rule: { ...old.rule, ...changes },
          amount: changes.type && changes.type !== old.rule.type ? "" : old.amount,
        },
    );
  const r = edit?.rule;
  const draft =
    r && edit
      ? {
          ...r,
          value: Math.round(
            Number(edit.amount.replace(",", ".")) * (r.type === "percent" ? 1 : 100),
          ),
        }
      : null;
  const valid = draft && bundleRule.safeParse(draft);
  const example = models.find((m) => m.slug === (r?.product || sample)) ?? models[0];
  const preview = valid?.success && example ? unitForRule(example.price, valid.data) : null;
  const usable = (m: Model) => valid?.success && unitForRule(m.price, valid.data) < m.price;
  const affected = models.filter((m) => (!r?.product || m.slug === r.product) && usable(m));
  const at = r?.start && r.start > today ? r.start : today;
  const competing =
    example && draft
      ? magicBundlePrice(
          example.price,
          draft.min,
          null,
          true,
          rules.filter((o) => o.id !== draft.id && bundleState(o, at) === "Activă"),
          example.slug,
        )
      : null;
  const warning =
    edit &&
    (edit.version !== version
      ? "Ofertele s-au schimbat. Închide editorul și redeschide oferta pentru a vedea ultima versiune."
      : !r?.name.trim()
        ? "Introdu numele vizibil în coș."
        : !new RegExp(r.type === "percent" ? "^[0-9]{1,2}$" : "^[0-9]+([.,][0-9]{1,2})?$").test(
              edit.amount,
            ) || !draft?.value
          ? r.type === "percent"
            ? "Alege un procent întreg între 1 și 99."
            : "Introdu o sumă pozitivă, cu cel mult două zecimale."
          : !valid?.success
            ? "Verifică numele, valoarea și ordinea datelor."
            : rules.some(
                  (o) =>
                    o.id !== r.id &&
                    o.name.toLocaleLowerCase("ro") === r.name.trim().toLocaleLowerCase("ro"),
                )
              ? "Alege un nume distinct."
              : r.enabled && !affected.length
                ? "Niciun model eligibil. Prețul final trebuie să fie pozitiv și mai mic decât cel curent."
                : "");
  return (
    <section className="space-y-3" aria-label="Pachete în coș">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-semibold text-white">
            <Tags size={18} className="text-cyan-200" />
            Oferte în coș
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            Se aplică cel mai mic preț eligibil pe model. Ofertele de aici nu se cumulează între
            ele.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            className={primary}
            disabled={!!edit}
            onClick={() =>
              open({
                id: crypto.randomUUID(),
                min: 2,
                name: "",
                type: "percent",
                value: 10,
                enabled: false,
                product: null,
                start: null,
                end: null,
              })
            }
          >
            <Plus size={16} />
            Adaugă ofertă
          </button>
        )}
      </div>
      {notice && (
        <p role="status" className="text-sm text-emerald-200">
          {notice}
        </p>
      )}
      {canEdit && edit && r && (
        <form
          ref={focusEditor}
          tabIndex={-1}
          aria-label="Configurarea ofertei"
          className="scroll-mt-3 outline-none min-w-0 space-y-4 rounded-2xl border border-cyan-200/30 bg-slate-900 p-4 text-sm sm:p-5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!valid?.success || warning || busy) return;
            setBusy(true);
            setError("");
            try {
              await save({ version: edit.version, rule: valid.data });
              setEdit(null);
              setNotice(
                "Oferta „" +
                  valid.data.name +
                  "” a fost salvată · " +
                  bundleState(valid.data, today),
              );
            } catch (err) {
              setError(
                err instanceof Error
                  ? err.message
                  : "Salvarea a eșuat. Conținutul editat a fost păstrat.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-white">
              {rules.some((o) => o.id === r.id) ? "Editează oferta" : "Ofertă nouă"}
            </h3>
            <button
              type="button"
              aria-label="Închide fără salvare"
              className={secondary}
              disabled={busy}
              onClick={() => setEdit(null)}
            >
              <X size={18} />
            </button>
          </div>
          <fieldset
            disabled={busy}
            className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3 [&>label]:min-w-0"
          >
            <label>
              Nume afișat în coș
              <input
                className={field}
                required
                maxLength={56}
                placeholder="Ex. Cadou în doi"
                value={r.name}
                onChange={(e) => patch({ name: e.target.value })}
              />
            </label>
            <label>
              Modele eligibile
              <select
                className={field}
                value={r.product ?? ""}
                onChange={(e) => patch({ product: e.target.value || null })}
              >
                <option value="">Toate modelele standard</option>
                {models.map((m) => (
                  <option key={m.slug} value={m.slug}>
                    {m.name}
                  </option>
                ))}
                {r.product && !models.some((m) => m.slug === r.product) && (
                  <option value={r.product}>Model retras</option>
                )}
              </select>
            </label>
            <label>
              Cantitate pe model
              <select
                className={field}
                disabled={["duo", "trio"].includes(r.id)}
                value={r.min}
                onChange={(e) => patch({ min: Number(e.target.value) })}
              >
                {["duo", "trio"].includes(r.id) ? (
                  <option value={r.min}>{scope(r)}</option>
                ) : (
                  Array.from({ length: MAX_ITEM_QUANTITY }, (_, i) => (
                    <option key={i} value={i + 1}>
                      {scope({ ...r, min: i + 1 })}
                    </option>
                  ))
                )}
              </select>
            </label>
            <label>
              Tip de ofertă
              <select
                className={field}
                value={r.type}
                onChange={(e) => patch({ type: e.target.value as BundleRule["type"] })}
              >
                <option value="percent">Reducere procentuală</option>
                <option value="fixed">Reducere în lei pe bucată</option>
                <option value="unit">Preț fix pe bucată</option>
              </select>
            </label>
            <label>
              {r.type === "percent"
                ? "Reducere (%)"
                : r.type === "fixed"
                  ? "Reducere (lei / buc.)"
                  : "Preț final (lei / buc.)"}
              <input
                className={field}
                inputMode="decimal"
                maxLength={10}
                value={edit.amount}
                onChange={(e) => setEdit({ ...edit, amount: e.target.value })}
                required
              />
            </label>
            <label className="flex min-h-11 items-center gap-2 self-end rounded-lg border border-slate-700 px-3">
              <input
                type="checkbox"
                aria-label="Activează oferta"
                className="size-4 accent-cyan-300"
                checked={r.enabled}
                onChange={(e) => patch({ enabled: e.target.checked })}
              />
              Activează oferta
            </label>
            <label>
              Începe la
              <input
                type="date"
                className={field}
                value={r.start ?? ""}
                onChange={(e) => patch({ start: e.target.value || null })}
              />
            </label>
            <label>
              Se încheie la (inclusiv)
              <input
                type="date"
                className={field}
                value={r.end ?? ""}
                onChange={(e) => patch({ end: e.target.value || null })}
              />
            </label>
            <p className="self-end text-xs leading-5 text-slate-400">
              Datele sunt opționale. Perioada se calculează după ora Bucureștiului.
            </p>
          </fieldset>
          <div className="grid min-w-0 gap-3 rounded-xl bg-cyan-300/5 p-3 sm:grid-cols-2">
            <label className="min-w-0">
              Simulare la {r.min} buc. ·{" "}
              {affected.length === 1 ? "1 model eligibil" : affected.length + " modele eligibile"}
              <select
                className={field}
                disabled={!!r.product}
                value={example?.slug ?? ""}
                onChange={(e) => setSample(e.target.value)}
              >
                {models.map((m) => (
                  <option key={m.slug} value={m.slug}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
            <div aria-live="polite" className="self-center text-sm text-cyan-100">
              {example && preview !== null && preview < example.price ? (
                <>
                  <strong className="block text-lg">{money(preview * r.min)} în total</strong>
                  {money(preview)} / buc. · economie de {money((example.price - preview) * r.min)}
                  {competing && competing.unitBani < preview && (
                    <p className="text-amber-200">
                      La acest prag, {competing.bundleName} oferă un preț mai bun la {day(at)}.
                    </p>
                  )}
                </>
              ) : (
                "Oferta nu reduce prețul acestui model."
              )}
            </div>
          </div>
          {warning && (
            <p role="status" className="text-amber-200">
              {warning}
            </p>
          )}
          {error && (
            <p role="alert" className="text-rose-200">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-end gap-3">
            <span className="mr-auto text-xs text-slate-300">
              După salvare · {bundleState(r, today)}
            </span>
            <button
              type="button"
              disabled={busy}
              className={secondary}
              onClick={() => setEdit(null)}
            >
              Renunță
            </button>
            <button type="submit" className={primary} disabled={!!warning || busy}>
              {busy ? "Se salvează…" : "Salvează oferta"}
            </button>
          </div>
        </form>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {rules.map((o) => {
          const state = bundleState(o, today);
          return (
            <article
              key={o.id}
              className="flex min-w-0 flex-col gap-2 rounded-2xl border border-white/10 bg-slate-900/80 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="break-words font-semibold text-white [overflow-wrap:anywhere]">
                  {o.name}
                </h3>
                <span
                  className={
                    "rounded-full px-2.5 py-1 text-xs " +
                    (state === "Activă"
                      ? "bg-emerald-400/10 text-emerald-200"
                      : state === "Programată"
                        ? "bg-sky-400/10 text-sky-200"
                        : "bg-slate-800 text-slate-300")
                  }
                >
                  {state}
                </span>
              </div>
              <p className="flex flex-wrap items-center gap-2 text-sm">
                <strong
                  className={
                    o.id === "trio" ? "text-2xl text-violet-200" : "text-2xl text-cyan-200"
                  }
                >
                  {summary(o)}
                </strong>
                {o.type === "unit" ? "preț fix" : "reducere"} / buc.
              </p>
              <p className="text-sm text-slate-300">
                {scope(o)} ·{" "}
                {o.product
                  ? (models.find((m) => m.slug === o.product)?.name ?? "Model retras")
                  : "Orice model standard"}
              </p>
              <footer className="mt-auto flex flex-wrap items-center justify-between gap-1 border-t border-white/10 pt-2">
                <span className="flex items-center gap-2 text-xs text-slate-400">
                  <CalendarDays size={14} />
                  {o.start || o.end
                    ? (day(o.start) ?? "Fără început") + " – " + (day(o.end) ?? "Fără termen")
                    : "Fără limită de timp"}
                </span>
                {canEdit && (
                  <button
                    type="button"
                    aria-label={"Editează " + o.name}
                    disabled={!!edit}
                    className={secondary}
                    onClick={() => open(o)}
                  >
                    <Pencil size={14} />
                    Editează
                  </button>
                )}
              </footer>
            </article>
          );
        })}
      </div>
    </section>
  );
}
