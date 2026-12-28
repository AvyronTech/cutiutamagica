import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { assertPermission, requireAdminAuth } from "@/lib/admin-auth";
import {
  readBillingOrderActivity,
  readCourierActivity,
} from "@/server/services/commerce-admin-insights";
import { listAdminInvoiceArchive } from "@/server/db/commerce-operations.repository";
import { samedayCredentials } from "@/server/integrations/sameday";
import type { CommerceEnv } from "@/server/integrations/provider-runtime";

const periodInput = z.object({ days: z.union([z.literal(7), z.literal(30), z.literal(90)]) });

export const getAdminBillingActivity = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .validator(
    z.object({
      days: z.number().int().min(1).max(90),
      endDay: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
    }),
  )
  .handler(({ context, data }) => {
    assertPermission(context.admin, "orders.read");
    assertPermission(context.admin, "operations.read");
    return readBillingOrderActivity(env.DB, data.days, new Date(), data.endDay);
  });

export const getAdminCourierActivity = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .validator(periodInput)
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "orders.read");
    assertPermission(context.admin, "operations.read");
    return {
      ...(await readCourierActivity(env.DB, data.days)),
      tracking: { samedayConfigured: Boolean(samedayCredentials(env as CommerceEnv)) },
    };
  });

export const getAdminInvoiceArchive = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .validator(
    z.object({
      before: z.object({ createdAt: z.string().min(1).max(40), id: z.string().min(1).max(128) }),
    }),
  )
  .handler(({ context, data }) => {
    assertPermission(context.admin, "orders.read");
    assertPermission(context.admin, "operations.read");
    return listAdminInvoiceArchive(env.DB, data.before);
  });
