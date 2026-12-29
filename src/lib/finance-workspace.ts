import { canOpenAdminPath } from "./admin-access-policy";
import { readFinanceSearch } from "./analytics-report";

export const financePath = "/admin/financiar";
export const invoicePath = "/admin/billing";
export const financeTitle = "Financiar și facturare";
const tabPaths = {
  overview: financePath,
  collections: invoicePath,
  invoices: invoicePath,
  payments: financePath,
} as const;
export type FinanceTab = keyof typeof tabPaths;
export const financeTabs = Object.keys(tabPaths) as FinanceTab[];
export function readFinanceWorkspace(input: Record<string, unknown>) {
  const values = readFinanceSearch(input);
  const tab = financeTabs.find((t) => t === input.tab);
  return { tab, currency: values.currency, days: input.days == null ? undefined : values.days };
}
export function financeAccess(permissions: readonly string[], path: string, requested: unknown) {
  const tabs = financeTabs.filter(
    (t) =>
      canOpenAdminPath(tabPaths[t], permissions) &&
      (t !== "payments" || permissions.includes("integrations.read")),
  );
  const active =
    tabs.find((t) => t === requested) ??
    (path === invoicePath && tabs.includes("invoices") ? "invoices" : tabs[0]);
  return {
    tabs,
    active,
    landing: tabs.includes("overview") ? financePath : tabs.length ? invoicePath : undefined,
    activity: active && active !== "collections" ? tabPaths[active] : undefined,
  };
}
