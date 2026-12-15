import { storeText } from "@/i18n/storefront";
import { useReturnDraft } from "@/lib/use-return-draft";
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, CheckCircle2 } from "lucide-react";
import { reviewApi } from "@/lib/reviews";
import {
  returnRequestInputSchema,
  type ReturnRequestPublicResult,
} from "@/lib/commerce-operations-contracts";

const reasons = {
  withdrawal: "Retur fără motiv în 14 zile",
  nonconformity: "Produs neconform",
  damaged: "Produs deteriorat",
  wrong_item: "Am primit alt produs",
  other: "Altă situație",
};
const resolutions = {
  refund: "Rambursare",
  replacement: "Înlocuire",
  repair: "Reparare",
  price_reduction: "Reducere de preț",
};
const steps = [
  { label: "Comandă", title: "Datele comenzii" },
  { label: "Solicitare", title: "Cum te putem ajuta?" },
  { label: "Confirmare", title: "Predare și confirmare" },
];
const pickupAddressFields = [
  { key: "address", label: "Adresa de ridicare", autocomplete: "street-address", min: 5, max: 240 },
  { key: "city", label: "Localitate", autocomplete: "address-level2", min: 2, max: 100 },
  { key: "county", label: "Județ", autocomplete: "address-level1", min: 2, max: 100 },
] as const;

export function ReturnForm() {
  const {
    values,
    setValues,
    step,
    setStep,
    result,
    setResult,
    busy,
    setBusy,
    lock,
    submissionKey,
  } = useReturnDraft();
  const titleId = useId();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const heading = useRef<HTMLHeadingElement>(null);
  const [error, setError] = useState("");
  const [method, setMethod] = useState("");
  const [pickup, setPickup] = useState({
    address: "",
    city: "",
    county: "",
    availability: "",
    instructions: "",
  });
  const withdrawal = values.requestType === "withdrawal";
  const set = (key: keyof typeof values, value: string) =>
    setValues((old) => ({ ...old, [key]: value }));
  const description = reasons[values.requestType as keyof typeof reasons];
  const resolution = resolutions[values.preferredResolution as keyof typeof resolutions];
  function focusTitle() {
    requestAnimationFrame(() => heading.current?.focus());
  }
  function changeStep(next: 1 | 2 | 3) {
    setStep(next);
    setError("");
    focusTitle();
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    if (step < 3) {
      changeStep(step === 1 ? 2 : 3);
      return;
    }

    submissionKey.current ??= crypto.randomUUID();
    const handoff =
      method === "courier"
        ? { method, ...pickup }
        : method === "self_ship"
          ? { method }
          : undefined;
    const parsed = returnRequestInputSchema.safeParse({
      ...values,
      submissionKey: submissionKey.current,
      reason: withdrawal ? "" : values.reason,
      preferredResolution: withdrawal ? "refund" : values.preferredResolution,
      handoff,
      policyAccepted: true,
    });
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0];
      if (field && ["orderNumber", "customerName", "email", "phone"].includes(String(field))) {
        changeStep(1);
        setError("Verifică numărul comenzii și datele de contact.");
      } else if (field === "reason") {
        changeStep(2);
        setError("Descrie situația în cel puțin trei caractere.");
      } else {
        setError("Verifică detaliile de predare și încearcă din nou.");
      }
      return;
    }

    lock.current = true;
    setBusy(true);
    setError("");
    try {
      setResult(
        await reviewApi<ReturnRequestPublicResult>("/api/v1/returns", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(parsed.data),
        }),
      );
      focusTitle();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Cererea nu a putut fi trimisă. Încearcă din nou.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function downloadReceipt(receipt: ReturnRequestPublicResult) {
    const content = [
      storeText("Cutiuța Magică · Confirmare de primire"),
      receipt.returnNumber,
      receipt.submittedAt,
      storeText(description),
      storeText("Comandă") + " " + values.orderNumber,
      values.customerName,
      values.email,
      storeText(withdrawal ? resolutions.refund : resolution),
      withdrawal ? "" : values.reason,
      values.details,
      storeText(receipt.message),
    ]
      .filter(Boolean)
      .join("\n");
    const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.download = receipt.returnNumber + ".txt";
    anchor.href = url;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }

  if (result)
    return (
      <section className="withdrawal-form return-receipt" role="status">
        <CheckCircle2 size={26} aria-hidden />
        <h2 tabIndex={-1} ref={heading}>
          {storeText("Am primit cererea ta")}
        </h2>
        <p>{storeText(result.message)}</p>
        <dl>
          <dt>{storeText("Număr de înregistrare")}</dt>
          <dd>{result.returnNumber}</dd>
          <dt>{storeText("Comandă")}</dt>
          <dd>{values.orderNumber}</dd>
        </dl>
        <button type="button" className="withdrawal-back" onClick={() => downloadReceipt(result)}>
          {storeText("Descarcă confirmarea")}
        </button>
      </section>
    );

  return (
    <form
      method="post"
      inert={!ready}
      aria-labelledby={titleId}
      className="withdrawal-form"
      aria-busy={!ready || busy}
      onSubmit={submit}
    >
      <ol className="withdrawal-progress" aria-label={storeText("Pașii solicitării")}>
        {steps.map(({ label }, i) => (
          <li
            key={label}
            aria-current={i + 1 === step ? "step" : undefined}
            data-complete={i + 1 < step}
          >
            <span aria-hidden>{i + 1 < step ? <Check size={14} /> : i + 1}</span>
            {storeText(label)}
          </li>
        ))}
      </ol>
      <h2 id={titleId} ref={heading} tabIndex={-1}>
        {storeText(steps[step - 1].title)}
      </h2>

      {step === 1 && (
        <>
          <p>
            {storeText(
              "Găsești numărul comenzii în e-mailul de confirmare. Folosește e-mailul sau telefonul din comandă pentru identificare.",
            )}
          </p>
          <div className="withdrawal-fields">
            <label>
              {storeText("Număr comandă")}
              <input
                required
                minLength={5}
                maxLength={80}
                name="orderNumber"
                autoCapitalize="characters"
                value={values.orderNumber}
                onChange={(e) => set("orderNumber", e.target.value)}
                placeholder="CM-…"
              />
            </label>
            <label>
              {storeText("Nume complet")}
              <input
                required
                minLength={2}
                maxLength={120}
                name="customerName"
                autoComplete="section-return name"
                value={values.customerName}
                onChange={(e) => set("customerName", e.target.value)}
              />
            </label>
            <label>
              {storeText("E-mail pentru confirmare")}
              <input
                required
                maxLength={254}
                name="email"
                type="email"
                autoComplete="section-return email"
                value={values.email}
                onChange={(e) => set("email", e.target.value)}
              />
            </label>
            <label>
              {storeText("Telefon (opțional)")}
              <input
                name="phone"
                type="tel"
                autoComplete="section-return tel"
                minLength={8}
                maxLength={30}
                value={values.phone}
                onChange={(e) => set("phone", e.target.value)}
              />
            </label>
          </div>
        </>
      )}

      {step === 2 && (
        <div className="withdrawal-fields">
          <label className={withdrawal ? "withdrawal-wide" : undefined}>
            {storeText("Tipul solicitării")}
            <select
              name="requestType"
              value={values.requestType}
              onChange={(e) => set("requestType", e.target.value)}
            >
              {Object.entries(reasons).map(([v, label]) => (
                <option key={v} value={v}>
                  {storeText(label)}
                </option>
              ))}
            </select>
          </label>
          {!withdrawal && (
            <>
              <label>
                {storeText("Soluția preferată")}
                <select
                  name="preferredResolution"
                  value={values.preferredResolution}
                  onChange={(e) => set("preferredResolution", e.target.value)}
                >
                  {Object.entries(resolutions).map(([v, label]) => (
                    <option key={v} value={v}>
                      {storeText(label)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="withdrawal-wide">
                {storeText("Ce s-a întâmplat?")}
                <input
                  required
                  minLength={3}
                  maxLength={240}
                  name="reason"
                  value={values.reason}
                  onChange={(e) => set("reason", e.target.value)}
                />
              </label>
            </>
          )}
          <label className="withdrawal-wide">
            {storeText("Detalii (opțional)")}
            <textarea
              name="details"
              rows={2}
              maxLength={2000}
              value={values.details}
              onChange={(e) => set("details", e.target.value)}
              placeholder={storeText(
                withdrawal
                  ? "Adaugă doar ce consideri util."
                  : "Spune-ne ce ai observat la produs.",
              )}
            />
          </label>
        </div>
      )}

      {step === 3 && (
        <>
          <dl className="withdrawal-review">
            <dt>{storeText("Comandă")}</dt>
            <dd>{values.orderNumber}</dd>
            <dt>{storeText("Client")}</dt>
            <dd>{values.customerName}</dd>
            <dt>{storeText("E-mail pentru confirmare")}</dt>
            <dd>{values.email}</dd>
            {values.phone && (
              <>
                <dt>{storeText("Telefon")}</dt>
                <dd>{values.phone}</dd>
              </>
            )}
            <dt>{storeText("Solicitare")}</dt>
            <dd>
              {storeText(description)} · {storeText(withdrawal ? resolutions.refund : resolution)}
            </dd>
            {!withdrawal && (
              <>
                <dt>{storeText("Motiv")}</dt>
                <dd>{values.reason}</dd>
              </>
            )}
            {values.details && (
              <>
                <dt>{storeText("Detalii")}</dt>
                <dd>{values.details}</dd>
              </>
            )}
          </dl>
          <div className="withdrawal-fields withdrawal-handoff">
            <label className="withdrawal-wide">
              {storeText("Cum preferi să predai coletul? (opțional)")}
              <select
                name="handoffMethod"
                value={method}
                onChange={(e) => setMethod(e.target.value)}
              >
                <option value="">{storeText("Aștept instrucțiunile de retur")}</option>
                <option value="self_ship">{storeText("Expediez eu coletul")}</option>
                <option value="courier">{storeText("Prefer ridicare prin curier")}</option>
              </select>
            </label>
            {method === "courier" && (
              <>
                <p className="withdrawal-wide">
                  {storeText("Verificăm cererea înainte de a stabili ridicarea.")}
                </p>
                {pickupAddressFields.map(({ key, label, autocomplete, min, max }) => (
                  <label key={key} className={key === "address" ? "withdrawal-wide" : undefined}>
                    {storeText(label)}
                    <input
                      required
                      minLength={min}
                      maxLength={max}
                      name={`pickup-${key}`}
                      autoComplete={`section-return-pickup shipping ${autocomplete}`}
                      value={pickup[key]}
                      onChange={(e) => setPickup((old) => ({ ...old, [key]: e.target.value }))}
                    />
                  </label>
                ))}
                <label className="withdrawal-wide">
                  {storeText("Când te poate găsi curierul? (opțional)")}
                  <input
                    name="pickup-availability"
                    maxLength={160}
                    value={pickup.availability}
                    onChange={(e) => setPickup((old) => ({ ...old, availability: e.target.value }))}
                    placeholder={storeText("De exemplu, marți și joi între 16:00 și 19:00")}
                  />
                </label>
                <label className="withdrawal-wide">
                  {storeText("Indicații pentru ridicare (opțional)")}
                  <textarea
                    name="pickup-instructions"
                    rows={2}
                    maxLength={300}
                    value={pickup.instructions}
                    onChange={(e) => setPickup((old) => ({ ...old, instructions: e.target.value }))}
                    placeholder={storeText("De exemplu, scara sau intrarea potrivită")}
                  />
                </label>
              </>
            )}
          </div>
          <p>
            {storeText(
              "Prin confirmare declari că datele sunt corecte și soliciți înregistrarea cererii conform condițiilor de retur. ",
            )}
            <Link to="/retur" hash="retur">
              {storeText("Condițiile de retur și garanție")}
            </Link>
          </p>
        </>
      )}

      <input
        hidden
        tabIndex={-1}
        autoComplete="off"
        name="website"
        value={values.website}
        onChange={(e) => set("website", e.target.value)}
      />
      {error && (
        <p role="alert" className="withdrawal-error">
          {storeText(error)}
        </p>
      )}
      <div className="withdrawal-actions">
        {step > 1 && (
          <button
            type="button"
            className="withdrawal-back"
            disabled={busy}
            onClick={() => changeStep(step === 3 ? 2 : 1)}
          >
            <ArrowLeft size={16} aria-hidden />
            {storeText("Înapoi")}
          </button>
        )}
        <button className="withdrawal-submit" disabled={!ready || busy}>
          {storeText(
            busy
              ? "Se înregistrează…"
              : step === 1
                ? "Continuă"
                : step === 2
                  ? "Verifică datele"
                  : withdrawal
                    ? "Confirmă retragerea"
                    : "Confirmă cererea",
          )}
          {!busy && <ArrowRight size={16} aria-hidden />}
        </button>
      </div>
    </form>
  );
}
