import { createServerFn } from "@tanstack/react-start";
import { env } from "cloudflare:workers";
import { z } from "zod";
import { assertPermission, requireAdminAuth } from "@/lib/admin-auth";
import { readOrderMargin, readChannelMargins } from "@/server/services/order-margin";
export const getOrderMargin = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .validator(z.object({ id: z.string().min(1).max(200) }))
  .handler(({ context, data }) => {
    assertPermission(context.admin, "orders.read");
    assertPermission(context.admin, "dashboard.read");
    return readOrderMargin(env.DB, data.id);
  });
export const getChannelMargins = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .validator(
    z.object({
      days: z.union([z.literal(7), z.literal(30), z.literal(90)]),
      currency: z.string().regex(/^[A-Z]{3}$/),
    }),
  )
  .handler(({ context, data }) => {
    assertPermission(context.admin, "dashboard.read");
    return readChannelMargins(env.DB, data.days, data.currency);
  });
