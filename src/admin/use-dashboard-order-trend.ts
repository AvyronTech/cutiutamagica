import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useWorkspaceActive } from "@/admin/workspace-activity";
import { getDashboardOrderTrend } from "@/lib/analytics.functions";
import type { AnalyticsDays } from "@/lib/analytics-report";

export type DashboardOrderSource = "all" | "website" | "marketplaces";

export const dashboardIntervals: ReadonlyArray<{ days: AnalyticsDays; label: string }> = [
  { days: 7, label: "7 zile" },
  { days: 30, label: "30 zile" },
  { days: 90, label: "3 luni" },
];

export function useDashboardOrderTrend(days: AnalyticsDays, source: DashboardOrderSource) {
  const fetchTrend = useServerFn(getDashboardOrderTrend);
  const active = useWorkspaceActive();
  return useQuery({
    queryKey: ["admin", "order-trend", days, source],
    queryFn: () => fetchTrend({ data: { days, source } }),
    enabled: active,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
}
