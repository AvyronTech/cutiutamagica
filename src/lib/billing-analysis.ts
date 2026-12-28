export const salesChannels = [
  { code: "website", name: "Magazin online" },
  { code: "emag", name: "eMAG" },
  { code: "trendyol", name: "Trendyol" },
];
export const paymentRoutes = [
  { code: "stripe", name: "Stripe", description: "Plată online" },
  { code: "netopia", name: "NETOPIA", description: "În curând" },
  { code: "kyc", name: "KYC", description: "Comenzi eMAG" },
  { code: "payoneer", name: "Payoneer", description: "Comenzi Trendyol" },
  { code: "sameday", name: "SAMEDAY", description: "Ramburs / locker" },
  { code: "smartship", name: "SmartShip", description: "Ramburs / locker" },
  { code: "other", name: "Alte plăți", description: "Fără asociere certă" },
] as const;
export type PaymentRoute = (typeof paymentRoutes)[number]["code"];
export type BillingAmounts = {
  orders: number;
  ordered: number;
  collected: number;
  refunded: number;
  outstanding: number;
};
export type BillingRow = BillingAmounts & {
  day: string;
  channel: string;
  name: string;
  currency: string;
  payments: Partial<Record<PaymentRoute, BillingAmounts>>;
};
export const billingDayMs = 86_400_000;
export const utcDay = (time: number) => new Date(time).toISOString().slice(0, 10);
export function billingPeriod(days: number, now: Date, endDay?: string) {
  const today = utcDay(now.getTime()),
    end = endDay ?? today;
  const last = Date.parse(end + "T00:00:00Z");
  if (
    !Number.isInteger(days) ||
    days < 1 ||
    days > 90 ||
    !Number.isFinite(last) ||
    utcDay(last) !== end ||
    end > today ||
    end < "2000-01-01"
  )
    throw new Error("Interval de facturare invalid");
  const start = last - (days - 1) * billingDayMs;
  return {
    startDay: utcDay(start),
    endDay: end,
    from: new Date(start).toISOString(),
    until: new Date(Math.min(now.getTime() + 1, last + billingDayMs)).toISOString(),
  };
}
export const emptyBilling = (): BillingAmounts => ({
  orders: 0,
  ordered: 0,
  collected: 0,
  refunded: 0,
  outstanding: 0,
});
export const billingKeys = ["orders", "ordered", "collected", "refunded", "outstanding"] as const;
export function addBilling(target: BillingAmounts, source: BillingAmounts) {
  for (const key of billingKeys)
    target[key] = (Math.round(target[key] * 100) + Math.round(source[key] * 100)) / 100;
}
export function summarizeBilling(
  rows: BillingRow[],
  from: string,
  days: number,
  currency: string,
  channel: string,
  route: PaymentRoute | "all",
) {
  const day0 = Date.parse(from);
  const daily = Array.from({ length: days }, (_, i) => ({
    day: utcDay(day0 + i * billingDayMs),
    counts: emptyBilling(),
  }));
  const channels = new Map(salesChannels.map((c) => [c.code, { ...c, ...emptyBilling() }]));
  const payments = new Map(paymentRoutes.map((c) => [c.code, { ...c, ...emptyBilling() }]));
  for (const row of rows) {
    const cell = daily[(Date.parse(row.day) - day0) / billingDayMs];
    if (!cell || row.currency !== currency) continue;
    const source = channels.get(row.channel) ?? {
      code: row.channel,
      name: row.name,
      ...emptyBilling(),
    };
    addBilling(source, row);
    channels.set(row.channel, source);
    if (channel !== "all" && row.channel !== channel) continue;
    for (const [key, totals] of payments) {
      const item = row.payments[key];
      if (!item) continue;
      addBilling(totals, item);
      if (route === "all" || key === route) addBilling(cell.counts, item);
    }
  }
  const total = emptyBilling();
  const points = daily.map((p) => {
    addBilling(total, p.counts);
    return { ...p, total: { ...total } };
  });
  return {
    points,
    total,
    channels: [...channels.values()],
    payments: [...payments.values()].filter(
      (p) => p.code !== "other" || p.orders > 0 || route === "other",
    ),
  };
}
