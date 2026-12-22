export type DisplayCurrency = "RON" | "EUR";
/** Cloudflare's verified country determines the first-visit display preference. */
export function currencyForCountry(country: unknown): DisplayCurrency {
  return typeof country === "string" &&
    /^[A-Z]{2}$/.test(country) &&
    country !== "RO" &&
    country !== "XX"
    ? "EUR"
    : "RON";
}

export type DisplayExchangeRate = { ronPerEuro: number; date: string };
export const EXCHANGE_RATE_MAX_AGE = 7 * 86_400_000;

export function validDisplayRate(value: unknown, now = Date.now()): value is DisplayExchangeRate {
  if (!value || typeof value !== "object") return false;
  const { ronPerEuro, date } = value as DisplayExchangeRate;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const day = Date.parse(date + "T00:00:00Z");
  return (
    Number.isFinite(ronPerEuro) &&
    ronPerEuro >= 1 &&
    ronPerEuro <= 20 &&
    Number.isFinite(day) &&
    new Date(day).toISOString().slice(0, 10) === date &&
    day <= now &&
    now - day <= EXCHANGE_RATE_MAX_AGE
  );
}

export function parseEcbRate(xml: string, now = Date.now()): DisplayExchangeRate {
  if (xml.length > 65_536) throw new Error("Invalid exchange rate response");
  const date = xml.match(/\btime=['"](\d{4}-\d{2}-\d{2})['"]/)?.[1];
  const cube = xml.match(/<Cube\b[^>]*\bcurrency=['"]RON['"][^>]*\/?\s*>/)?.[0];
  const rate = {
    date: date ?? "",
    ronPerEuro: Number(cube?.match(/\brate=['"]([\d.]+)['"]/)?.[1]),
  };
  if (!validDisplayRate(rate, now)) throw new Error("No current official RON rate");
  return rate;
}

export function displayMinorUnits(
  bani: number,
  currency: DisplayCurrency,
  rate: DisplayExchangeRate | null,
) {
  return currency === "EUR" && rate ? Math.round(bani / rate.ronPerEuro) : Math.round(bani);
}

export function formatDisplayMoney(
  bani: number,
  currency: DisplayCurrency,
  rate: DisplayExchangeRate | null,
  english: boolean,
) {
  const eur = currency === "EUR" && rate !== null;
  const amount = (displayMinorUnits(bani, currency, rate) / 100).toLocaleString(
    english ? "en-GB" : "ro-RO",
    {
      minimumFractionDigits: eur ? 2 : 0,
      maximumFractionDigits: 2,
    },
  );
  return eur
    ? english
      ? `€${amount}`
      : `${amount} €`
    : english
      ? `RON ${amount}`
      : `${amount} lei`;
}
