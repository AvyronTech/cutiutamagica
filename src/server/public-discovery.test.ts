import { beforeEach, describe, expect, it, vi } from "vitest";
import { servePublicDiscovery } from "./public-discovery";
import { publishedJournal } from "./services/journal-editorial";
import { listPublicCatalog } from "./db/catalog.repository";

vi.mock("./db/catalog.repository", () => ({ listPublicCatalog: vi.fn() }));
vi.mock("./services/journal-editorial", () => ({ publishedJournal: vi.fn() }));
const values = new Map<string, string>();
const bindings = {
  DB: {} as D1Database,
  CACHE: {
    get: async (key: string) => values.get(key) ?? null,
    put: async (key: string, value: string) => {
      values.set(key, value);
    },
  } as KVNamespace,
};

beforeEach(() => {
  values.clear();
  vi.mocked(listPublicCatalog).mockReset().mockResolvedValue([]);
  vi.mocked(publishedJournal).mockReset().mockResolvedValue([]);
});

describe("public discovery HTTP responses", () => {
  it.each([
    ["/sitemap-index.xml", "application/xml", "<sitemapindex"],
    ["/sitemap.xml", "application/xml", "<sitemapindex"],
    ["/sitemap-products.xml", "application/xml", "<urlset"],
    ["/sitemap-guides.xml", "application/xml", "<urlset"],
    ["/sitemap.txt", "text/plain", "https://cutiutamagica.eu/"],
    ["/llms.txt", "text/plain", "Cutiuța Magică"],
  ])("returns an independently served %s for GET and HEAD", async (path, type, content) => {
    const get = await servePublicDiscovery(path, "GET", bindings);
    const head = await servePublicDiscovery(path, "HEAD", bindings);
    expect(get.status).toBe(200);
    expect(head.status).toBe(200);
    expect(get.headers.get("content-type")).toContain(type);
    expect(head.headers.get("content-type")).toBe(get.headers.get("content-type"));
    expect(await get.text()).toContain(content);
    expect(await head.text()).toBe("");
  });

  it("serves the primary index without accessing the catalog or journal", async () => {
    const response = await servePublicDiscovery("/sitemap.xml", "GET", bindings);
    expect(response.status).toBe(200);
    const xml = await response.text();
    expect(xml.match(/<sitemap>/g)).toHaveLength(3);
    expect(xml).toContain("https://cutiutamagica.eu/sitemap-products.xml");
    expect(vi.mocked(listPublicCatalog)).not.toHaveBeenCalled();
    expect(vi.mocked(publishedJournal)).not.toHaveBeenCalled();
  });

  it("responds with a retryable 503 when neither D1 nor a cached sitemap is available", async () => {
    vi.mocked(listPublicCatalog).mockRejectedValueOnce(new Error("D1 unavailable"));
    const response = await servePublicDiscovery("/sitemap-products.xml", "GET", bindings);
    expect(response.status).toBe(503);
    expect(response.headers.get("retry-after")).toBe("60");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});
