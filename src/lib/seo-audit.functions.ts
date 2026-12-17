import { z } from "zod";
import { auditSeoCatalog } from "@/lib/seo-audit";
import { assertPermission, requireAdminAuth } from "@/lib/admin-auth";
import { listPublicCatalog } from "@/server/db/catalog.repository";
import { createServerFn } from "@tanstack/react-start";
import { env } from "cloudflare:workers";

export const getSeoAudit = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    assertPermission(context.admin, "reports.read");
    return auditSeoCatalog(await listPublicCatalog(env.DB));
  });

export const getSeoHealth = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    assertPermission(context.admin, "reports.read");
    const { readSeoHealth } = await import("@/server/services/seo-health-monitor");
    return {
      ...(await readSeoHealth(env.DB)),
      canRun: context.admin.permissions.includes("content.write"),
    };
  });

export const runSeoHealth = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(z.object({ path: z.string().min(1).max(512).optional() }))
  .handler(async ({ data, context }) => {
    assertPermission(context.admin, "reports.read");
    assertPermission(context.admin, "content.write");
    const { requestSeoHealthScan } = await import("@/server/services/seo-health-monitor");
    return requestSeoHealthScan(env, data.path);
  });
