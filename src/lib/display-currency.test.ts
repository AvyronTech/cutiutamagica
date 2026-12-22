import { describe, expect, it } from "vitest";
import {
  currencyForCountry,
  displayMinorUnits,
  formatDisplayMoney,
  parseEcbRate,
  validDisplayRate,
} from "./display-currency";
import { defaultStorePreferences, readStorePreferences } from "./store-preferences";
const now = Date.parse("2026-12-14T12:00:00Z");
const rate = { date: "2026-12-11", ronPerEuro: 5.3491 };
describe("indicative storefront currency", () => {
  it("reads the official feed regardless of attribute order", () => {
    expect(
      parseEcbRate(`<Cube time='2026-12-11'><Cube rate='5.3491' currency='RON'/></Cube>`, now),
    ).toEqual(rate);
  });
  it.each([
    "",
    "<Cube time='2026-12-11'><Cube currency='RON' rate='0'/></Cube>",
    "<Cube time='2026-12-11'><Cube currency='USD' rate='5.3491'/></Cube>",
    "x".repeat(65_537),
  ])("rejects unusable feeds", (xml) => {
    expect(() => parseEcbRate(xml, now)).toThrow();
  });
  it.each([
    null,
    {},
    { ...rate, date: "2026-12-01" },
    { ...rate, date: "2026-12-15" },
    { ...rate, date: "2026-02-31" },
    { ...rate, ronPerEuro: Infinity },
    { ...rate, ronPerEuro: -5 },
    { ...rate, ronPerEuro: "5.3491" },
  ])("rejects stale, future or invalid rates", (value) => {
    expect(validDisplayRate(value, now)).toBe(false);
  });
  it("accepts weekend publication gaps", () => {
    expect(validDisplayRate(rate, now)).toBe(true);
  });
  it("keeps RON amounts and existing language formatting", () => {
    expect(displayMinorUnits(11900, "RON", rate)).toBe(11900);
    expect(formatDisplayMoney(11900, "RON", null, false)).toBe("119 lei");
    expect(formatDisplayMoney(14492, "RON", null, true)).toBe("RON 144.92");
  });
  it("converts presentation to rounded euro cents only", () => {
    expect(displayMinorUnits(11900, "EUR", rate)).toBe(2225);
    expect(formatDisplayMoney(11900, "EUR", rate, false)).toBe("22,25 €");
    expect(formatDisplayMoney(11900, "EUR", rate, true)).toBe("€22.25");
    expect(formatDisplayMoney(11900, "EUR", null, false)).toBe("119 lei");
  });
  it.each([
    ["RO", "RON"],
    ["DE", "EUR"],
    ["US", "EUR"],
    ["GB", "EUR"],
    ["XX", "RON"],
    ["T1", "RON"],
    [null, "RON"],
    ["invalid", "RON"],
  ])("maps country %s to %s", (country, expected) => {
    expect(currencyForCountry(country)).toBe(expected);
  });
  it("keeps explicit currency overrides and sanitizes accessibility preferences", () => {
    expect(
      readStorePreferences({ currency: "USD", text: 900, contrast: "true", links: "<script>" }),
    ).toEqual(defaultStorePreferences);
    expect(readStorePreferences({ currency: "EUR", text: 2, contrast: true, links: true })).toEqual(
      { currency: "EUR", text: 2, contrast: true, links: true },
    );
    expect(readStorePreferences({ currency: "RON" }).currency).toBe("RON");
    expect(readStorePreferences({ text: 1 }).currency).toBeNull();
    expect(readStorePreferences(null)).toEqual(defaultStorePreferences);
  });
});
