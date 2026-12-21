import { createServerFn } from "@tanstack/react-start";
import { env } from "cloudflare:workers";
import { z } from "zod";
import { assertPermission, requireAdminAuth } from "@/lib/admin-auth";
import { experiencePages } from "@/lib/storefront-navigation";
import { loadJournal } from "@/server/services/journal-editorial";
import { journalArticlePath } from "@/features/journal/logic";
import { journalLanguagePaths } from "@/features/journal/paths";

export const getStorefrontExperiences = createServerFn({ method: "GET" })
  .middleware([requireAdminAuth])
  .validator(z.object({ days: z.union([z.literal(7), z.literal(30), z.literal(90)]) }))
  .handler(async ({ data, context }) => {
    assertPermission(context.admin, "reports.read");
    const since = new Date(Date.now() - (data.days - 1) * 86_400_000).toISOString().slice(0, 10);
    const articles = await loadJournal(env.DB);
    const paths = [
      ...new Set([
        ...experiencePages.flatMap(({ ro, en }) => [ro, en]),
        ...Object.keys(journalLanguagePaths),
        ...Object.values(journalLanguagePaths),
        ...articles.flatMap((article) => [
          journalArticlePath(article, "ro"),
          journalArticlePath(article, "en"),
        ]),
      ]),
    ];
    const metrics = await env.DB.prepare(
      `SELECT path,event_name AS event,SUM(event_count) AS count,MAX(updated_at) AS lastActivity
      FROM growth_event_daily WHERE event_day>=? AND path IN (SELECT value FROM json_each(?))
      AND event_name IN ('page_view','navigation_click','checkout_start','audio_play','personalization_start') GROUP BY path,event_name`,
    )
      .bind(since, JSON.stringify(paths))
      .all<{ path: string; event: string; count: number; lastActivity: string }>();
    const orders = await env.DB.prepare(
      `SELECT o.order_status AS status,o.fulfillment_status AS fulfillment,o.payment_status AS payment,o.currency,
      COUNT(*) AS count,SUM(o.total_bani) AS totalBani,SUM(o.paid_bani-o.refunded_bani) AS receivedBani
      FROM orders o WHERE o.placed_at>=? AND EXISTS(SELECT 1 FROM order_tags t WHERE t.order_id=o.id AND t.tag IN ('gift_direct','gift_direct_en'))
      GROUP BY o.order_status,o.fulfillment_status,o.payment_status,o.currency`,
    )
      .bind(since)
      .all<{
        status: string;
        fulfillment: string;
        payment: string;
        currency: string;
        count: number;
        totalBani: number;
        receivedBani: number;
      }>();
    const seo = await env.DB.prepare(
      `SELECT path,severity,COUNT(*) AS count FROM seo_health_issues
      WHERE path IN (SELECT value FROM json_each(?)) AND resolved_at IS NULL GROUP BY path,severity`,
    )
      .bind(JSON.stringify(paths))
      .all<{ path: string; severity: string; count: number }>();
    const checks = await env.DB.prepare(
      `SELECT path,last_checked_at AS checkedAt,last_status AS status FROM seo_health_targets WHERE path IN (SELECT value FROM json_each(?))`,
    )
      .bind(JSON.stringify(paths))
      .all<{ path: string; checkedAt: number | null; status: number | null }>();
    return {
      articles,
      metrics: metrics.results,
      orders: orders.results,
      seo: seo.results,
      checks: checks.results,
    };
  });
