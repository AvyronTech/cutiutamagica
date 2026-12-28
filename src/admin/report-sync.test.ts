import { describe, it, expect } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { affectsReports, refreshTrafficReports, subscribeReportSync } from "./report-sync";
describe("reports follow operational changes", () => {
  it("invalidates cached reports after a successful operation without polling", async () => {
    const client = new QueryClient();
    client.setQueryData(["admin", "analytics", 30], { orders: 0 });
    client.setQueryData(["admin", "statistics"], { orders: 0 });
    client.setQueryData(["admin", "statistics-board", 90], {});
    const stop = subscribeReportSync(client);
    await client
      .getMutationCache()
      .build(client, { mutationFn: async () => ({ ok: true }) })
      .execute(undefined);
    expect(client.getQueryState(["admin", "analytics", 30])?.isInvalidated).toBe(true);
    expect(client.getQueryState(["admin", "statistics"])?.isInvalidated).toBe(true);
    expect(client.getQueryState(["admin", "statistics-board", 90])?.isInvalidated).toBe(true);
    expect(client.isFetching()).toBe(0);
    stop();
    client.clear();
  });
  it("refreshes all traffic windows and only rechecks search health for GSC", async () => {
    const client = new QueryClient();
    for (const days of [7, 30, 90]) client.setQueryData(["admin", "statistics-board", days], {});
    for (const key of [
      "seo-health-monitor",
      "account-vault",
      "marketing-orders-agent",
      "integrations",
      "growth",
      "customers",
    ])
      client.setQueryData(["admin", key], {});
    await refreshTrafficReports(client, "ga4");
    for (const days of [7, 30, 90])
      expect(client.getQueryState(["admin", "statistics-board", days])?.isInvalidated).toBe(true);
    expect(client.getQueryState(["admin", "seo-health-monitor"])?.isInvalidated).toBe(false);
    await refreshTrafficReports(client, "gsc");
    for (const key of [
      "seo-health-monitor",
      "account-vault",
      "marketing-orders-agent",
      "integrations",
      "growth",
    ])
      expect(client.getQueryState(["admin", key])?.isInvalidated).toBe(true);
    expect(client.getQueryState(["admin", "customers"])?.isInvalidated).toBe(false);
    expect(client.isFetching()).toBe(0);
    client.clear();
  });
  it("follows inventory and order invalidations without looping on reports themselves", async () => {
    const client = new QueryClient();
    client.setQueryData(["admin", "analytics", 7], {});
    client.setQueryData(["admin", "product-inventory", "p"], {});
    const stop = subscribeReportSync(client);
    await client.invalidateQueries({ queryKey: ["admin", "product-inventory"] });
    expect(client.getQueryState(["admin", "analytics", 7])?.isInvalidated).toBe(true);
    expect(affectsReports(["admin", "analytics", 7])).toBe(false);
    expect(affectsReports(["admin", "statistics"])).toBe(false);
    stop();
    client.clear();
  });
});
