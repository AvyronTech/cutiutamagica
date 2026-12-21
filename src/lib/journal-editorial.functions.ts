import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";
import { authenticateAdminRequest, assertPermission, requireAdminAuth } from "@/lib/admin-auth";
import { readAdminSessionToken } from "@/lib/admin-password-auth-service";
import { listPublicCatalog } from "@/server/db/catalog.repository";
import { listJournalDrafts, loadJournal } from "@/server/services/journal-editorial";
export const getJournalPublicData = createServerFn({ method: "GET" }).handler(async () => {
  const request = getRequest();
  let canEdit = false;
  if (readAdminSessionToken(request)) {
    setResponseHeader("cache-control", "private,no-store");
    try {
      const admin = await authenticateAdminRequest(request, env);
      assertPermission(admin, "marketing.write");
      canEdit = true;
    } catch {
      /* Anonymous/expired identity */
    }
  }
  return { articles: await loadJournal(env.DB), canEdit };
});
export const getJournalDrafts = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .handler(async ({ context }) => {
    assertPermission(context.admin, "marketing.write");
    return {
      drafts: await listJournalDrafts(env.DB),
      products: (await listPublicCatalog(env.DB)).map((p) => ({ slug: p.slug, name: p.name })),
    };
  });
