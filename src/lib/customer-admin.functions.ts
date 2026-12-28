import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { assertPermission, requireAdminAuth } from "@/lib/admin-auth";
import {
  listAdminCustomerDirectory,
  readAdminCustomerDirectoryDetail,
  saveAdminCustomerAccount,
} from "@/server/db/customer-admin.repository";

const scope = z.enum(["orders", "registered"]);
const status = z.enum(["active", "blocked"]);
const id = z.string().min(1).max(128);

export const getAdminCustomers = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(
    z.object({
      scope: z.enum(["all", "both", "guests", "prospects"]),
      filter: z.enum(["any", "returning", "recent", "blocked", "active"]),
      sort: z.enum(["activity", "orders", "registration", "name"]),
      page: z.number().int().min(0).max(1000),
      search: z.string().trim().max(80),
    }),
  )
  .handler(({ context, data }) => {
    assertPermission(context.admin, "customers.read");
    return listAdminCustomerDirectory(env.DB, data);
  });

export const getAdminCustomerDetail = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .validator(z.object({ scope, id }))
  .handler(({ context, data }) => {
    assertPermission(context.admin, "customers.read");
    return readAdminCustomerDirectoryDetail(env.DB, data);
  });

export const updateAdminCustomerAccount = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(
    z.object({
      id,
      displayName: z.string().trim().min(2).max(60),
      status,
      expectedName: z.string().max(180),
      expectedStatus: status,
    }),
  )
  .handler(async ({ context, data }) => {
    const request = getRequest();
    if (request.headers.get("origin") !== new URL(request.url).origin)
      throw new Error("Origine nepermisă.");
    assertPermission(context.admin, "customers.read");
    assertPermission(context.admin, "customers.write");
    await saveAdminCustomerAccount(env.DB, context.admin.id, data);
    return { saved: true };
  });
