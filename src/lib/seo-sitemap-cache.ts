import type { JournalArticle } from "@/features/journal/types";
import { safeErrorMetadata } from "@/server/security/logging";
import {
  renderProductSitemap,
  renderSitemap,
  renderTextSitemap,
  type SitemapProduct,
} from "@/lib/seo-sitemap";

const CACHE_KEY = "seo:sitemap:documents:v15";
const PREVIOUS_CACHE_KEY = "seo:sitemap:documents:v14";
const FRESH_FOR_MS = 15 * 60 * 1000;
const RETAIN_FOR_SECONDS = 7 * 24 * 60 * 60;

type SitemapCache = {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options: { expirationTtl: number }): Promise<void>;
};
type CachedSitemap = {
  generatedAt: number;
  revision?: number | string;
  xml: string;
  productsXml: string;
  text: string;
};

function parseCachedSitemap(value: string | null): CachedSitemap | null {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== "object") return null;
    const record = parsed as Partial<CachedSitemap>;
    return typeof record.xml === "string" &&
      record.xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset ') &&
      record.xml.endsWith("</urlset>") &&
      typeof record.generatedAt === "number" &&
      Number.isFinite(record.generatedAt) &&
      typeof record.productsXml === "string" &&
      record.productsXml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset ') &&
      record.productsXml.endsWith("</urlset>") &&
      typeof record.text === "string" &&
      record.text.startsWith("https://cutiutamagica.eu/") &&
      record.text.endsWith("\n")
      ? {
          generatedAt: record.generatedAt,
          revision: record.revision,
          xml: record.xml,
          productsXml: record.productsXml,
          text: record.text,
        }
      : null;
  } catch {
    return null;
  }
}

export async function loadSitemap(
  cache: SitemapCache,
  loadProducts: () => Promise<SitemapProduct[]>,
  now = Date.now(),
  revision?: number | string,
  loadArticles: () => Promise<JournalArticle[]> = async () => [],
): Promise<{ xml: string; productsXml: string; text: string; stale: boolean }> {
  let cached: CachedSitemap | null = null;
  try {
    cached = parseCachedSitemap(await cache.get(CACHE_KEY));
  } catch (error) {
    console.warn("sitemap.cache_read_failed", safeErrorMetadata(error));
  }

  if (
    cached &&
    now >= cached.generatedAt &&
    now - cached.generatedAt < FRESH_FOR_MS &&
    (revision === undefined || cached.revision === revision)
  ) {
    return { xml: cached.xml, productsXml: cached.productsXml, text: cached.text, stale: false };
  }

  try {
    const [products, extra] = await Promise.all([loadProducts(), loadArticles()]);
    const xml = renderSitemap(products, extra);
    const productsXml = renderProductSitemap(products);
    const text = renderTextSitemap(products, extra);
    try {
      await cache.put(
        CACHE_KEY,
        JSON.stringify({ generatedAt: now, revision, xml, productsXml, text }),
        {
          expirationTtl: RETAIN_FOR_SECONDS,
        },
      );
    } catch (error) {
      // A KV write failure must not make a valid sitemap unavailable.
      console.warn("sitemap.cache_write_failed", safeErrorMetadata(error));
    }
    return { xml, productsXml, text, stale: false };
  } catch (error) {
    if (!cached) {
      try {
        cached = parseCachedSitemap(await cache.get(PREVIOUS_CACHE_KEY));
      } catch {
        // Keep the original catalog error if neither cache generation can be read.
      }
    }
    if (cached) {
      console.warn("sitemap.catalog_read_failed_using_cache", safeErrorMetadata(error));
      return { xml: cached.xml, productsXml: cached.productsXml, text: cached.text, stale: true };
    }
    throw error;
  }
}
