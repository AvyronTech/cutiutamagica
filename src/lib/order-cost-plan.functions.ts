import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { assertPermission, requireAdminAuth } from "@/lib/admin-auth";
import { savedOrderPlanInput } from "@/lib/order-cost-plan";
import {
  listOrderCostPlans,
  readOrderCostPlan,
  saveOrderCostPlan,
} from "@/server/db/order-cost-plan.repository";

export const getAdminOrderCostPlans = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(({ context }) => {
    assertPermission(context.admin, "reports.read");
    return listOrderCostPlans(env.DB, context.admin.id);
  });

export const getAdminOrderCostPlan = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .validator(z.object({ id: z.string().uuid() }))
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "reports.read");
    const plan = await readOrderCostPlan(env.DB, context.admin.id, data.id);
    if (!plan) throw new Error("Planul nu este disponibil în contul tău.");
    return plan;
  });

export const saveAdminOrderCostPlan = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(savedOrderPlanInput)
  .handler(({ context, data }) => {
    assertPermission(context.admin, "reports.read");
    return saveOrderCostPlan(env.DB, context.admin.id, data);
  });
