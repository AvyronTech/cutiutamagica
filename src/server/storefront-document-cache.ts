import { editorialArticles, editorialArticlePath } from "@/data/editorial-articles";
import { giftGuides } from "@/data/gift-guides";
import { englishPaths, languagePair } from "@/lib/store-languages";

// Only anonymous canonical pages. Gift selections and drafts must bypass shared storage.
const giftDocuments = new Set([
  "/cadouri",
  "/ghid-cadouri-personalizate",
  "/cadouri-din-strainatate",
  "/asistent-cadouri",
  "/mesaje-si-urari",
  "/felicitari-personalizate",
  ...giftGuides.map((guide) => "/cadouri/" + guide.slug),
  ...editorialArticles.map((article) => editorialArticlePath(article.slug)),
]);

const publicPaths = new Set([
  ...Object.keys(englishPaths).filter((path) => path !== "/cos" && path !== "/personalizeaza"),
  ...Object.values(englishPaths).filter(
    (path) => path !== "/en/cart" && path !== "/en/personalised-music-box",
  ),
  "/cadouri",
  "/despre-noi",
  "/magic-rewards",
  ...editorialArticles.map((article) => editorialArticlePath(article.slug)),
]);
const publicProductOrGuide =
  /^\/(?:produs-cutiuta-muzicala-|en\/music-box\/|cadouri\/)[a-z0-9]+(?:-[a-z0-9]+)*$/;
const productPath = /^\/(?:produs-cutiuta-muzicala-|en\/music-box\/)[a-z0-9]+(?:-[a-z0-9]+)*$/;
const journalPath = /^\/(?:jurnal|en\/journal)(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)?$/;
const discoveryPaths = new Set([
  "/sitemap-products.xml",
  "/sitemap-guides.xml",
  "/sitemap.txt",
  "/llms.txt",
]);
const shortCacheAge = 30;
// A revisioned snapshot can be reused globally without repeating React SSR for
// every Cloudflare location. Six hours bounds KV writes even on the Free plan.
const snapshotAge = 6 * 60 * 60;
const sharedPrefix = "storefront:document:v1:";
const attributionParams = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "utm_id",
  "gclid",
  "srsltid",
  "fbclid",
  "msclkid",
]);
const analyticsCookie = /^(?:_ga(?:_[A-Z0-9]+)?|_gid|_fbp|_fbc)=[\w.$%-]*$/;

type SnapshotKind = "static" | "home" | "commerce" | "journal" | "discovery";

/** Only routes with audited public dependencies receive the longer snapshot policy. */
export function storefrontSnapshotKind(pathname: string): SnapshotKind | null {
  const ro = languagePair(pathname)?.ro ?? pathname;
  if (discoveryPaths.has(pathname)) return "discovery";
  if (["/despre-cutiuta", "/despre-noi", "/cadouri-corporate"].includes(ro)) return "static";
  if (ro === "/") return "home";
  if (["/produse", "/melodii"].includes(ro) || productPath.test(pathname)) return "commerce";
  // The global revision includes related products, price schedules, shipping and promotions.
  if (giftDocuments.has(ro) && (pathname === ro || englishPaths[ro] === pathname))
    return "commerce";
  if (journalPath.test(pathname)) return "journal";
  return null;
}

export function storefrontDocumentKey(
  request: Request,
  releaseId: string,
  revalidateSnapshot = false,
): Request | null {
  const url = new URL(request.url);
  const kind = storefrontSnapshotKind(url.pathname);
  const discovery = kind === "discovery";
  if (
    url.origin !== "https://cutiutamagica.eu" ||
    (request.method !== "GET" && !(revalidateSnapshot && request.method === "HEAD")) ||
    (!publicPaths.has(url.pathname) && !publicProductOrGuide.test(url.pathname) && !kind)
  )
    return null;

  const headers = request.headers;
  const cookie = headers.get("cookie");
  // The actual browser keeps its full attribution URL; the SSR document is
  // identical to the clean canonical route and includes no tracking cookie.
  const allowsAttribution =
    (Boolean(kind) && !giftDocuments.has(languagePair(url.pathname)?.ro ?? url.pathname)) ||
    url.pathname === "/cadouri" ||
    (url.pathname.startsWith("/cadouri/") && giftDocuments.has(url.pathname));
  const allowedParam = (key: string) =>
    discovery ? key === "revision" : allowsAttribution && attributionParams.has(key);
  if (
    [...url.searchParams.keys()].some((key) => !allowedParam(key)) ||
    (cookie !== null &&
      (!allowsAttribution || !cookie.split(";").every((part) => analyticsCookie.test(part.trim()))))
  )
    return null;

  const destination = headers.get("sec-fetch-dest");
  const accept = headers.get("accept");
  const cacheControl = headers.get("cache-control") ?? "";
  if (
    (!discovery &&
      ((destination && destination !== "document") ||
        (accept && !accept.includes("text/html") && !accept.includes("*/*")))) ||
    ["authorization", "cf-access-jwt-assertion", "range", "x-tsr", "x-tss-serverfn"].some((key) =>
      headers.has(key),
    ) ||
    /\bno-store\b/i.test(cacheControl) ||
    (!revalidateSnapshot && /\b(?:no-cache|max-age=0)\b/i.test(cacheControl))
  )
    return null;

  url.search = "";
  url.searchParams.set("__cm_release", releaseId);
  return new Request(url);
}

export function cacheableStorefrontDocument(response: Response, discovery = false): boolean {
  const headers = response.headers;
  const contentType = headers.get("content-type") ?? "";
  return (
    response.status === 200 &&
    (discovery
      ? /^(?:application\/xml|text\/plain)\b/.test(contentType)
      : contentType.startsWith("text/html")) &&
    headers.get("x-sitemap-source") !== "stale-cache" &&
    !headers.has("set-cookie") &&
    !headers.has("location") &&
    !headers.has("x-robots-tag") &&
    !/\b(?:private|no-store|no-cache)\b/i.test(headers.get("cache-control") ?? "") &&
    (headers.get("vary") ?? "")
      .split(",")
      .every((field) => !field.trim() || field.trim().toLowerCase() === "accept-encoding")
  );
}

type SnapshotMetadata = { headers: [string, string][] };
type SnapshotStore = Pick<KVNamespace, "getWithMetadata" | "put">;

function outgoingResponse(response: Response, source: string, discovery: boolean) {
  const outgoing = new Response(response.body, response);
  outgoing.headers.set(
    "cache-control",
    discovery ? "public, max-age=60, must-revalidate" : "private, max-age=0",
  );
  outgoing.headers.set("x-storefront-cache", source);
  return outgoing;
}

function storeAtEdge(
  cache: Cache | undefined,
  key: Request,
  response: Response,
  maxAge: number,
  ctx: ExecutionContext,
) {
  if (!cache) return;
  const stored = new Response(response.clone().body, response);
  stored.headers.set("cache-control", `public, max-age=${maxAge}`);
  ctx.waitUntil(cache.put(key, stored).catch(() => undefined));
}

async function persistSnapshot(
  shared: SnapshotStore,
  key: string,
  response: Response,
  revision: () => Promise<string>,
  expected: string,
  claimWrite: () => Promise<boolean>,
) {
  const metadata: SnapshotMetadata = { headers: [...response.headers.entries()] };
  // KV permits at most 1024 bytes of metadata. Skip a document with unusually
  // large headers instead of silently dropping a header or spending CPU on JSON bodies.
  if (!response.body || new TextEncoder().encode(JSON.stringify(metadata)).byteLength > 1000)
    return;
  try {
    // Avoid publishing a snapshot when catalog data changed during SSR.
    if ((await revision()) !== expected || !(await claimWrite())) return;
    await shared.put(key, response.body, { expirationTtl: snapshotAge, metadata });
  } catch {
    // Edge caching and the authoritative renderer still work when KV is unavailable.
  }
}

export async function renderStorefrontDocument(
  request: Request,
  releaseId: string | undefined,
  render: (request: Request, revision?: string) => Promise<Response>,
  ctx: ExecutionContext,
  revision?: (pathname: string) => Promise<string>,
  shared?: SnapshotStore,
  canCache: () => boolean = () => true,
  claimWrite: () => Promise<boolean> = async () => true,
): Promise<Response> {
  const pathname = new URL(request.url).pathname;
  const kind = storefrontSnapshotKind(pathname);
  const snapshot = Boolean(shared && kind && revision);
  const discovery = kind === "discovery";
  let key = releaseId && storefrontDocumentKey(request, releaseId, snapshot);
  let revisionValue: string | undefined;
  const readRevision = () => revision!(pathname);
  if (key && revision) {
    try {
      revisionValue = await readRevision();
      const url = new URL(key.url);
      url.searchParams.set("__cm_revision", revisionValue);
      key = new Request(url);
    } catch {
      // A revision lookup failure must never reuse potentially stale commercial HTML.
      return render(request);
    }
  }
  if (!key) return render(request);
  const sharedKey = snapshot ? sharedPrefix + key.url : undefined;
  const persist = sharedKey && new TextEncoder().encode(sharedKey).byteLength <= 512;
  const maxAge = persist ? snapshotAge : shortCacheAge;
  let cache: Cache | undefined;
  try {
    cache = await caches.open("cm-storefront-documents");
    const stored = await cache.match(key);
    if (stored) return outgoingResponse(stored, "HIT", discovery);
  } catch {
    // The local edge cache is optional for availability.
  }

  if (persist && shared) {
    try {
      const { value, metadata } = await shared.getWithMetadata<SnapshotMetadata>(
        sharedKey,
        "stream",
      );
      if (value && metadata && Array.isArray(metadata.headers)) {
        const response = new Response(value, { headers: metadata.headers });
        if (cacheableStorefrontDocument(response, discovery)) {
          storeAtEdge(cache, key, response, maxAge, ctx);
          return outgoingResponse(response, "SHARED", discovery);
        }
      }
    } catch {
      // A missing/unavailable shared snapshot must not turn a valid page into an error.
    }
  }
  if (request.method === "HEAD") return render(request);

  // Only a fixed anonymous document request can populate the shared entry.
  const anonymousUrl = new URL(key.url);
  anonymousUrl.search = "";
  const response = await render(
    new Request(anonymousUrl, { headers: { accept: discovery ? "*/*" : "text/html" } }),
    revisionValue,
  );
  if (!canCache() || !cacheableStorefrontDocument(response, discovery)) return response;
  storeAtEdge(cache, key, response, maxAge, ctx);
  if (persist && shared && revisionValue !== undefined) {
    ctx.waitUntil(
      persistSnapshot(shared, sharedKey, response.clone(), readRevision, revisionValue, claimWrite),
    );
  }
  return outgoingResponse(response, "MISS", discovery);
}
