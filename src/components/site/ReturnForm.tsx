import { storeText } from "@/i18n/storefront";
import { useReturnDraft } from "@/lib/use-return-draft";
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { reviewApi } from "@/lib/reviews";
import type { ReturnRequestPublicResult } from "@/lib/commerce-operations-contracts";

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

export function ReturnForm({ withdrawalOnly = false }: { withdrawalOnly?: boolean }) {
  const draft = useReturnDraft();
  return <ReturnFormFields draft={draft} withdrawalOnly={withdrawalOnly} />;
}

export function ReturnFormFields({
  draft,
  withdrawalOnly = false,
}: {
  draft: ReturnType<typeof useReturnDraft>;
  withdrawalOnly?: boolean;
}) {
  const { values, setValues, review, setReview, result, setResult, busy, setBusy, lock } = draft;
  const titleId = useId();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const heading = useRef<HTMLHeadingElement>(null);
  const [error, setError] = useState("");
  const withdrawal = values.requestType === "withdrawal";
  const set = (key: keyof typeof values, value: string) =>
    setValues((old) => ({ ...old, [key]: value }));
  const description = reasons[values.requestType as keyof typeof reasons];
  const resolution = resolutions[values.preferredResolution as keyof typeof resolutions];
  function focusTitle() {
    requestAnimationFrame(() => heading.current?.focus());
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    if (!review) {
      setReview(true);
      focusTitle();
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      draft.submissionKey.current ??= crypto.randomUUID();
      setResult(
        await reviewApi<ReturnRequestPublicResult>("/api/v1/returns", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            ...values,
            submissionKey: draft.submissionKey.current,
            reason: withdrawal ? "" : values.reason,
            policyAccepted: true,
          }),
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

  if (result)
    return (
      <section className="withdrawal-form" role="status">
        <CheckCircle2 aria-hidden />
        <h2 tabIndex={-1} ref={heading}>
          {storeText("Am primit cererea ta")}
        </h2>
        <p>{storeText(result.message)}</p>
        <dl>
          <dt>{storeText("Număr de înregistrare")}</dt>
          <dd>{storeText(result.returnNumber)}</dd>
          <dt>{storeText("Comandă")}</dt>
          <dd>{values.orderNumber}</dd>
        </dl>
        <a
          className="scene-link"
          download={result.returnNumber + ".txt"}
          href={
            "data:text/plain;charset=utf-8," +
            encodeURIComponent(
              [
                "Cutiuța Magică · Confirmare de primire",
                result.returnNumber,
                result.submittedAt,
                description,
                "Comanda " + values.orderNumber,
                values.customerName,
                values.email,
                resolution,
                withdrawal ? "" : values.reason,
                values.details,
                result.message,
              ]
                .filter(Boolean)
                .join("\n"),
            )
          }
        >
          {storeText("Descarcă confirmarea")}
        </a>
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
      <h2 id={titleId} ref={heading} tabIndex={-1}>
        {storeText(
          review
            ? "Verifică solicitarea"
            : withdrawalOnly
              ? "Datele comenzii"
              : "Formular de retur",
        )}
      </h2>
      {review ? (
        <>
          <p>
            {storeText(
              "Cererea de mai jos privește toate produsele din comandă. Verifică datele înainte de confirmare.",
            )}
          </p>
          <dl>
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
            <dd>{storeText(description)}</dd>
            <dt>{storeText("Soluția preferată")}</dt>
            <dd>{storeText(resolution)}</dd>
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
          <button
            type="button"
            className="scene-link"
            disabled={busy}
            onClick={() => {
              setReview(false);
              setError("");
              focusTitle();
            }}
          >
            {storeText("Modifică datele")}
          </button>
        </>
      ) : (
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
                value={values.orderNumber}
                onChange={(e) => set("orderNumber", e.target.value)}
                placeholder={storeText("CM-…")}
              />
            </label>
            <label>
              {storeText("Nume complet")}
              <input
                required
                minLength={2}
                maxLength={120}
                name="customerName"
                autoComplete="name"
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
                autoComplete="email"
                value={values.email}
                onChange={(e) => set("email", e.target.value)}
              />
            </label>
            <label>
              {storeText("Telefon (opțional)")}
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                minLength={8}
                maxLength={30}
                value={values.phone}
                onChange={(e) => set("phone", e.target.value)}
              />
            </label>
            {!withdrawalOnly && (
              <>
                <label>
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
              </>
            )}
            {!withdrawal && (
              <label className="withdrawal-wide">
                {storeText("Motiv")}
                <input
                  required
                  minLength={3}
                  maxLength={240}
                  name="reason"
                  value={values.reason}
                  onChange={(e) => set("reason", e.target.value)}
                />
              </label>
            )}
            <label className="withdrawal-wide">
              {storeText("Detalii (opțional)")}
              <textarea
                name="details"
                rows={2}
                maxLength={2000}
                value={values.details}
                onChange={(e) => set("details", e.target.value)}
              />
            </label>
          </div>
          <input
            hidden
            tabIndex={-1}
            autoComplete="off"
            name="website"
            value={values.website}
            onChange={(e) => set("website", e.target.value)}
          />
        </>
      )}
      {error && <p role="alert">{storeText(error)}</p>}
      {review && (
        <p>
          {storeText(
            "Prin confirmare declari că datele sunt corecte și soliciți înregistrarea cererii conform condițiilor de retur. ",
          )}
          <Link to="/retur">{storeText("Condițiile de retur și garanție")}</Link>
        </p>
      )}
      <button className="withdrawal-submit" disabled={!ready || busy}>
        {storeText(
          busy
            ? "Se înregistrează…"
            : !review
              ? "Verifică datele"
              : withdrawal
                ? "Confirmă retragerea"
                : "Confirmă cererea",
        )}
      </button>
    </form>
  );
}
