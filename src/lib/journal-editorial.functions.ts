import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";
import { authenticateAdminRequest, assertPermission, requireAdminAuth } from "@/lib/admin-auth";
import { readAdminSessionToken } from "@/lib/admin-password-auth-service";
import { listPublicCatalog } from "@/server/db/catalog.repository";
import { journalArticles } from "@/features/journal/content";
import { journalCtaProblem } from "@/features/journal/cta";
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
    const [drafts, catalog] = await Promise.all([
      listJournalDrafts(env.DB),
      listPublicCatalog(env.DB),
    ]);
    const products = catalog.map((p) => ({ slug: p.slug, name: p.name }));
    return {
      drafts,
      products,
      legacyCtaIssues: journalArticles.flatMap((article) => {
        const problem = journalCtaProblem(article.cta, products);
        return problem ? [{ id: article.id, title: article.copy.ro.title, problem }] : [];
      }),
    };
  });
