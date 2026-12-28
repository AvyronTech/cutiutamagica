import { expect, it } from "vitest";
import { billingPeriod, summarizeBilling, type BillingRow, emptyBilling } from "./billing-analysis";
it("validates billing ranges and includes both end dates, including a leap day", () => {
  const now = new Date("2026-03-10T12:15:40Z");
  expect(billingPeriod(2, now, "2024-02-29")).toMatchObject({
    startDay: "2024-02-28",
    until: "2024-03-01T00:00:00.000Z",
  });
  for (const end of ["2026-03-11", "2026-02-29", "invalid"])
    expect(() => billingPeriod(1, now, end)).toThrow();
  expect(() => billingPeriod(91, now)).toThrow();
});
it("keeps currencies, daily series and nested channel filters consistent", () => {
  const amounts = { ...emptyBilling(), orders: 1, ordered: 110.33, collected: 110.33 };
  const row: BillingRow = {
    ...amounts,
    day: "2026-11-30",
    currency: "RON",
    channel: "website",
    name: "Site",
    payments: { stripe: amounts },
  };
  const rows = [
    row,
    { ...row, day: "2026-12-02" },
    { ...row, currency: "EUR" },
    { ...row, channel: "emag", payments: { kyc: amounts } },
  ];
  const r = summarizeBilling(rows, row.day, 3, "RON", "website", "stripe");
  expect(r.total.orders).toBe(2);
  expect(r.points.map((p) => p.total.ordered)).toEqual([110.33, 110.33, 220.66]);
  expect(r.channels.find((c) => c.code === "emag")?.orders).toBe(1);
  expect(r.payments.find((p) => p.code === "kyc")?.orders).toBe(0);
  expect(summarizeBilling(rows, row.day, 3, "RON", "all", "all").total.collected).toBe(330.99);
  expect(summarizeBilling(rows, row.day, 3, "EUR", "all", "kyc").total.orders).toBe(0);
});
