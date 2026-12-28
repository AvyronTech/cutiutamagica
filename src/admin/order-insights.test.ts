import { describe, expect, it } from "vitest";
import { orderMoment, orderSeries } from "./order-insights";

describe("order overview", () => {
  it("keeps currencies separate, fills inactive days and counts cancellations only once", () => {
    const base = {
      day: "2026-01-03",
      currency: "RON",
      registered: 3,
      cancelled: 1,
      ordered: 240.17,
      returned: 1,
      delivered: 1,
    };
    const data = orderSeries(
      "2025-12-30",
      7,
      [base, { ...base, currency: "EUR" }, { ...base, day: "2026-01-05", ordered: 120.12 }],
      "RON",
    );
    expect(data.points[0].counts.orders).toBe(0);
    expect(data.points[4].total.orders).toBe(2);
    expect(data.points[5].counts.orders).toBe(0);
    expect(data.points[5].total.value).toBe(240.17);
    expect(data.total).toEqual({
      orders: 4,
      value: 360.29,
      delivered: 2,
      cancelled: 2,
      returned: 2,
    });
    expect(data.activeDays).toBe(2);
    expect(orderSeries("2025-12-30", 90, [], "RON").average).toBeNull();
  });
  it("shows Bucharest time including summer time and day changes", () => {
    expect(orderMoment("2026-12-28T13:07:22Z")).toContain("15:07");
    expect(orderMoment("2026-07-28T22:07:22Z")).toMatch(/^29.*01:07$/);
    expect(orderMoment("2026-07-28 22:07:22")).toBe(orderMoment("2026-07-28T22:07:22Z"));
    expect(orderMoment("2026-07-28")).not.toContain(":");
    expect(orderMoment("")).toBe("Dată indisponibilă");
  });
});
