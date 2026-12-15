import { describe, expect, it } from "vitest";
import { bucharestDay, formatMagicExpressDay, magicExpressDeliveryDay } from "./magic-express";

describe("Magic Express merchant calendar", () => {
  it.each([
    ["2026-12-14", "2026-12-16"], // Monday: the day of the request is not counted.
    ["2026-12-17", "2026-12-21"],
    ["2026-12-18", "2026-12-22"],
    ["2026-12-19", "2026-12-22"],
    ["2026-12-20", "2026-12-22"],
    ["2026-12-24", "2026-12-29"], // Christmas/weekend.
    ["2026-12-25", "2026-12-29"],
    ["2026-12-31", "2027-01-05"], // Year boundary.
    ["2027-01-04", "2027-01-08"], // 6/7 January.
    ["2026-11-27", "2026-12-03"], // 30 November/1 December.
    ["2026-04-09", "2026-04-15"], // Good Friday/Easter Monday.
    ["2027-04-29", "2027-05-05"],
    ["2028-04-13", "2028-04-19"],
    ["2026-05-29", "2026-06-03"], // Pentecost Monday/Children's Day.
    ["2027-03-26", "2027-03-30"], // DST weekend.
  ])("%s → %s after two working days", (reference, expected) => {
    expect(magicExpressDeliveryDay(reference)).toBe(expected);
  });

  it("uses Romanian midnight in winter and summer, regardless of the host time zone", () => {
    expect(bucharestDay(new Date("2026-12-13T21:59:59Z"))).toBe("2026-12-13");
    expect(bucharestDay(new Date("2026-12-13T22:00:00Z"))).toBe("2026-12-14");
    expect(bucharestDay(new Date("2027-07-01T20:59:59Z"))).toBe("2027-07-01");
    expect(bucharestDay(new Date("2027-07-01T21:00:00Z"))).toBe("2027-07-02");
  });

  it("formats the actual day in Romanian and English", () => {
    expect(formatMagicExpressDay("2026-12-16", "ro")).toBe("miercuri, 16 decembrie");
    expect(formatMagicExpressDay("2026-12-16", "en")).toBe("Wednesday, 16 December");
  });

  it.each(["invalid", "2026-02-31"])("rejects invalid civil days without looping: %s", (day) => {
    expect(() => magicExpressDeliveryDay(day)).toThrow(RangeError);
  });
});

it("counts one working day for priority while retaining the standard two-day estimate", () => {
  expect(magicExpressDeliveryDay("2026-12-24", 1)).toBe("2026-12-28");
  expect(magicExpressDeliveryDay("2026-12-24")).toBe("2026-12-29");
});

it("counts four working days for the kitten estimate across Christmas and the weekend", () => {
  expect(magicExpressDeliveryDay("2026-12-23", 4)).toBe("2026-12-30");
});
