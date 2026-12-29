import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { assertPermission, requireAdminAuth } from "./admin-auth";
import { newsletterSearch } from "./newsletter";
export const getNewsletterSubscribers = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .validator(newsletterSearch)
  .handler(async ({ context, data }) => {
    assertPermission(context.admin, "marketing.read");
    const { subscribers } = await import("@/server/services/newsletter");
    return subscribers(env.DB, data);
  });
