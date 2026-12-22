import { ArrowLeftRight } from "lucide-react";
import { useStorePreferences } from "@/store/store-preferences-context";

export function CurrencyPreference({
  english,
  footer = false,
}: {
  english: boolean;
  footer?: boolean;
}) {
  const display = useStorePreferences();
  if (!display) return null;
  const { selectedCurrency, update, rateState } = display;
  const next = selectedCurrency === "RON" ? "EUR" : "RON";
  return (
    <button
      type="button"
      className={footer ? "magic-footer-currency" : "atelier-menu-currency"}
      aria-label={
        english
          ? `Display currency: ${selectedCurrency}. Switch to ${next}`
          : `Moneda afișată: ${selectedCurrency}. Schimbă în ${next}`
      }
      aria-busy={selectedCurrency === "EUR" && rateState === "loading"}
      onClick={() => update({ currency: next })}
    >
      <ArrowLeftRight size={14} aria-hidden />
      <span data-active={selectedCurrency === "RON"}>RON</span>
      <span aria-hidden>/</span>
      <span data-active={selectedCurrency === "EUR"}>EUR</span>
    </button>
  );
}

export function CurrencyRateNotice({
  english,
  footer = false,
}: {
  english: boolean;
  footer?: boolean;
}) {
  const display = useStorePreferences();
  if (!display || display.selectedCurrency !== "EUR") return null;
  const { rate, rateState } = display;
  const date = rate
    ? new Date(`${rate.date}T12:00:00Z`).toLocaleDateString(english ? "en-GB" : "ro-RO", {
        timeZone: "UTC",
      })
    : "";
  return (
    <p className={footer ? "magic-footer-rate" : "atelier-menu-rate"} role="status">
      {rate ? (
        <>
          {english ? "Indicative ECB rate" : "Curs orientativ BCE"} · 1 EUR ={" "}
          {rate.ronPerEuro.toLocaleString(english ? "en-GB" : "ro-RO", {
            maximumFractionDigits: 4,
          })}{" "}
          RON · {date}. {english ? "Payment in RON." : "Plata în RON."}
        </>
      ) : rateState === "unavailable" ? (
        english ? (
          "Rate unavailable. Prices are shown in RON."
        ) : (
          "Curs indisponibil. Prețurile sunt afișate în RON."
        )
      ) : english ? (
        "Checking the official exchange rate…"
      ) : (
        "Verificăm cursul oficial…"
      )}
    </p>
  );
}

export function IndicativePriceNote({
  english,
  className,
}: {
  english: boolean;
  className?: string;
}) {
  const display = useStorePreferences();
  return display?.currency === "EUR" ? (
    <small className={className ?? "indicative-price-note"}>
      {english ? "Indicative EUR · payment in RON" : "EUR orientativ · plata în RON"}
    </small>
  ) : null;
}
