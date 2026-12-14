export const MAGIC_EXPRESS_TIME_ZONE = "Europe/Bucharest";
const DAY_MS = 86_400_000;
const merchantDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: MAGIC_EXPRESS_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const fixedHolidays = new Set([
  "01-01",
  "01-02",
  "01-06",
  "01-07",
  "01-24",
  "05-01",
  "06-01",
  "08-15",
  "11-30",
  "12-01",
  "12-25",
  "12-26",
]);

/** A merchant calendar day, independent of the visitor/server time zone. */
export function bucharestDay(now = new Date()): string {
  const parts = merchantDay.formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function civilDate(day: string): Date {
  const date = new Date(`${day}T12:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day)
    throw new RangeError("Invalid delivery reference day.");
  return date;
}

/** Julian computus, converted to Gregorian civil dates for the RO calendar. */
function orthodoxEaster(year: number): number {
  const d = (19 * (year % 19) + 15) % 30;
  const e = (2 * (year % 4) + 4 * (year % 7) - d + 34) % 7;
  const month = Math.floor((d + e + 114) / 31);
  const day = ((d + e + 114) % 31) + 1;
  const correction = Math.floor(year / 100) - Math.floor(year / 400) - 2;
  return Date.UTC(year, month - 1, day + correction, 12);
}

function workingDay(date: Date): boolean {
  if (date.getUTCDay() === 0 || date.getUTCDay() === 6) return false;
  if (fixedHolidays.has(date.toISOString().slice(5, 10))) return false;
  const easter = orthodoxEaster(date.getUTCFullYear());
  // Good Friday, Easter Monday and Pentecost Monday. Sundays are excluded above.
  return ![-2, 1, 50].some((offset) => date.getTime() === easter + offset * DAY_MS);
}

/** Count two subsequent working days; never include the reference day itself. */
export function magicExpressDeliveryDay(referenceDay: string, workingDays: 1 | 2 = 2): string {
  const date = civilDate(referenceDay);
  let remaining = workingDays;
  while (remaining > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (workingDay(date)) remaining--;
  }
  return date.toISOString().slice(0, 10);
}

export function formatMagicExpressDay(day: string, language: "ro" | "en"): string {
  const parts = new Intl.DateTimeFormat(language === "en" ? "en-GB" : "ro-RO", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).formatToParts(civilDate(day));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)!.value;
  // Keep punctuation identical across the Worker's and browser's ICU versions.
  return `${part("weekday")}, ${part("day")} ${part("month")}`;
}
