import { editorialArticles, editorialArticlePath } from "@/data/editorial-articles";
import { englishPaths } from "@/lib/store-languages";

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
const cacheAge = 30;
const attributionPages = new Set(["/en", "/cadouri"]);
const attributionParams = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "utm_id",
  "gclid",
  "fbclid",
  "msclkid",
]);
const analyticsCookie = /^_ga(?:_[A-Z0-9]+)?=[\w.$%-]*$/;

export function storefrontDocumentKey(request: Request, releaseId: string): Request | null {
  const url = new URL(request.url);
  if (
    url.origin !== "https://cutiutamagica.eu" ||
    request.method !== "GET" ||
    (!publicPaths.has(url.pathname) && !publicProductOrGuide.test(url.pathname))
  )
    return null;

  const headers = request.headers;
  const allowsAttribution = attributionPages.has(url.pathname);
  const cookie = headers.get("cookie");
  if (
    (url.search &&
      (!allowsAttribution ||
        [...url.searchParams.keys()].some((key) => !attributionParams.has(key)))) ||
    (cookie !== null &&
      (!allowsAttribution || !cookie.split(";").every((part) => analyticsCookie.test(part.trim()))))
  )
    return null;
  const destination = headers.get("sec-fetch-dest");
  const accept = headers.get("accept");
  if (
    (destination && destination !== "document") ||
    (accept && !accept.includes("text/html") && !accept.includes("*/*")) ||
    ["authorization", "cf-access-jwt-assertion", "range", "x-tsr", "x-tss-serverfn"].some((key) =>
      headers.has(key),
    ) ||
    /\b(?:no-cache|no-store|max-age=0)\b/i.test(headers.get("cache-control") ?? "")
  )
    return null;

  url.search = "";
  url.searchParams.set("__cm_release", releaseId);
  return new Request(url);
}

export function cacheableStorefrontDocument(response: Response): boolean {
  const headers = response.headers;
  return (
    response.status === 200 &&
    (headers.get("content-type") ?? "").startsWith("text/html") &&
    !headers.has("set-cookie") &&
    !headers.has("location") &&
    !headers.has("x-robots-tag") &&
    !/\b(?:private|no-store|no-cache)\b/i.test(headers.get("cache-control") ?? "") &&
    (headers.get("vary") ?? "")
      .split(",")
      .every((field) => !field.trim() || field.trim().toLowerCase() === "accept-encoding")
  );
}

export async function renderStorefrontDocument(
  request: Request,
  releaseId: string | undefined,
  render: (request: Request) => Promise<Response>,
  ctx: ExecutionContext,
  revision?: (pathname: string) => Promise<string>,
): Promise<Response> {
  let key = releaseId && storefrontDocumentKey(request, releaseId);
  if (key && revision) {
    try {
      const url = new URL(key.url);
      url.searchParams.set("__cm_revision", await revision(url.pathname));
      key = new Request(url);
    } catch {
      // A revision lookup failure must never reuse potentially stale commercial HTML.
      return render(request);
    }
  }
  if (!key) return render(request);

  let cache: Cache | undefined;
  try {
    cache = await caches.open("cm-storefront-documents");
    const stored = await cache.match(key);
    if (stored) {
      const response = new Response(stored.body, stored);
      response.headers.set("cache-control", "private, max-age=0");
      response.headers.set("x-storefront-cache", "HIT");
      return response;
    }
  } catch {
    // The local edge cache is optional for availability.
  }

  // Only a fixed anonymous document request can populate the shared entry.
  const anonymousUrl = new URL(key.url);
  anonymousUrl.search = "";
  const response = await render(new Request(anonymousUrl, { headers: { accept: "text/html" } }));
  if (!cache || !cacheableStorefrontDocument(response)) return response;

  const stored = new Response(response.clone().body, response);
  stored.headers.set("cache-control", `public, max-age=${cacheAge}`);
  ctx.waitUntil(cache.put(key, stored).catch(() => undefined));
  const outgoing = new Response(response.body, response);
  outgoing.headers.set("x-storefront-cache", "MISS");
  return outgoing;
}
