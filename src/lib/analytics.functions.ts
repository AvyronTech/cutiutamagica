import { credentialStatuses } from "@/server/services/growth-settings";
import type { CommerceEnv } from "@/server/integrations/provider-runtime";
import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { assertPermission, requireAdminAuth } from "./admin-auth";
import {
  readAnalyticsOverview,
  readDashboardOrderTrend,
  readStatisticsBoard,
} from "@/server/services/analytics-overview";
export const getAnalyticsOverview = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .validator(z.object({ days: z.union([z.literal(7), z.literal(30), z.literal(90)]) }))
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "reports.read");
    return readAnalyticsOverview(env.DB, data.days);
  });

export const getDashboardOrderTrend = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .validator(
    z.object({
      days: z.union([z.literal(7), z.literal(30), z.literal(90)]),
      source: z.enum(["all", "website", "marketplaces"]),
    }),
  )
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "dashboard.read");
    return readDashboardOrderTrend(env.DB, data.days, data.source);
  });

export const getStatisticsBoard = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .validator(z.object({ days: z.union([z.literal(7), z.literal(30), z.literal(90)]) }))
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "reports.read");
    const [report, google] = await Promise.all([
      readStatisticsBoard(env.DB, data.days),
      context.admin.permissions.includes("integrations.read")
        ? credentialStatuses(env as CommerceEnv).then(
            (rows) => rows.find((r) => r.provider === "google")?.configured ?? false,
          )
        : null,
    ]);
    return { ...report, googleConfigured: google };
  });
