import { localMediaPreview, mediaApprovalSql } from "./media-policy";
interface PublicMediaRow {
  r2_key: string;
  mime_type: string | null;
  updated_at: string;
}

export interface MediaRangeBounds {
  start: number;
  end: number;
  length: number;
}

export function parseMediaRangeHeader(value: string | null, size: number): MediaRangeBounds | null {
  if (!value || !Number.isSafeInteger(size) || size <= 0) return null;
  const match = value.trim().match(/^bytes=(\d*)-(\d*)$/i);
  if (!match || (!match[1] && !match[2])) return null;

  let start: number;
  let end: number;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return null;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Number(match[2]) : size - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)) return null;
    if (start < 0 || start >= size || end < start) return null;
    end = Math.min(size - 1, end);
  }

  return { start, end, length: end - start + 1 };
}

/** Static Assets does not serve byte ranges, which WebKit needs for the bundled clip. */
export async function serveBundledWorkshopAudio(request: Request, assets: Pick<Fetcher, "fetch">) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { allow: "GET, HEAD" } });
  }
  const assetHeaders = new Headers(request.headers);
  assetHeaders.delete("range");
  assetHeaders.delete("if-range");
  assetHeaders.delete("accept-encoding");
  const source = await assets.fetch(
    new Request(request.url, { method: request.method, headers: assetHeaders }),
  );
  if (source.status !== 200) return source;

  const headers = new Headers(source.headers);
  headers.set("content-type", "audio/mp4");
  headers.set("accept-ranges", "bytes");
  const rangeHeader = request.headers.get("range");
  const ifRange = request.headers.get("if-range");
  if (
    request.method === "HEAD" ||
    !rangeHeader ||
    (ifRange && ifRange !== headers.get("etag") && ifRange !== headers.get("last-modified"))
  ) {
    return new Response(source.body, { headers });
  }

  const bytes = await source.arrayBuffer();
  const range = parseMediaRangeHeader(rangeHeader, bytes.byteLength);
  if (!range) {
    headers.set("content-range", `bytes */${bytes.byteLength}`);
    headers.set("content-length", "0");
    return new Response(null, { status: 416, headers });
  }
  headers.set("content-range", `bytes ${range.start}-${range.end}/${bytes.byteLength}`);
  headers.set("content-length", String(range.length));
  return new Response(bytes.slice(range.start, range.end + 1), { status: 206, headers });
}

function mediaId(pathname: string): string | null {
  if (!pathname.startsWith("/media/")) return null;
  const id = decodeURIComponent(pathname.slice("/media/".length));
  if (!/^[a-zA-Z0-9_-]{3,128}$/.test(id)) return "";
  return id;
}

export async function handlePublicMediaRequest(
  request: Request,
  env: Env,
): Promise<Response | null> {
  const id = mediaId(new URL(request.url).pathname);
  if (id === null) return null;
  if (!id) return new Response("Invalid media id", { status: 400 });
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", {
      status: 405,
      headers: { allow: "GET, HEAD" },
    });
  }

  const media = await env.DB.prepare(
    `
    SELECT r2_key, mime_type, updated_at
    FROM product_media pm
    WHERE id = ?1
      AND r2_key IS NOT NULL
      AND status = 'active'
      AND public_access = 1 AND ${mediaApprovalSql("pm", localMediaPreview(env))}
    LIMIT 1
  `,
  )
    .bind(id)
    .first<PublicMediaRow>();
  if (!media) return new Response("Not found", { status: 404 });

  const options: R2GetOptions = {};
  const hasConditionalHeaders =
    request.headers.has("if-match") ||
    request.headers.has("if-none-match") ||
    request.headers.has("if-modified-since") ||
    request.headers.has("if-unmodified-since");
  const rangeHeader = request.headers.get("range");
  const rangeRequested = rangeHeader !== null;
  if (hasConditionalHeaders) options.onlyIf = request.headers;
  if (rangeRequested) options.range = request.headers;

  const object = await env.MEDIA.get(media.r2_key, options);
  if (!object) return new Response("Not found", { status: 404 });
  if (!("body" in object)) {
    return new Response(null, { status: request.headers.has("if-none-match") ? 304 : 412 });
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("cache-control", "public, max-age=3600, stale-while-revalidate=86400");
  headers.set("x-content-type-options", "nosniff");
  headers.set("accept-ranges", "bytes");
  if (!headers.has("content-type") && media.mime_type) {
    headers.set("content-type", media.mime_type);
  }

  const range = parseMediaRangeHeader(rangeHeader, object.size);
  if (range) {
    headers.set("content-range", `bytes ${range.start}-${range.end}/${object.size}`);
    headers.set("content-length", String(range.length));
  }

  return new Response(request.method === "HEAD" ? null : object.body, {
    status: range ? 206 : 200,
    headers,
  });
}

export async function servePrivateWav(
  request: Request,
  env: Env,
  asset: { r2_key: string; byte_size: number },
) {
  const rangeHeader = request.headers.get("range");
  const range = parseMediaRangeHeader(rangeHeader, asset.byte_size);
  const headers = new Headers({
    "cache-control": "private, no-store",
    "content-type": "audio/wav",
    "x-content-type-options": "nosniff",
    "accept-ranges": "bytes",
  });
  if (rangeHeader && !range) {
    headers.set("content-range", `bytes */${asset.byte_size}`);
    return new Response(null, { status: 416, headers });
  }
  const object = await env.MEDIA.get(
    asset.r2_key,
    range ? { range: { offset: range.start, length: range.length } } : undefined,
  );
  if (!object || !("body" in object))
    return Response.json(
      { error: { message: "Fragment indisponibil." } },
      { status: 404, headers: { "cache-control": "no-store" } },
    );
  headers.set("content-length", String(range?.length ?? asset.byte_size));
  if (range) headers.set("content-range", `bytes ${range.start}-${range.end}/${asset.byte_size}`);
  if (request.method === "HEAD") await object.body.cancel();
  return new Response(request.method === "HEAD" ? null : object.body, {
    status: range ? 206 : 200,
    headers,
  });
}
