import { loadSitemap } from "@/lib/seo-sitemap-cache";
import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { env } from "cloudflare:workers";
import { listPublicCatalog } from "@/server/db/catalog.repository";

async function serveSitemap({ request }: { request: Request }) {
  try {
    const sitemap = await loadSitemap(env.CACHE, () => listPublicCatalog(env.DB));
    return new Response(request.method === "HEAD" ? null : sitemap.xml, {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": sitemap.stale
          ? "public, max-age=60, s-maxage=60"
          : "public, max-age=300, s-maxage=900",
        "X-Sitemap-Source": sitemap.stale ? "stale-cache" : "catalog-cache",
      },
    });
  } catch {
    return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

export const Route = createFileRoute("/sitemap.xml")({
  server: { handlers: { GET: serveSitemap, HEAD: serveSitemap } },
});
