import { publishedJournal } from "./services/journal-editorial";
import { renderGuideSitemap, renderSitemapIndex } from "@/lib/seo-sitemap";
import { renderLlmsTxt } from "@/lib/seo-llms";
import { loadSitemap } from "@/lib/seo-sitemap-cache";
import {
  catalogRevision,
  listSeoCatalog,
  storefrontSnapshotRevision,
} from "./seo-document-revisions";
import { safeErrorMetadata } from "./security/logging";

type DiscoveryBindings = Pick<Env, "CACHE" | "DB">;

export async function servePublicDiscovery(
  pathname: string,
  method: string,
  { CACHE, DB }: DiscoveryBindings,
  knownRevision?: string,
): Promise<Response> {
  const loadCatalog = () => listSeoCatalog(DB);
  const contentType = pathname.endsWith(".xml")
    ? "application/xml; charset=utf-8"
    : "text/plain; charset=utf-8";
  if (pathname === "/sitemap-index.xml" || pathname === "/sitemap.xml") {
    return new Response(method === "HEAD" ? null : `${renderSitemapIndex()}\n`, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=0, must-revalidate",
      },
    });
  }
  try {
    if (pathname === "/llms.txt") {
      return new Response(
        method === "HEAD" ? null : renderLlmsTxt(await loadCatalog(), await publishedJournal(DB)),
        {
          headers: {
            "Content-Type": contentType,
            "Cache-Control": "public, max-age=60, must-revalidate",
          },
        },
      );
    }

    if (pathname === "/sitemap-guides.xml")
      return new Response(
        method === "HEAD" ? null : renderGuideSitemap(await publishedJournal(DB)),
        {
          headers: {
            "Content-Type": contentType,
            "Cache-Control": "public,max-age=60,must-revalidate",
          },
        },
      );
    const revision =
      knownRevision ??
      (await storefrontSnapshotRevision(DB, pathname, "discovery").catch(() =>
        catalogRevision(DB).catch(() => undefined),
      ));
    const sitemap = await loadSitemap(CACHE, loadCatalog, Date.now(), revision, () =>
      publishedJournal(DB),
    );
    const content = pathname === "/sitemap-products.xml" ? sitemap.productsXml : sitemap.text;
    return new Response(method === "HEAD" ? null : content, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": sitemap.stale
          ? "public, max-age=60, s-maxage=60"
          : "public, max-age=60, must-revalidate",
        "X-Sitemap-Source": sitemap.stale ? "stale-cache" : "catalog-cache",
      },
    });
  } catch (error) {
    console.warn("discovery.catalog_read_failed", {
      document: pathname,
      ...safeErrorMetadata(error),
    });
    return new Response(method === "HEAD" ? null : "Temporarily unavailable", {
      status: 503,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "Retry-After": "60",
      },
    });
  }
}
