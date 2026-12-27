import "./lib/error-capture";
import { languagePair, retiredEnglishPaths } from "./lib/store-languages";
import { isParameterizedSearchPage } from "./lib/seo-search-visibility";
import { bundledMusicBoxAudioPaths } from "./lib/bundled-music-box-audio";
import { isKnownProductId, productPublicSlug } from "./lib/product-url";

import { safeErrorMetadata } from "./server/security/logging";
import {
  consumeLastCapturedError,
  publicSnapshotComplete,
  withRequestErrorCapture,
} from "./lib/error-capture";
import { normalizeDocumentError } from "./server/document-errors";
import { API_HOSTNAME, APP_HOSTNAME, resolveHostRoute } from "./server/host-routing";
import type { CommerceQueueMessage } from "./server/queue/commerce-consumer";
import { guardSecurityEdge, addSecurityHeaders } from "./server/security/edge";
import {
  SecurityError,
  securityResponse,
  routeMetric,
  securityPolicy,
} from "./server/security/policy";

type ServerEntry = {
  fetch: (request: Request, env: Env, ctx: ExecutionContext) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m as { default?: ServerEntry }).default ?? (m as unknown as ServerEntry),
    );
  }
  return serverEntryPromise;
}

function safeErrorResponse(status = 500): Response {
  return Response.json(
    { error: { code: "SERVICE_UNAVAILABLE", message: "Serviciul nu este disponibil momentan." } },
    { status },
  );
}

function withOperationalHeaders(
  request: Request,
  response: Response,
  requestId: string,
  env: Env,
): Response {
  response = normalizeDocumentError(request, response);
  const headers = new Headers(response.headers);
  headers.set("x-content-type-options", "nosniff");
  headers.set("referrer-policy", "strict-origin-when-cross-origin");
  headers.set("permissions-policy", "camera=(), microphone=(), geolocation=(), web-share=(self)");
  headers.set("x-frame-options", "SAMEORIGIN");
  headers.set("x-request-id", requestId);

  const url = new URL(request.url);
  const pagePath = languagePair(url.pathname)?.ro ?? url.pathname;
  if (
    response.status >= 400 ||
    env.APP_ENV !== "production" ||
    pagePath === "/comanda" ||
    pagePath === "/cos" ||
    pagePath === "/cont" ||
    isParameterizedSearchPage(url) ||
    url.hostname === API_HOSTNAME ||
    url.hostname === (env as Env & { ADMIN_HOSTNAME?: string }).ADMIN_HOSTNAME ||
    url.hostname === APP_HOSTNAME ||
    pagePath.startsWith("/dar/") ||
    pagePath.startsWith("/urmareste-comanda/") ||
    pagePath.startsWith("/magic-id/") ||
    pagePath.startsWith("/api/") ||
    pagePath.startsWith("/admin") ||
    pagePath === "/auth"
  ) {
    headers.set("x-robots-tag", "noindex, nofollow");
  }
  if (
    env.APP_ENV === "production" &&
    response.status === 200 &&
    (pagePath === "/produse" || pagePath === "/asistent-cadouri") &&
    isParameterizedSearchPage(url)
  )
    headers.set("x-robots-tag", "noindex, follow");
  if (
    pagePath.startsWith("/admin") ||
    pagePath === "/auth" ||
    pagePath === "/cont" ||
    pagePath === "/comanda" ||
    pagePath === "/cos" ||
    (pagePath === "/personalizeaza" && isParameterizedSearchPage(url)) ||
    pagePath.startsWith("/dar/") ||
    pagePath.startsWith("/urmareste-comanda/")
  ) {
    headers.set("cache-control", "private, no-store");
  }
  if (pagePath.startsWith("/dar/") || pagePath.startsWith("/urmareste-comanda/"))
    headers.set("referrer-policy", "no-referrer");
  const publicEditorialPages = new Set(["/despre-cutiuta", "/despre-noi", "/livrare", "/retur"]);
  if (
    env.APP_ENV === "production" &&
    ["GET", "HEAD"].includes(request.method) &&
    response.status === 200 &&
    (headers.get("content-type") || "").includes("text/html") &&
    publicEditorialPages.has(pagePath) &&
    url.hostname === "cutiutamagica.eu" &&
    !url.search &&
    !request.headers.has("cookie") &&
    !request.headers.has("authorization") &&
    !headers.has("set-cookie") &&
    !headers.has("cache-control")
  ) {
    // Browser-only reuse; the Worker remains uncached at the edge so static
    // assets keep their free delivery and private routes never share HTML.
    headers.set("cache-control", "private, max-age=60");
    headers.append("vary", "Cookie");
  }
  if (url.hostname === API_HOSTNAME) {
    headers.set("content-security-policy", "default-src 'none'; frame-ancestors 'none'");
    headers.set("x-frame-options", "DENY");
  }
  if (url.protocol === "https:") {
    headers.set("strict-transport-security", "max-age=31536000; includeSubDomains");
  }
  addSecurityHeaders(headers, response, request);

  return new Response(request.method === "HEAD" ? null : response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function recordRequestMetric(
  env: Env,
  request: Request,
  response: Response,
  startedAt: number,
): void {
  try {
    const url = new URL(request.url);
    env.ANALYTICS.writeDataPoint({
      indexes: [url.pathname.startsWith("/api/") ? "api" : "web"],
      blobs: [env.APP_ENV, request.method, routeMetric(url.pathname), String(response.status)],
      doubles: [Date.now() - startedAt],
    });
  } catch (error) {
    console.warn("analytics.write_failed", safeErrorMetadata(error));
  }
}

function isCatastrophicSsrErrorBody(body: string, responseStatus: number): boolean {
  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return false;
  }

  if (!payload || Array.isArray(payload) || typeof payload !== "object") {
    return false;
  }

  const fields = payload as Record<string, unknown>;
  const expectedKeys = new Set(["message", "status", "unhandled"]);
  if (!Object.keys(fields).every((key) => expectedKeys.has(key))) {
    return false;
  }

  return (
    fields.unhandled === true &&
    fields.message === "HTTPError" &&
    (fields.status === undefined || fields.status === responseStatus)
  );
}

function jsonResponse(payload: unknown, status = 200): Response {
  return Response.json(payload, {
    status,
    headers: {
      "cache-control": "no-store",
    },
  });
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isCatastrophicSsrErrorBody(body, response.status)) {
    return response;
  }

  console.error("ssr.failed", safeErrorMetadata(consumeLastCapturedError()));
  return safeErrorResponse(response.status);
}

export default {
  async fetch(originalRequest: Request, env: Env, ctx: ExecutionContext) {
    // The editor can invoke this entry without Worker bindings. Fail closed instead
    // of falling back to another database or leaking a runtime exception.
    if (!env) {
      const response = safeErrorResponse(503);
      response.headers.set("cache-control", "private, no-store");
      response.headers.set("x-robots-tag", "noindex, nofollow");
      return normalizeDocumentError(
        originalRequest,
        originalRequest.method === "HEAD"
          ? new Response(null, { status: response.status, headers: response.headers })
          : response,
      );
    }
    return withRequestErrorCapture(async () => {
      const startedAt = Date.now();
      const requestId = crypto.randomUUID();
      const requestHeaders = new Headers(originalRequest.headers);
      requestHeaders.set("x-request-id", requestId);
      let request = new Request(originalRequest, { headers: requestHeaders });
      try {
        const requestUrl = new URL(request.url);
        const hostRoute = resolveHostRoute(
          requestUrl,
          request.method,
          securityPolicy(env).adminHost,
        );
        if (hostRoute.type === "redirect") {
          const redirect = withOperationalHeaders(
            request,
            Response.redirect(
              hostRoute.location,
              ["GET", "HEAD"].includes(request.method) ? 301 : 308,
            ),
            requestId,
            env,
          );
          recordRequestMetric(env, request, redirect, startedAt);
          return redirect;
        }
        if (hostRoute.type === "api-index") {
          const response = withOperationalHeaders(
            request,
            jsonResponse({
              service: "cutiuta-magica-api",
              version: "v1",
              environment: env.APP_ENV,
              health: "https://api.cutiutamagica.eu/v1/health",
            }),
            requestId,
            env,
          );
          recordRequestMetric(env, request, response, startedAt);
          return response;
        }
        if (hostRoute.type === "api-not-found") {
          const response = withOperationalHeaders(
            request,
            jsonResponse({ error: "not_found", requestId }, 404),
            requestId,
            env,
          );
          recordRequestMetric(env, request, response, startedAt);
          return response;
        }
        if (hostRoute.type === "rewrite") {
          request = new Request(hostRoute.url, request);
        }

        const pathname = new URL(request.url).pathname;
        const securityBlock = await guardSecurityEdge(request, env);
        if (securityBlock) return withOperationalHeaders(request, securityBlock, requestId, env);
        // A leaked route placeholder is not an alias for the storefront.
        if (
          /^\/(?:(?:\$|%24)|cadouri\/(?:\$|%24)ocazie)\/?$/i.test(pathname) &&
          ["GET", "HEAD"].includes(request.method)
        ) {
          const response = withOperationalHeaders(
            request,
            new Response(null, { status: 404 }),
            requestId,
            env,
          );
          recordRequestMetric(env, request, response, startedAt);
          return response;
        }
        // Ordinary canonical URLs never import the editorial route normalization table.
        const alias = pathname.match(
          /^\/(?:produs-cutiuta-muzicala-|en\/music-box\/)([a-z0-9-]+)$/,
        );
        const needsCanonicalCheck =
          pathname === "/cadouri/craciun" ||
          (pathname !== "/" && pathname.endsWith("/")) ||
          pathname !== pathname.toLowerCase() ||
          Object.hasOwn(retiredEnglishPaths, pathname) ||
          Boolean(alias && isKnownProductId(alias[1]) && productPublicSlug(alias[1]) !== alias[1]);
        const canonical = needsCanonicalCheck
          ? (await import("./lib/seo-url-integrity")).publicCanonicalRedirect(pathname)
          : null;
        if (
          canonical &&
          ["GET", "HEAD"].includes(request.method) &&
          (new URL(request.url).hostname === "cutiutamagica.eu" ||
            (String(env.APP_ENV) === "local" &&
              ["127.0.0.1", "localhost"].includes(new URL(request.url).hostname)))
        ) {
          const target = new URL(request.url);
          target.pathname = canonical;
          return withOperationalHeaders(request, Response.redirect(target, 301), requestId, env);
        }
        if (pathname === "/admin" || pathname.startsWith("/admin/")) {
          const { guardAdminPage } = await import("./server/admin-page-guard");
          const adminRedirect = await guardAdminPage(request, env.DB, env);
          if (adminRedirect) {
            const response = withOperationalHeaders(request, adminRedirect, requestId, env);
            recordRequestMetric(env, request, response, startedAt);
            return response;
          }
        }
        if (pathname === "/manifest.webmanifest") {
          const { handleAdminManifest } = await import("./server/api/admin-pwa");
          const manifest = await handleAdminManifest(request, env);
          if (manifest) return withOperationalHeaders(request, manifest, requestId, env);
        }
        if (bundledMusicBoxAudioPaths.has(pathname)) {
          const { serveBundledMusicBoxAudio } = await import("./server/media-public");
          const audio = await serveBundledMusicBoxAudio(request, env.ASSETS);
          return withOperationalHeaders(request, audio, requestId, env);
        }
        if (pathname.startsWith("/media/")) {
          const { handlePublicMediaRequest } = await import("./server/media-public");
          const mediaResponse = await handlePublicMediaRequest(request, env);
          if (mediaResponse) {
            const response = withOperationalHeaders(request, mediaResponse, requestId, env);
            recordRequestMetric(env, request, response, startedAt);
            return response;
          }
        }
        if (pathname.startsWith("/jurnal/media/")) {
          const photo = await (
            await import("./server/services/journal-editorial")
          ).serveJournalImage(env, pathname, request.method);
          if (photo) return withOperationalHeaders(request, photo, requestId, env);
        }
        if (pathname.startsWith("/api/v1/")) {
          const { handleApiRequest } = await import("./server/api/router");
          const apiResponse = await handleApiRequest(request, env, ctx);
          if (apiResponse) {
            const response = withOperationalHeaders(request, apiResponse, requestId, env);
            recordRequestMetric(env, request, response, startedAt);
            return response;
          }
        }

        // The normal production path is the static asset, with a D1-free fallback for the runtime.
        if (
          (pathname === "/sitemap-index.xml" || pathname === "/sitemap.xml") &&
          ["GET", "HEAD"].includes(request.method)
        ) {
          const response = await (
            await import("./server/public-discovery")
          ).servePublicDiscovery(pathname, request.method, env);
          return withOperationalHeaders(request, response, requestId, env);
        }
        const discoveryDocument =
          (request.method === "GET" || request.method === "HEAD") &&
          (pathname === "/sitemap-products.xml" ||
            pathname === "/sitemap-guides.xml" ||
            pathname === "/sitemap.txt" ||
            pathname === "/llms.txt");
        const { renderStorefrontDocument, storefrontSnapshotKind } =
          await import("./server/storefront-document-cache");
        const normalized = await renderStorefrontDocument(
          request,
          env.APP_ENV === "production" ? env.RELEASE_VERSION?.id : undefined,
          async (documentRequest, revision) =>
            discoveryDocument
              ? (await import("./server/public-discovery")).servePublicDiscovery(
                  pathname,
                  documentRequest.method,
                  env,
                  revision,
                )
              : normalizeCatastrophicSsrResponse(
                  await (await getServerEntry()).fetch(documentRequest, env, ctx),
                ),
          ctx,
          async (path) =>
            (await import("./server/seo-document-revisions")).storefrontSnapshotRevision(
              env.DB,
              path,
              storefrontSnapshotKind(path),
            ),
          env.CACHE,
          publicSnapshotComplete,
          async () =>
            (await import("./server/seo-document-revisions")).claimStorefrontSnapshotWrite(env.DB),
        );
        const response = withOperationalHeaders(request, normalized, requestId, env);
        recordRequestMetric(env, request, response, startedAt);
        return response;
      } catch (error) {
        if (error instanceof SecurityError) {
          const response = withOperationalHeaders(request, securityResponse(error), requestId, env);
          recordRequestMetric(env, request, response, startedAt);
          return response;
        }
        console.error("request.failed", { requestId, ...safeErrorMetadata(error) });
        const fallback = withOperationalHeaders(
          originalRequest,
          safeErrorResponse(),
          requestId,
          env,
        );
        recordRequestMetric(env, originalRequest, fallback, startedAt);
        return fallback;
      }
    });
  },

  async queue(batch: MessageBatch<CommerceQueueMessage>, env: Env) {
    const { consumeCommerceEvents } = await import("./server/queue/commerce-consumer");
    await consumeCommerceEvents(batch, env);
  },
  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    // Reuse the account's existing hourly trigger. Delayed queue deliveries isolate
    // backup/security D1 and CPU budgets from commercial scheduled work.
    const { enqueueScheduledMaintenance } = await import("./server/queue/scheduled-maintenance");
    const { enqueueNativeSocial, enqueueNativeCalendarSync } =
      await import("./server/services/native-social");
    ctx.waitUntil(
      enqueueNativeCalendarSync(env).catch((error) =>
        console.error("social.calendar_queue", safeErrorMetadata(error)),
      ),
    );
    ctx.waitUntil(
      enqueueNativeSocial(env).catch((error) =>
        console.error("social.native_queue", safeErrorMetadata(error)),
      ),
    );
    const { enqueueWorkshopPrints } = await import("./server/services/workshop-print-tasks");
    ctx.waitUntil(
      enqueueWorkshopPrints(env).catch((error) =>
        console.error("workshop.print_queue", safeErrorMetadata(error)),
      ),
    );
    const { deliverPendingGiftInvoices } = await import("./server/services/gift-invoice");
    const { expireCartSessions } = await import("./server/api/cart-session");
    const { observeAbandonedCarts } = await import("./server/services/cart-recovery");
    ctx.waitUntil(
      observeAbandonedCarts(env).catch((error) =>
        console.error("cart.recovery", safeErrorMetadata(error)),
      ),
    );
    ctx.waitUntil(
      deliverPendingGiftInvoices(env).catch((error) =>
        console.error("gift.invoice_maintenance_failed", safeErrorMetadata(error)),
      ),
    );
    ctx.waitUntil(
      expireCartSessions(env).catch((error) =>
        console.error("cart.retention", safeErrorMetadata(error)),
      ),
    );
    const { expireWorkshopImages } = await import("./server/services/workshop-retention");
    ctx.waitUntil(
      expireWorkshopImages(env).catch((error) =>
        console.error("workshop.retention", safeErrorMetadata(error)),
      ),
    );
    const { enqueueOrderEmails } = await import("./server/queue/order-email");
    ctx.waitUntil(enqueueOrderEmails(env));
    ctx.waitUntil(
      (async () => {
        const { enqueueAutomaticInvoices, reconcileInvoiceWorkflows } =
          await import("./server/services/order-invoice-workflow");
        const { runDispatchNotices } = await import("./server/services/dispatch-notices");
        await runDispatchNotices(env).catch((error) =>
          console.error("notice.schedule", safeErrorMetadata(error)),
        );
        await enqueueAutomaticInvoices(env).catch((error) =>
          console.error("invoice.schedule", safeErrorMetadata(error)),
        );
        await reconcileInvoiceWorkflows(env);
      })().catch((error) => console.error("invoice.workflow", safeErrorMetadata(error))),
    );
    const { enqueueTrackingChecks } = await import("./server/services/shipping-insights");
    ctx.waitUntil(
      enqueueTrackingChecks(env).catch((error: unknown) =>
        console.error("shipping.tracking_queue_failed", safeErrorMetadata(error)),
      ),
    );
    const { enqueueTrendyolPolls } = await import("./server/services/trendyol-sync");
    ctx.waitUntil(
      enqueueTrendyolPolls(env, controller.scheduledTime).catch((error: unknown) => {
        console.error("trendyol.queue_failed", safeErrorMetadata(error));
      }),
    );
    ctx.waitUntil(
      (async () => {
        const { enqueueMarketplaceInvoices } =
          await import("./server/services/marketplace-invoices");
        await enqueueMarketplaceInvoices(env);
      })().catch((error: unknown) =>
        console.error("marketplace.invoice_queue_failed", safeErrorMetadata(error)),
      ),
    );
    ctx.waitUntil(
      (async () => {
        const enabled = await env.DB.prepare(
          "SELECT 1 FROM emag_sync_state WHERE id=1 AND enabled=1",
        ).first();
        if (enabled)
          await env.COMMERCE_EVENTS.send({ version: 7, type: "emag.poll" }, { delaySeconds: 90 });
      })().catch((error: unknown) => console.error("emag.queue_failed", safeErrorMetadata(error))),
    );
    ctx.waitUntil(
      env.COMMERCE_EVENTS.send({ version: 8, type: "seo.schedule" }, { delaySeconds: 2400 }).catch(
        (error) => console.error("seo.schedule_enqueue_failed", safeErrorMetadata(error)),
      ),
    );
    ctx.waitUntil(
      enqueueScheduledMaintenance(env).catch((error: unknown) => {
        console.error("maintenance.queue_failed", safeErrorMetadata(error));
      }),
    );
    const [
      { processOwnerReports },
      { purgeExpiredChatConversations },
      { processGiftCalendarReminders, processBirthdayRewards },
      { processRewardEmailDigests },
      { processMarketingAgentMonitoring },
      { processStorageRetention },
      { reconcilePaidInvoiceCollections },
      { processStockThresholdAlerts },
    ] = await Promise.all([
      import("./server/services/owner-reports"),
      import("./server/db/chat.repository"),
      import("./server/services/magic-rewards"),
      import("./server/services/reward-emails"),
      import("./server/services/marketing-agent-monitor"),
      import("./server/services/storage-retention"),
      import("./server/services/oblio-payment-sync"),
      import("./server/services/stock-threshold-alerts"),
    ]);
    ctx.waitUntil(
      Promise.allSettled([
        processOwnerReports(env),
        purgeExpiredChatConversations(env.DB),
        processGiftCalendarReminders(env),
        processBirthdayRewards(env.DB),
        processRewardEmailDigests(env),
        processMarketingAgentMonitoring(env.DB),
        processStorageRetention(env),
        reconcilePaidInvoiceCollections(env),
        processStockThresholdAlerts(env),
      ]).then((results) => {
        const tasks = [
          "owner_reports",
          "chat_retention",
          "gift_calendar",
          "birthday_rewards",
          "reward_emails",
          "marketing_monitor",
          "storage_retention",
          "invoice_reconciliation",
          "stock_threshold_alerts",
        ];
        const failed = results.flatMap((result, index) =>
          result.status === "rejected" ? [tasks[index]] : [],
        );
        if (failed.length) console.error("maintenance.partial_failure", { tasks: failed });
      }),
    );
  },
} satisfies ExportedHandler<Env, CommerceQueueMessage>;
