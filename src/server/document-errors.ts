import { renderErrorPage } from "../lib/error-page";
import { API_HOSTNAME, APP_HOSTNAME } from "./host-routing";

export function isDocumentNavigation(request: Request) {
  const url = new URL(request.url);
  return (
    ["GET", "HEAD"].includes(request.method) &&
    url.hostname !== API_HOSTNAME &&
    !/^\/(?:api(?:\/|$)|media\/|assets\/|_serverFn(?:\/|$))/.test(url.pathname) &&
    (request.headers.get("accept") || "").includes("text/html")
  );
}

/** Preserve HTTP/auth/rate-limit semantics. Only browser document errors get the branded shell. */
export function normalizeDocumentError(request: Request, response: Response): Response {
  if (response.status < 400 || !isDocumentNavigation(request)) return response;
  const url = new URL(request.url);
  const headers = new Headers(response.headers);
  headers.set("content-type", "text/html; charset=utf-8");
  headers.set("cache-control", "private, no-store");
  headers.set("x-robots-tag", "noindex, nofollow");
  headers.set(
    "content-security-policy",
    "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  );
  for (const header of ["content-length", "content-encoding", "etag", "last-modified"])
    headers.delete(header);
  return new Response(
    request.method === "HEAD"
      ? null
      : renderErrorPage({
          status: response.status,
          english: /^\/en(?:\/|$)/.test(url.pathname),
          signInHref:
            url.hostname === APP_HOSTNAME || url.pathname.startsWith("/admin") ? "/auth" : "/cont",
        }),
    { status: response.status, headers },
  );
}
