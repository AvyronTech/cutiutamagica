import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { assertPermission, requireAdminAuth } from "@/lib/admin-auth";
import { shippingCostInput } from "./shipping-costs";
import { readShippingCosts, saveShippingCost } from "@/server/services/shipping-costs";
import { assertSameOrigin } from "@/server/security/policy";
export const getAdminShippingCosts = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(({ context }) => {
    assertPermission(context.admin, "orders.read");
    assertPermission(context.admin, "operations.read");
    return readShippingCosts(env.DB);
  });
export const saveAdminShippingCost = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(shippingCostInput)
  .handler(({ context, data }) => {
    assertSameOrigin(getRequest());
    assertPermission(context.admin, "orders.write");
    assertPermission(context.admin, "operations.read");
    return saveShippingCost(env.DB, data, context.admin.id);
  });
