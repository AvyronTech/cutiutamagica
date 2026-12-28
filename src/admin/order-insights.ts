import { formatDay } from "@/lib/analytics-report";
import type { AnalyticsDays } from "@/lib/analytics-report";

export type Indicator = "orders" | "value" | "delivered" | "cancelled" | "returned";
type Daily = {
  day: string;
  currency: string;
  registered: number;
  cancelled: number;
  returned: number;
  delivered: number;
  ordered: number;
};
const dayMs = 86_400_000;
const empty = () => ({ orders: 0, value: 0, delivered: 0, returned: 0, cancelled: 0 });
type Counts = ReturnType<typeof empty>;
function sum(a: Counts, b: Counts): Counts {
  return {
    orders: a.orders + b.orders,
    delivered: a.delivered + b.delivered,
    cancelled: a.cancelled + b.cancelled,
    returned: a.returned + b.returned,
    value: Math.round((a.value + b.value) * 100) / 100,
  };
}
export function orderSeries(
  startDay: string,
  days: AnalyticsDays,
  rows: Daily[],
  currency: string,
) {
  const start = Date.parse(startDay);
  const items = Array.from({ length: days }, (_, index) => ({
    day: new Date(start + index * dayMs).toISOString().slice(0, 10),
    counts: empty(),
  }));
  for (const row of rows) {
    if (row.currency !== currency) continue;
    const target = items[(Date.parse(row.day) - start) / dayMs];
    if (!target) continue;
    target.counts = sum(target.counts, {
      orders: row.registered - row.cancelled,
      value: row.ordered,
      delivered: row.delivered,
      cancelled: row.cancelled,
      returned: row.returned,
    });
  }
  let total = empty();
  const points = items.map(({ day, counts }) => {
    total = sum(total, counts);
    return { day, counts, total };
  });
  return {
    points,
    total,
    average: total.orders ? total.value / total.orders : null,
    activeDays: points.filter((p) => p.counts.orders > 0).length,
  };
}
export type OrderSeries = ReturnType<typeof orderSeries>;
const localDate = new Intl.DateTimeFormat("ro-RO", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Europe/Bucharest",
});
const localTime = new Intl.DateTimeFormat("ro-RO", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Bucharest",
  hourCycle: "h23",
});
export function orderMoment(placed: string) {
  if (!placed || !Number.isFinite(Date.parse(placed))) return "Dată indisponibilă";
  if (placed.length === 10) return localDate.format(new Date(placed));
  const when = new Date(
    /[Zz]$|[+-]\d\d:?\d\d$/.test(placed) ? placed : placed.replace(" ", "T") + "Z",
  );
  return Number.isNaN(when.getTime())
    ? "Dată indisponibilă"
    : localDate.format(when) + " · " + localTime.format(when);
}

const shortDay = new Intl.DateTimeFormat("ro-RO", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
export const shortOrderDay = (day: string) => shortDay.format(new Date(day));
export function rangeLabel(series: OrderSeries) {
  const first = series.points[0].day,
    last = series.points[series.points.length - 1].day;
  return (
    (first.slice(0, 4) === last.slice(0, 4) ? shortOrderDay(first) : formatDay(first)) +
    " – " +
    formatDay(last)
  );
}
