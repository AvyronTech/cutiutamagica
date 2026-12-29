import { describe, it, expect } from "vitest";
import { financeAccess, financePath, invoicePath, readFinanceWorkspace } from "./finance-workspace";
const billing = ["orders.read", "operations.read"];
const all = [...billing, "reports.read", "integrations.read"];
describe("Financiar și facturare", () => {
  it("keeps invoice links, defaults to the overview and only marks the visible source", () => {
    expect(financeAccess(all, invoicePath, undefined)).toMatchObject({
      active: "invoices",
      activity: invoicePath,
      landing: financePath,
    });
    expect(financeAccess(all, financePath, undefined).active).toBe("overview");
    expect(financeAccess(all, financePath, "collections").activity).toBeUndefined();
    expect(financeAccess(all, financePath, "invoices").activity).toBe(invoicePath);
    expect(financeAccess(all, invoicePath, "payments").activity).toBe(financePath);
  });
  it("does not grant access through query strings or mixed roles", () => {
    expect(financeAccess(billing, invoicePath, "overview")).toMatchObject({
      active: "invoices",
      tabs: ["collections", "invoices"],
      landing: invoicePath,
    });
    expect(financeAccess(["reports.read"], financePath, "invoices").tabs).toEqual(["overview"]);
    expect(financeAccess(["orders.read"], invoicePath, "invoices").active).toBeUndefined();
    expect(financeAccess(all, financePath, "payments").tabs).toHaveLength(4);
  });
  it("keeps shared filters without replacing display preferences on entry", () => {
    expect(readFinanceWorkspace({ tab: "collections", currency: "EUR", days: "90" })).toEqual({
      tab: "collections",
      currency: "EUR",
      days: 90,
    });
    expect(readFinanceWorkspace({ tab: "other", currency: "?", days: 2 })).toEqual({
      tab: undefined,
      currency: "RON",
      days: 30,
    });
    expect(readFinanceWorkspace({}).days).toBeUndefined();
  });
});
