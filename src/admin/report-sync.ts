import type { QueryClient, QueryKey } from "@tanstack/react-query";
const sources = new Set([
  "orders",
  "products",
  "product-inventory",
  "shipping-insights",
  "commerce-operations",
  "business-hub",
  "growth",
  "marketing",
  "social-dashboard",
  "returns",
  "newsletter",
  "dashboard",
]);
export function affectsReports(key: QueryKey) {
  return key[0] === "identification" || (key[0] === "admin" && sources.has(String(key[1])));
}
/** Invalidations mark inactive reports stale; they do not poll hidden screens. */
export function subscribeReportSync(client: QueryClient) {
  const invalidate = () => {
    void Promise.all(
      [
        "analytics",
        "statistics",
        "statistics-board",
        "traffic",
        "billing-activity",
        "courier-activity",
      ].map((name) =>
        client.invalidateQueries({ queryKey: ["admin", name] }, { cancelRefetch: false }),
      ),
    );
  };
  const mutation = client.getMutationCache().subscribe((event) => {
    if (event.type === "updated" && event.action.type === "success") invalidate();
  });
  const query = client.getQueryCache().subscribe((event) => {
    if (
      event.type === "updated" &&
      event.action.type === "invalidate" &&
      affectsReports(event.query.queryKey)
    )
      invalidate();
  });
  return () => {
    mutation();
    query();
  };
}

// An access failure also changes connection health. Refetch the board even
// when another source was still loading when this import completed.
export async function refreshTrafficReports(client: QueryClient, source: "gsc" | "ga4") {
  const keys = [
    "growth",
    "commerce-operations",
    "integrations",
    ...(source === "gsc"
      ? ["seo-audit", "seo-health-monitor", "marketing-orders-agent", "account-vault"]
      : []),
    "statistics-board",
    "analytics",
    "traffic",
  ];
  await Promise.all(keys.map((name) => client.invalidateQueries({ queryKey: ["admin", name] })));
}
