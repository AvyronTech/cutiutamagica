import { useId, useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Calculator, Check, ChevronDown, Plus, Save, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  estimateOrderCost,
  newDetailedOrderCostPlan,
  detailOrderCostPlan,
  orderPlanUnits,
  orderCostPlanSchema,
  orderPlanCurrencies,
  orderPlanLimits,
  orderPlanNameSchema,
  parseOrderPlanMoney,
  type OrderCostPlan,
  type OrderPlanCurrency,
  type SavedOrderPlan,
} from "@/lib/order-cost-plan";
import {
  getAdminOrderCostPlan,
  getAdminOrderCostPlans,
  saveAdminOrderCostPlan,
} from "@/lib/order-cost-plan.functions";

const fieldStyle =
  "min-h-11 w-full min-w-0 rounded-lg border border-slate-600/90 bg-[#0b1525] px-2.5 text-base text-slate-100 outline-none focus-visible:border-amber-200/75 focus-visible:ring-2 focus-visible:ring-amber-200/35";
const secondaryButton =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[.04] px-2.5 text-xs font-semibold text-slate-100 outline-offset-2 transition hover:border-amber-200/50 focus-visible:outline-2 focus-visible:outline-amber-200 disabled:opacity-45";
const moneyFormatter = (currency: string) =>
  new Intl.NumberFormat("ro-RO", { style: "currency", currency });
const percentFormat = new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 1 });
const showAmount = (value: number | null, format: Intl.NumberFormat) =>
  value == null ? "—" : format.format(value / 100);
const showError = (error: unknown) =>
  error instanceof Error ? error.message : "Operațiunea nu a reușit. Reîncearcă.";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0 space-y-1">
      <span className="block text-xs leading-5 text-slate-300">{label}</span>
      {children}
    </label>
  );
}

function MoneyField({
  label,
  value,
  currency,
  optional,
  onChange,
}: {
  label: string;
  value: number | null;
  currency: string;
  optional?: boolean;
  onChange: (value: number | null) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const number =
    value == null || (!optional && value === 0) ? "" : (value / 100).toString().replace(".", ",");
  return (
    <Field label={label}>
      <span className="relative block">
        <input
          className={`${fieldStyle} pr-12 tabular-nums`}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder={optional ? "—" : "0,00"}
          value={draft ?? number}
          onBlur={() => setDraft(null)}
          onChange={(event) => {
            const next = event.target.value.trim();
            const amount = parseOrderPlanMoney(next);
            if (next !== "" && next !== "." && next !== "," && amount == null) return;
            setDraft(next);
            onChange(amount ?? (optional ? null : 0));
          }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-400"
        >
          {currency}
        </span>
      </span>
    </Field>
  );
}

function QuantityField({
  label,
  value,
  min,
  max,
  sliderMax,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  sliderMax?: number;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div className="min-w-0">
      <Field label={label}>
        <input
          type="text"
          className={`${fieldStyle} tabular-nums`}
          inputMode="numeric"
          autoComplete="off"
          value={draft ?? value}
          onBlur={() => setDraft(null)}
          onChange={(event) => {
            const next = event.target.value.trim();
            if (!/^\d{0,6}$/.test(next) || Number(next) > max) return;
            setDraft(next);
            if (next !== "" && Number(next) >= min) onChange(Number(next));
          }}
        />
      </Field>
      {sliderMax != null && sliderMax > min && (
        <input
          type="range"
          min={min}
          max={sliderMax}
          step={1}
          value={value}
          onChange={(event) => {
            setDraft(null);
            onChange(Number(event.target.value));
          }}
          aria-label={`Ajustează ${label.toLocaleLowerCase("ro-RO")}`}
          className="mt-1 h-7 w-full cursor-pointer accent-amber-200 focus-visible:outline-2 focus-visible:outline-amber-200"
        />
      )}
    </div>
  );
}

function CostGroup({
  title,
  children,
  open,
}: {
  title: string;
  children: ReactNode;
  open?: boolean;
}) {
  return (
    <details open={open} className="group rounded-xl border border-white/10 bg-white/[.03]">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 text-sm font-semibold text-slate-100 outline-offset-2 focus-visible:outline-2 focus-visible:outline-amber-200 [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown
          className="size-4 shrink-0 text-amber-100/80 transition-transform group-open:rotate-180 motion-reduce:transition-none"
          aria-hidden="true"
        />
      </summary>
      <div className="space-y-3 border-t border-white/10 px-3 py-3">{children}</div>
    </details>
  );
}

function PlanEstimate({
  model,
  totals,
}: {
  model: OrderCostPlan;
  totals: ReturnType<typeof estimateOrderCost>;
}) {
  const format = moneyFormatter(model.currency);
  const selected = totals.selected;
  if (!selected) return null;
  const breakdown = [
    { label: "Lot la intrarea în depozit", amount: totals.landed, tone: "bg-amber-200" },
    { label: "Depozitare", amount: totals.storage, tone: "bg-amber-600" },
    { label: "Prelucrare", amount: totals.handling, tone: "bg-emerald-300" },
    { label: "Marketing Ads", amount: totals.ads, tone: "bg-violet-300" },
    { label: "Costuri suplimentare", amount: totals.extras, tone: "bg-sky-300" },
    { label: "Livrare către clienți", amount: selected.delivery, tone: "bg-cyan-400" },
  ];
  return (
    <section
      aria-label="Rezultatul estimat"
      className="min-w-0 space-y-3 rounded-2xl border border-amber-200/20 bg-[radial-gradient(ellipse_at_top_right,rgba(244,206,159,.14),transparent_60%),linear-gradient(145deg,#172237,#0c1728)] p-3.5 sm:p-4 lg:sticky lg:top-0"
    >
      <div>
        <h3 className="text-base font-semibold text-white">Rezultatul estimat</h3>
        <p className="mt-1 break-words text-xs text-amber-100/85">
          {selected.name || "Opțiunea selectată"} · {totals.units} buc. ·{" "}
          {model.orders.toLocaleString("ro-RO")} {model.orders === 1 ? "expediere" : "expedieri"}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-1.5">
        {[
          { label: "Cost total", amount: selected.total },
          { label: "Cost / comandă", amount: selected.costPerOrder },
          { label: "Încasări estimate", amount: selected.revenue },
          { label: "Rezultat brut estimat", amount: selected.result, primary: true },
        ].map(({ label, amount, primary }) => (
          <div
            key={label}
            className={`min-w-0 rounded-lg border px-2.5 py-2 ${primary ? "border-amber-200/30 bg-amber-100/[.07]" : "border-white/10 bg-[#0c1625]"}`}
          >
            <dt className="text-[11px] leading-4 text-slate-300">{label}</dt>
            <dd
              className={`mt-1 break-words text-base font-semibold tabular-nums sm:text-lg ${primary && amount != null ? (amount < 0 ? "text-rose-300" : amount > 0 ? "text-emerald-300" : "text-amber-100") : "text-white"}`}
            >
              {showAmount(amount, format)}
            </dd>
          </div>
        ))}
      </dl>
      {selected.total == null && (
        <p className="text-xs leading-5 text-amber-100/90">
          Introdu prețul de achiziție și costul variantei de livrare. Pentru un cost confirmat de
          zero, scrie 0.
        </p>
      )}
      {selected.total != null && totals.productRevenue == null && (
        <p className="text-xs leading-5 text-slate-300">
          Adaugă prețul de vânzare ca să vezi rezultatul și marja.
        </p>
      )}
      <dl className="space-y-1 border-y border-white/10 py-2 text-xs">
        <div className="flex justify-between gap-2">
          <dt className="text-slate-300">Prag de preț / comandă</dt>
          <dd className="font-semibold tabular-nums text-amber-100">
            {showAmount(selected.breakEven, format)}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-slate-300">Marjă brută estimată</dt>
          <dd className="font-semibold tabular-nums text-amber-100">
            {selected.margin == null ? "—" : `${percentFormat.format(selected.margin)}%`}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-slate-300">Cost / bucată la recepție</dt>
          <dd className="font-semibold tabular-nums text-amber-100">
            {showAmount(totals.landedPerUnit, format)}
          </dd>
        </div>
      </dl>
      {selected.total != null && selected.total > 0 && (
        <div
          aria-hidden="true"
          className="flex h-1.5 gap-px overflow-hidden rounded-full bg-white/10"
        >
          {breakdown.map(({ label, amount, tone }) =>
            amount ? <span key={label} className={tone} style={{ flexGrow: amount }} /> : null,
          )}
        </div>
      )}
      <p className="text-[11px] leading-4 text-slate-400">
        Estimare internă pe baza sumelor introduse; nu modifică prețuri, stocuri sau comenzi.
      </p>
      <dl className="space-y-1.5">
        {breakdown.map(({ label, amount, tone }) => (
          <div key={label} className="flex justify-between gap-2 text-[11px] sm:text-xs">
            <dt className="flex min-w-0 items-center gap-1.5 text-slate-300">
              <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${tone}`} />
              {label}
            </dt>
            <dd className="shrink-0 tabular-nums text-slate-100">{showAmount(amount, format)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function CalculatorBrut({ currency }: { currency: string }) {
  const defaultCurrency = orderPlanCurrencies.find((code) => code === currency) ?? "RON";
  const [open, setOpen] = useState(false);
  const [model, setModel] = useState(() => newDetailedOrderCostPlan(defaultCurrency));
  const [name, setName] = useState("");
  const [active, setActive] = useState<SavedOrderPlan | null>(null);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const formId = useId();
  const client = useQueryClient();
  const list = useServerFn(getAdminOrderCostPlans);
  const fetchPlan = useServerFn(getAdminOrderCostPlan);
  const persist = useServerFn(saveAdminOrderCostPlan);
  const plans = useQuery({
    queryKey: ["admin", "order-cost-plans"],
    queryFn: () => list(),
    enabled: open,
    staleTime: 15_000,
  });
  const calculations = estimateOrderCost(model);
  const dirty = active
    ? name.trim() !== active.name ||
      JSON.stringify(model) !== JSON.stringify(detailOrderCostPlan(active.values))
    : Boolean(name.trim()) ||
      JSON.stringify(model) !== JSON.stringify(newDetailedOrderCostPlan(model.currency));
  const set = <K extends keyof OrderCostPlan>(key: K, value: OrderCostPlan[K]) =>
    setModel((previous) => ({ ...previous, [key]: value }));

  const loadPlan = useMutation({
    mutationFn: (id: string) => fetchPlan({ data: { id } }),
    onSuccess: (plan) => {
      setActive(plan);
      setName(plan.name);
      setModel(detailOrderCostPlan(plan.values));
      setDraftId(null);
      setNotice(null);
    },
    onError: (error) => setNotice({ error: true, text: showError(error) }),
  });
  const savePlan = useMutation({
    mutationFn: (input: { id: string; version: number; name: string; values: OrderCostPlan }) =>
      persist({ data: input }),
    onSuccess: (plan, submitted) => {
      setActive(plan);
      setName((current) => (current.trim() === submitted.name ? plan.name : current));
      setModel((current) =>
        current === submitted.values ? detailOrderCostPlan(plan.values) : current,
      );
      setNotice({ text: "Plan salvat în contul tău." });
      void client.invalidateQueries({ queryKey: ["admin", "order-cost-plans"] });
    },
    onError: (error) => setNotice({ error: true, text: showError(error) }),
  });
  const canReplace = () =>
    !dirty || window.confirm("Ai modificări nesalvate. Vrei să deschizi alt plan?");
  const newPlan = () => {
    if (!canReplace()) return;
    setActive(null);
    setDraftId(null);
    setName("");
    setModel(newDetailedOrderCostPlan(defaultCurrency));
    setNotice(null);
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validatedName = orderPlanNameSchema.safeParse(name);
    if (!validatedName.success) {
      setNotice({ error: true, text: "Introdu un nume pentru plan." });
      return;
    }
    const validated = orderCostPlanSchema.safeParse(model);
    if (!validated.success) {
      setNotice({
        error: true,
        text: validated.error.issues[0]?.message || "Verifică produsele și costurile planului.",
      });
      return;
    }
    const id = active?.id ?? draftId ?? crypto.randomUUID();
    setDraftId(id);
    setNotice(null);
    savePlan.mutate({ id, version: active?.version ?? 0, name: validatedName.data, values: model });
  };
  const updateProduct = (id: string, patch: Partial<OrderCostPlan["products"][number]>) =>
    setModel((previous) => ({
      ...previous,
      products: previous.products.map((line) => (line.id === id ? { ...line, ...patch } : line)),
    }));
  const totalUnits = orderPlanUnits(model);
  const updateDelivery = (id: string, patch: Partial<OrderCostPlan["delivery"][number]>) =>
    setModel((previous) => ({
      ...previous,
      delivery: previous.delivery.map((line) => (line.id === id ? { ...line, ...patch } : line)),
    }));
  const removeDelivery = (id: string) =>
    setModel((previous) => {
      const delivery = previous.delivery.filter((line) => line.id !== id);
      return {
        ...previous,
        delivery,
        deliveryId: previous.deliveryId === id ? delivery[0].id : previous.deliveryId,
      };
    });
  const updateExtra = (id: string, patch: Partial<OrderCostPlan["extras"][number]>) =>
    setModel((previous) => ({
      ...previous,
      extras: previous.extras.map((line) => (line.id === id ? { ...line, ...patch } : line)),
    }));
  const format = moneyFormatter(model.currency);
  const busy = savePlan.isPending || loadPlan.isPending;
  const deliveryName = `order-plan-delivery-${formId}`;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-amber-200/35 bg-amber-100/10 px-3 py-2 text-sm font-semibold text-amber-100 outline-offset-2 hover:bg-amber-100/15 focus-visible:outline-2 focus-visible:outline-amber-200"
        >
          <Calculator className="size-4" aria-hidden="true" /> Calculator Brut
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-[1080px] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden rounded-2xl border-white/15 bg-[#0d1728] p-0 font-sans text-slate-100 !duration-150 motion-reduce:animate-none">
        <header className="border-b border-white/10 bg-[linear-gradient(110deg,#1e2b40,#111b2d_65%,#30263a)] px-3.5 py-3 pr-12 sm:px-5 sm:pr-14">
          <div className="flex items-center gap-2.5">
            <Calculator className="size-5 shrink-0 text-amber-200" aria-hidden="true" />
            <DialogTitle className="text-base font-semibold text-white sm:text-lg">
              Calculator Brut
            </DialogTitle>
          </div>
          <DialogDescription className="mt-1 text-xs leading-5 text-slate-300">
            Adaugă produsele, alege transportul comun și urmărește costul și rezultatul în timp
            real. Planurile sunt estimări interne; nu modifică prețuri, stocuri sau comenzi.
          </DialogDescription>
          <p className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-amber-100/90 lg:hidden">
            <span>
              Cost / comandă{" "}
              <strong>{showAmount(calculations.selected?.costPerOrder ?? null, format)}</strong>
            </span>
            <span>
              Rezultat estimat{" "}
              <strong>{showAmount(calculations.selected?.result ?? null, format)}</strong>
            </span>
          </p>
        </header>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-3.5 pb-4 pt-3 sm:px-5">
          <form
            onSubmit={submit}
            className="mb-3 rounded-xl border border-white/10 bg-[#101c2e] p-2.5"
          >
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 sm:grid-cols-[minmax(0,.95fr)_minmax(0,1.15fr)_auto_auto]">
              <Field label="Planuri salvate">
                <select
                  className={fieldStyle}
                  value={active?.id ?? ""}
                  disabled={busy || plans.isPending}
                  onChange={(event) => {
                    if (event.target.value && event.target.value !== active?.id && canReplace()) {
                      setNotice(null);
                      loadPlan.mutate(event.target.value);
                    }
                  }}
                >
                  <option value="" disabled>
                    {plans.isPending
                      ? "Se încarcă…"
                      : plans.data?.length
                        ? "Deschide un plan"
                        : "Niciun plan salvat"}
                  </option>
                  {plans.data?.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.name}
                    </option>
                  ))}
                </select>
              </Field>
              <button
                type="button"
                className={`${secondaryButton} min-h-11 sm:order-3`}
                disabled={busy}
                onClick={newPlan}
              >
                <Plus className="size-3.5" /> Plan nou
              </button>
              <Field label="Numele planului">
                <input
                  className={fieldStyle}
                  autoComplete="off"
                  maxLength={88}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="De exemplu, Lot ianuarie"
                  disabled={loadPlan.isPending}
                />
              </Field>
              <button
                type="submit"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-amber-200 px-2.5 text-xs font-semibold text-[#24180c] outline-offset-2 hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-amber-200 disabled:opacity-55 sm:order-4"
                disabled={busy}
              >
                <Save className="size-3.5" />{" "}
                {savePlan.isPending ? "Se salvează…" : "Salvează planul"}
              </button>
            </div>
            {plans.isError && (
              <p className="mt-2 text-xs text-rose-200">
                Planurile nu au putut fi încărcate.{" "}
                <button type="button" onClick={() => void plans.refetch()} className="underline">
                  Reîncearcă
                </button>
              </p>
            )}
            {loadPlan.isPending && (
              <p className="mt-2 text-xs text-slate-300" role="status">
                Se deschide planul…
              </p>
            )}
            {notice && (
              <p
                role={notice.error ? "alert" : "status"}
                className={`mt-2 text-xs ${notice.error ? "text-rose-200" : "text-emerald-200"}`}
              >
                {notice.text}
              </p>
            )}
          </form>

          <div
            className="grid min-w-0 items-start gap-3 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]"
            key={active?.id ?? "new"}
          >
            <fieldset disabled={loadPlan.isPending} className="min-w-0 space-y-2.5">
              <div className="rounded-xl border border-white/10 px-3 py-2.5">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_minmax(5.5rem,.6fr)] sm:items-start">
                  <QuantityField
                    label="Comenzi / expedieri"
                    value={model.orders}
                    min={1}
                    max={totalUnits}
                    sliderMax={Math.min(500, totalUnits)}
                    onChange={(value) => set("orders", value)}
                  />
                  <div className="min-w-0 py-1 text-xs text-slate-300">
                    <span className="block text-slate-400">Produse în plan</span>
                    <strong className="mt-2 block text-lg text-white">{totalUnits} buc.</strong>
                  </div>
                  <Field label="Moneda planului">
                    <select
                      className={fieldStyle}
                      value={model.currency}
                      onChange={(event) => set("currency", event.target.value as OrderPlanCurrency)}
                    >
                      {orderPlanCurrencies.map((code) => (
                        <option key={code}>{code}</option>
                      ))}
                    </select>
                  </Field>
                </div>
                <p className="mt-1.5 text-[11px] leading-4 text-slate-400">
                  O comandă poate conține mai multe produse. Transportul se aplică o singură dată pe
                  expediere, indiferent de numărul produselor. Toate sumele folosesc moneda
                  planului.
                </p>
              </div>

              <CostGroup title="Produsele comenzii / lotului" open>
                {model.products.map((line, index) => (
                  <section
                    key={line.id}
                    aria-label={`Produsul ${index + 1}`}
                    className="space-y-2 rounded-xl border border-white/10 bg-[#0b1525] p-2.5"
                  >
                    <div className="flex items-end gap-2">
                      <div className="min-w-0 flex-1">
                        <Field label={`Denumire produs ${index + 1}`}>
                          <input
                            className={fieldStyle}
                            maxLength={64}
                            value={line.name}
                            onChange={(event) =>
                              updateProduct(line.id, { name: event.target.value })
                            }
                          />
                        </Field>
                      </div>
                      <button
                        type="button"
                        className={`${secondaryButton} min-h-11`}
                        aria-label={`Elimină produsul ${index + 1}`}
                        disabled={model.products.length === 1}
                        onClick={() =>
                          setModel((previous) => {
                            const products = previous.products.filter(
                              (item) => item.id !== line.id,
                            );
                            return {
                              ...previous,
                              products,
                              orders: Math.min(
                                previous.orders,
                                products.reduce((sum, item) => sum + item.units, 0),
                              ),
                            };
                          })
                        }
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-3">
                      <QuantityField
                        label={`Cantitate produs ${index + 1}`}
                        value={line.units}
                        min={1}
                        max={Math.max(1, orderPlanLimits.units - totalUnits + line.units)}
                        onChange={(units) =>
                          setModel((previous) => ({
                            ...previous,
                            products: previous.products.map((item) =>
                              item.id === line.id ? { ...item, units } : item,
                            ),
                            orders: Math.min(
                              previous.orders,
                              orderPlanUnits(previous) - line.units + units,
                            ),
                          }))
                        }
                      />
                      <MoneyField
                        label={`Achiziție / buc. · produs ${index + 1}`}
                        value={line.unitCost}
                        currency={model.currency}
                        optional
                        onChange={(value) => updateProduct(line.id, { unitCost: value })}
                      />
                      {model.salesBasis === "products" && (
                        <MoneyField
                          label={`Vânzare / buc. · produs ${index + 1}`}
                          value={line.salePrice}
                          currency={model.currency}
                          optional
                          onChange={(value) => updateProduct(line.id, { salePrice: value })}
                        />
                      )}
                    </div>
                    <p className="flex flex-wrap justify-between gap-1 text-[11px] text-slate-400">
                      <span>
                        Achiziție totală{" "}
                        <strong className="text-slate-200">
                          {showAmount(
                            line.unitCost == null ? null : line.unitCost * line.units,
                            format,
                          )}
                        </strong>
                      </span>
                      {model.salesBasis === "products" && (
                        <span>
                          Vânzare totală{" "}
                          <strong className="text-slate-200">
                            {showAmount(
                              line.salePrice == null ? null : line.salePrice * line.units,
                              format,
                            )}
                          </strong>
                        </span>
                      )}
                    </p>
                  </section>
                ))}
                <button
                  type="button"
                  className={secondaryButton}
                  disabled={
                    model.products.length >= orderPlanLimits.products ||
                    totalUnits >= orderPlanLimits.units
                  }
                  onClick={() =>
                    set("products", [
                      ...model.products,
                      {
                        id: crypto.randomUUID(),
                        name: `Produs ${model.products.length + 1}`,
                        units: 1,
                        unitCost: null,
                        salePrice: null,
                      },
                    ])
                  }
                >
                  <Plus className="size-4" aria-hidden="true" /> Adaugă produs
                </button>
              </CostGroup>

              <CostGroup title="Transport de aprovizionare și import">
                <div className="grid grid-cols-2 gap-2.5">
                  <MoneyField
                    label="Transport din China / lot"
                    value={model.inbound}
                    currency={model.currency}
                    onChange={(value) => set("inbound", value ?? 0)}
                  />
                  <MoneyField
                    label="TVA la import / lot"
                    value={model.importVat}
                    currency={model.currency}
                    onChange={(value) => set("importVat", value ?? 0)}
                  />
                  <MoneyField
                    label="Taxe vamale / lot"
                    value={model.duty}
                    currency={model.currency}
                    onChange={(value) => set("duty", value ?? 0)}
                  />
                </div>
                <p className="text-[11px] leading-4 text-slate-400">
                  Introdu sumele estimate pentru importul tău.{" "}
                  <a
                    href="https://trade.ec.europa.eu/access-to-markets/en/content/guide-import-goods"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-amber-100 underline decoration-amber-100/40 underline-offset-2"
                  >
                    Ghidul UE pentru import
                  </a>
                </p>
              </CostGroup>

              <CostGroup title="Depozitare și prelucrare">
                <div className="grid grid-cols-2 gap-2.5">
                  <MoneyField
                    label="Recepție în depozit / lot"
                    value={model.receiving}
                    currency={model.currency}
                    onChange={(value) => set("receiving", value ?? 0)}
                  />
                  <MoneyField
                    label="Depozitare / lună"
                    value={model.storagePerMonth}
                    currency={model.currency}
                    onChange={(value) => set("storagePerMonth", value ?? 0)}
                  />
                  <QuantityField
                    label="Luni de depozitare"
                    value={model.months}
                    min={0}
                    max={orderPlanLimits.months}
                    onChange={(value) => set("months", value)}
                  />
                  <MoneyField
                    label="Prelucrare / comandă"
                    value={model.handlingPerOrder}
                    currency={model.currency}
                    onChange={(value) => set("handlingPerOrder", value ?? 0)}
                  />
                </div>
              </CostGroup>

              <CostGroup title="Vânzări și Marketing Ads">
                <div className="grid grid-cols-2 gap-2.5">
                  <Field label="Calculul vânzărilor">
                    <select
                      className={fieldStyle}
                      value={model.salesBasis}
                      onChange={(event) =>
                        set("salesBasis", event.target.value === "products" ? "products" : "order")
                      }
                    >
                      <option value="products">Preț × cantitate pentru fiecare produs</option>
                      <option value="order">Valoare produse / comandă</option>
                    </select>
                  </Field>
                  {model.salesBasis === "order" && (
                    <MoneyField
                      label="Valoare produse / comandă"
                      value={model.salePerOrder}
                      currency={model.currency}
                      optional
                      onChange={(value) => set("salePerOrder", value)}
                    />
                  )}
                  <MoneyField
                    label="Cost Marketing Ads"
                    value={model.ads}
                    currency={model.currency}
                    onChange={(value) => set("ads", value ?? 0)}
                  />
                  <Field label="Buget publicitar aplicat">
                    <select
                      className={fieldStyle}
                      value={model.adsBasis}
                      onChange={(event) =>
                        set("adsBasis", event.target.value === "order" ? "order" : "lot")
                      }
                    >
                      <option value="lot">Pe lot</option>
                      <option value="order">Pe comandă</option>
                    </select>
                  </Field>
                </div>
              </CostGroup>

              <CostGroup title="Livrare către client" open>
                <p className="text-xs leading-5 text-slate-300">
                  Alege un scenariu. Costul curierului se adaugă pentru {model.orders}{" "}
                  {model.orders === 1 ? "expediere" : "expedieri"}, fără multiplicare pe produse.
                  Variantele de mai jos sunt alternative.
                </p>
                {calculations.scenarios.map((option, index) => (
                  <div
                    key={option.id}
                    className="space-y-2 rounded-xl border border-white/10 bg-[#0b1525] p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex min-h-8 min-w-0 items-center gap-2 text-xs font-semibold text-amber-100">
                        <input
                          type="radio"
                          name={deliveryName}
                          value={option.id}
                          checked={model.deliveryId === option.id}
                          onChange={() => set("deliveryId", option.id)}
                          className="size-4 accent-amber-200"
                        />
                        Folosește {option.name || `opțiunea ${index + 1}`}
                      </label>
                      {model.delivery.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Elimină opțiunea ${index + 1}`}
                          className={secondaryButton}
                          onClick={() => removeDelivery(option.id)}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </div>
                    <Field label={`Numele opțiunii ${index + 1}`}>
                      <input
                        className={fieldStyle}
                        value={option.name}
                        maxLength={64}
                        onChange={(event) =>
                          updateDelivery(option.id, { name: event.target.value })
                        }
                      />
                    </Field>
                    <div className="grid grid-cols-2 gap-2">
                      <MoneyField
                        label={`Cost curier / comandă · ${index + 1}`}
                        value={option.charge}
                        currency={model.currency}
                        optional
                        onChange={(value) => updateDelivery(option.id, { charge: value })}
                      />
                      <MoneyField
                        label={`Transport plătit de client · ${index + 1}`}
                        value={option.customerShipping}
                        currency={model.currency}
                        onChange={(value) =>
                          updateDelivery(option.id, { customerShipping: value ?? 0 })
                        }
                      />
                    </div>
                    {option.total != null && (
                      <p className="text-[11px] leading-5 text-slate-300">
                        Cost / comandă{" "}
                        <strong className="text-slate-100">
                          {showAmount(option.costPerOrder, format)}
                        </strong>
                        {option.result != null && (
                          <>
                            {" "}
                            · Rezultat lot{" "}
                            <strong
                              className={option.result < 0 ? "text-rose-200" : "text-emerald-200"}
                            >
                              {showAmount(option.result, format)}
                            </strong>
                          </>
                        )}
                      </p>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  className={secondaryButton}
                  disabled={model.delivery.length >= orderPlanLimits.delivery}
                  onClick={() =>
                    set("delivery", [
                      ...model.delivery,
                      {
                        id: crypto.randomUUID(),
                        name: `Opțiunea ${model.delivery.length + 1}`,
                        charge: null,
                        customerShipping: 0,
                      },
                    ])
                  }
                >
                  <Plus className="size-4" /> Adaugă opțiune de livrare
                </button>
              </CostGroup>

              <CostGroup title="Costuri suplimentare">
                {model.extras.map((line, index) => (
                  <div
                    key={line.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 rounded-lg border border-white/10 bg-[#0b1525] p-2.5"
                  >
                    <Field label={`Denumirea costului ${index + 1}`}>
                      <input
                        className={fieldStyle}
                        value={line.name}
                        maxLength={64}
                        onChange={(event) => updateExtra(line.id, { name: event.target.value })}
                      />
                    </Field>
                    <button
                      type="button"
                      aria-label={`Elimină costul ${index + 1}`}
                      className={`${secondaryButton} min-h-11`}
                      onClick={() =>
                        set(
                          "extras",
                          model.extras.filter((item) => item.id !== line.id),
                        )
                      }
                    >
                      <Trash2 className="size-4" />
                    </button>
                    <div className="col-span-2 grid grid-cols-2 gap-2">
                      <MoneyField
                        label={`Sumă suplimentară ${index + 1}`}
                        value={line.amount}
                        currency={model.currency}
                        onChange={(value) => updateExtra(line.id, { amount: value ?? 0 })}
                      />
                      <Field label={`Aplicare cost ${index + 1}`}>
                        <select
                          className={fieldStyle}
                          value={line.basis}
                          onChange={(event) =>
                            updateExtra(line.id, { basis: event.target.value as typeof line.basis })
                          }
                        >
                          <option value="lot">Pe lot</option>
                          <option value="unit">Pe bucată</option>
                          <option value="month">Pe lună</option>
                          <option value="order">Pe comandă</option>
                        </select>
                      </Field>
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  className={secondaryButton}
                  disabled={model.extras.length >= orderPlanLimits.extras}
                  onClick={() =>
                    set("extras", [
                      ...model.extras,
                      {
                        id: crypto.randomUUID(),
                        name: `Cost ${model.extras.length + 1}`,
                        amount: 0,
                        basis: "lot",
                      },
                    ])
                  }
                >
                  <Plus className="size-4" /> Adaugă un cost
                </button>
              </CostGroup>
            </fieldset>

            <div className="min-w-0 self-stretch">
              <PlanEstimate model={model} totals={calculations} />
              {active && (
                <p className="mt-2 flex items-center gap-1.5 px-1 text-[11px] text-slate-400">
                  <Check className="size-3 text-emerald-300" aria-hidden="true" />
                  {dirty ? "Modificări nesalvate" : `Plan salvat · versiunea ${active.version}`}
                </p>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
