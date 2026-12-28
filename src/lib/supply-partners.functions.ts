import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { assertPermission, requireAdminAuth } from "./admin-auth";
import { assertSameOrigin } from "@/server/security/policy";
import { listSupplyPartners, saveSupplyPartner } from "@/server/db/supply-partners.repository";
import { partnerSchema } from "./supply-partners";

export const getSupplyDirectory = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    assertPermission(context.admin, "inventory.read");
    return listSupplyPartners(env.DB);
  });
export const saveDirectoryEntry = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(partnerSchema)
  .handler(async ({ context, data }) => {
    assertSameOrigin(getRequest());
    assertPermission(context.admin, "inventory.read");
    assertPermission(context.admin, "inventory.write");
    return saveSupplyPartner(env.DB, data, context.admin.id);
  });
