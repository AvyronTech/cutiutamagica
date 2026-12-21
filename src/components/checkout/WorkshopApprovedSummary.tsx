import { Link } from "@tanstack/react-router";
import { isEnglishStore, storeText } from "@/i18n/storefront";
import type { ApprovedWorkshop } from "@/lib/workshop-approved";
export type WorkshopSummaryLine = { summary: ApprovedWorkshop; quantity: number };
export function WorkshopApprovedSummary({
  lines,
  loading,
  error,
  shipping,
  total,
  subtotal,
  approved,
  onApprove,
  onEdit,
}: {
  lines: WorkshopSummaryLine[];
  loading: boolean;
  error: boolean;
  shipping: number | null;
  total: number | null;
  subtotal: number;
  approved: boolean;
  onApprove: (v: boolean) => void;
  onEdit?: () => void;
}) {
  const en = isEnglishStore(),
    t = (ro: string, english: string) => (en ? english : ro);
  const money = (n: number) =>
    n.toLocaleString(en ? "en-GB" : "ro-RO", { style: "currency", currency: "RON" });
  return (
    <section
      className="rounded-xl border border-border bg-card/90 p-4 space-y-3"
      aria-labelledby="workshop-approved-title"
    >
      <h3 id="workshop-approved-title" className="font-display text-xl">
        {t("Personalizarea pe care o confirmi", "Your approved personalisation")}
      </h3>
      {loading ? (
        <p>{t("Se încarcă fișa privată…", "Loading your private specification…")}</p>
      ) : error ? (
        <p role="alert">
          {t(
            "Fișa nu mai este disponibilă. Verifică personalizarea.",
            "The specification is unavailable. Review your personalisation.",
          )}
        </p>
      ) : (
        <>
          {lines.map(({ summary: s, quantity }) => (
            <article key={s.id} className="border-b border-border pb-3 space-y-2">
              <h4 className="font-semibold">
                {storeText(s.product)} · {quantity} ×
              </h4>
              <div className="grid grid-cols-2 gap-3">
                {(["inside", "outside"] as const).map((side) => {
                  const design = side === "inside" ? s.insideDesign : s.outsideDesign;
                  const image = s[side] ? `/api/v1/workshop/images/${s[side]}` : design?.url;
                  const brief = side === "inside" ? s.insideBrief : s.outsideBrief;
                  if (!image && !brief) return null;
                  return (
                    <figure key={side} className="min-w-0">
                      <figcaption className="text-xs font-medium">
                        {side === "inside"
                          ? t("Capac interior", "Inside lid")
                          : t("Capac exterior", "Outer lid")}
                      </figcaption>
                      {image && (
                        <img
                          src={image}
                          alt={t("Încadrarea aprobată", "Approved framing")}
                          referrerPolicy="no-referrer"
                          className="mt-1 w-full rounded border border-border object-contain"
                        />
                      )}
                      {design && <p className="text-xs">{design.name}</p>}
                      {brief && <p className="text-xs break-words">{brief}</p>}
                    </figure>
                  );
                })}
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                <dt>{t("Finisaj și culoare", "Finish and colour")}</dt>
                <dd className="flex items-center gap-2">
                  {storeText(s.finish)}
                  {s.tone && (
                    <span
                      className="inline-block h-4 w-4 rounded-full border border-border"
                      style={{ background: s.tone }}
                    />
                  )}
                </dd>
                <dt>{t("Melodie", "Melody")}</dt>
                <dd>{s.melody}</dd>
                <dt>{t("Opțiuni", "Options")}</dt>
                <dd>
                  {s.extras.length
                    ? s.extras
                        .map((e) => `${storeText(e.name)} (${money(e.price / 100)})`)
                        .join(", ")
                    : t("Fără opțiuni suplimentare", "No additional options")}
                </dd>
                <dt>{t("Revizie aprobată", "Approved revision")}</dt>
                <dd>
                  {s.revision ?? s.id.slice(0, 8).toUpperCase()} · {t("profil", "profile")}{" "}
                  {s.profileVersion}
                </dd>
                <dt>{t("Valoare personalizare", "Personalisation value")}</dt>
                <dd>{money((s.total * quantity) / 100)}</dd>
              </dl>
              {onEdit ? (
                <button type="button" className="underline" onClick={onEdit}>
                  {t("Revino la editare", "Return to editing")}
                </button>
              ) : (
                <Link to="/personalizeaza" search={{ recovery: s.id }} className="underline">
                  {t("Revino la editare", "Return to editing")}
                </Link>
              )}
            </article>
          ))}
          <dl className="grid grid-cols-[1fr_auto] gap-1 text-sm">
            <dt>{t("Subtotal comandă după reduceri", "Order subtotal after discounts")}</dt>
            <dd>{money(subtotal)}</dd>
            <dt>{t("Transport", "Shipping")}</dt>
            <dd>
              {shipping === null ? t("Cost neconfirmat", "Cost not confirmed") : money(shipping)}
            </dd>
            <dt className="font-semibold">{t("Total de plată", "Total payable")}</dt>
            <dd className="font-semibold">
              {total === null
                ? t("De confirmat după transport", "To be confirmed after shipping")
                : money(total)}
            </dd>
          </dl>
          <label className="flex gap-2 text-sm">
            <input
              type="checkbox"
              checked={approved}
              onChange={(e) => onApprove(e.target.checked)}
            />
            {total === null
              ? t(
                  "Confirm această revizie și subtotalul; transportul rămâne de confirmat.",
                  "I approve this revision and subtotal; shipping is yet to be confirmed.",
                )
              : t(
                  "Confirm această revizie și totalul afișat.",
                  "I approve this revision and the displayed total.",
                )}
          </label>
        </>
      )}
    </section>
  );
}
