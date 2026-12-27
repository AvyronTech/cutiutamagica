import type { CommerceEnv } from "@/server/integrations/provider-runtime";
import { json, methodNotAllowed } from "./router-response";

const API_PREFIX = "/api/v1/";
type Handler = (request: Request, env: Env, ctx: ExecutionContext) => Promise<Response | null>;
type Route = { matches: (pathname: string) => boolean; handle: Handler };
const prefix =
  (...paths: string[]) =>
  (pathname: string) =>
    paths.some((p) => pathname.startsWith(API_PREFIX + p.slice(1)));
const adminProductAction = (pathname: string, action: string) =>
  pathname.startsWith("/api/v1/admin/products/") && pathname.endsWith("/" + action);

// A route gate is intentionally broader than its handler's exact matcher. The handler
// continues to enforce method, route shape, authorization and request validation.
// This keeps large unrelated admin, payment and marketplace modules out of public requests.
const routes: Route[] = [
  {
    matches: prefix("/admin/security"),
    handle: async (request, env) =>
      (await import("./security-center")).handleSecurityCenter(request, env),
  },
  {
    matches: prefix("/reviewer"),
    handle: async (request, env) =>
      (await import("../review-accounts")).handleReviewAccount(request, env),
  },
  {
    matches: prefix("/customer/profile"),
    handle: async (request, env) =>
      (await import("./customer-profile")).handleCustomerProfile(request, env),
  },
  {
    matches: prefix("/customer/billing"),
    handle: async (request, env) =>
      (await import("./customer-billing")).handleCustomerBilling(request, env),
  },
  {
    matches: prefix("/customer/"),
    handle: async (request, env) =>
      (await import("./customer-loyalty")).handleCustomerLoyalty(request, env),
  },
  {
    matches: prefix("/reviews", "/review-media/", "/admin/reviews"),
    handle: async (request, env) => (await import("./reviews")).handleReviews(request, env),
  },
  {
    matches: prefix("/admin/workshop/orders/"),
    handle: async (request, env) =>
      (await import("./admin-workshop-order-photo")).handleAdminWorkshopOrderPhoto(request, env),
  },
  {
    matches: prefix("/admin/workshop/", "/magic-id/"),
    handle: async (request, env) =>
      (await import("./workshop-production")).handleWorkshopProduction(request, env),
  },
  {
    matches: prefix("/workshop/"),
    handle: async (request, env) =>
      (await import("./workshop-configurations")).handleWorkshopFiles(request, env),
  },
  {
    matches: prefix("/workshop", "/admin/workshop"),
    handle: async (request, env) => (await import("./workshop")).handleWorkshop(request, env),
  },
  {
    matches: prefix("/personalization/"),
    handle: async (request, env) =>
      (await import("./personalization")).handlePersonalization(request, env),
  },
  {
    matches: prefix("/growth/"),
    handle: async (request, env, ctx) =>
      (await import("./growth-events")).handleGrowthEvents(request, env, ctx),
  },
  {
    matches: prefix("/story/", "/admin/story-scene"),
    handle: async (request, env) => (await import("./story-scene")).handleStoryScene(request, env),
  },
  {
    matches: prefix("/landing/music/", "/admin/landing-music"),
    handle: async (request, env) =>
      (await import("./landing-music")).handleLandingMusic(request, env),
  },
  {
    matches: prefix("/admin/checkout-settings"),
    handle: async (request, env) =>
      (await import("./checkout-admin")).handleCheckoutAdmin(request, env as CommerceEnv),
  },
  {
    matches: (path) => path.toLowerCase().startsWith("/api/v1/admin/shipping/"),
    handle: async (request, env) =>
      (await import("./admin-shipping-label")).handleAdminShippingLabel(
        request,
        env as CommerceEnv,
      ),
  },
  {
    matches: (path) =>
      path === "/api/v1/catalog/google.xml" ||
      path === "/api/v1/admin/sales-channels" ||
      adminProductAction(path, "sales-channels"),
    handle: async (request, env) =>
      (await import("./sales-workbench")).handleSalesWorkbench(request, env),
  },
  {
    matches: prefix("/admin/marketplace-fiscal"),
    handle: async (request, env) =>
      (await import("./marketplace-fiscal")).handleMarketplaceFiscal(request, env as CommerceEnv),
  },
  {
    matches: prefix("/admin/trendyol"),
    handle: async (request, env) =>
      (await import("./trendyol")).handleTrendyol(request, env as CommerceEnv),
  },
  {
    matches: prefix("/admin/dropshipping"),
    handle: async (request, env) =>
      (await import("./dropshipping")).handleDropshipping(request, env),
  },
  {
    matches: (path) =>
      prefix("/storefront/messages", "/admin/storefront/messages")(path) ||
      adminProductAction(path, "scene"),
    handle: async (request, env) =>
      (await import("./storefront-design")).handleStorefrontDesign(request, env),
  },
  {
    matches: (path) => adminProductAction(path, "inventory"),
    handle: async (request, env) =>
      (await import("./admin-inventory")).handleAdminInventory(request, env),
  },
  {
    matches: prefix("/admin/pwa/"),
    handle: async (request, env) => (await import("./admin-pwa")).handleAdminManifest(request, env),
  },
  {
    matches: prefix("/order-tracking/"),
    handle: async (request, env) =>
      (await import("./order-tracking")).handleOrderTracking(request, env as CommerceEnv),
  },
  {
    matches: prefix("/gift/", "/admin/orders/"),
    handle: async (request, env) =>
      (await import("./gift-mode")).handleGiftMode(request, env as CommerceEnv),
  },
  {
    matches: prefix("/magic-vote", "/admin/magic-vote"),
    handle: async (request, env) =>
      (await import("./magic-vote")).handleMagicVote(request, env as CommerceEnv),
  },
  {
    matches: (path) => path === "/api/v1/product-interest" || adminProductAction(path, "interest"),
    handle: async (request, env) =>
      (await import("./product-interest")).handleProductInterest(request, env),
  },
  {
    matches: (path) =>
      prefix("/admin/media/", "/admin/documents/")(path) || adminProductAction(path, "media"),
    handle: async (request, env) =>
      (await import("./admin-media")).handleAdminMediaApi(request, env),
  },
  {
    matches: (path) => adminProductAction(path, "experience"),
    handle: async (request, env) =>
      (await import("./admin-product-experience")).handleAdminProductExperienceApi(request, env),
  },
  {
    matches: (path) => /^\/api\/v1\/admin\/products\/[a-zA-Z0-9_-]+$/.test(path),
    handle: async (request, env) =>
      (await import("./admin-product")).handleAdminProductApi(request, env),
  },
  {
    matches: (path) => adminProductAction(path, "technical-sheet"),
    handle: async (request, env) =>
      (await import("./product-technical-sheet")).handleProductTechnicalSheet(request, env),
  },
  {
    matches: prefix("/admin/product-identification"),
    handle: async (request, env) =>
      (await import("./product-identification")).handleProductIdentification(request, env),
  },
  {
    matches: (path) => prefix("/admin/media/")(path) || adminProductAction(path, "avyron-sync"),
    handle: async (request, env) =>
      (await import("./admin-avyron-sync")).handleAdminAvyronSyncApi(request, env),
  },
  {
    matches: prefix("/admin/marketing-agent", "/integrations/avyron/marketing-agent/"),
    handle: async (request, env) =>
      (await import("./admin-marketing-agent")).handleAdminMarketingAgentApi(request, env),
  },
  {
    matches: prefix("/admin/ai-studio", "/integrations/ai-studio/runner"),
    handle: async (request, env) =>
      (await import("./admin-ai-studio")).handleAdminAiStudioApi(request, env),
  },
  {
    matches: prefix("/webhooks/resend"),
    handle: async (request, env) =>
      (await import("../services/cart-recovery-webhook")).handleRecoveryWebhook(
        request,
        env as CommerceEnv,
      ),
  },
  {
    matches: prefix("/cart/recovery/", "/admin/cart-recovery"),
    handle: async (request, env) =>
      (await import("./cart-recovery")).handleCartRecovery(request, env as CommerceEnv),
  },
  {
    matches: prefix("/cart/session"),
    handle: async (request, env) =>
      (await import("./cart-session")).handleCartSession(request, env as CommerceEnv),
  },
  {
    matches: prefix("/shipping/"),
    handle: async (request, env) =>
      (await import("./shipping-checkout")).handleShippingCheckout(request, env as CommerceEnv),
  },
  {
    matches: prefix("/payments/", "/webhooks/stripe", "/webhooks/revolut", "/webhooks/netopia"),
    handle: async (request, env, ctx) =>
      (await import("./payments")).handlePayments(request, env as CommerceEnv, ctx),
  },
  {
    matches: prefix("/promotions/"),
    handle: async (request, env) =>
      (await import("./promotions")).handlePromotionCodes(request, env as CommerceEnv),
  },
  {
    matches: prefix("/commerce/", "/returns"),
    handle: async (request, env, ctx) =>
      (await import("./commerce")).handleCommerceApi(request, env as CommerceEnv, ctx),
  },
  {
    matches: prefix("/chat"),
    handle: async (request, env, ctx) => (await import("./chat")).handleChatApi(request, env, ctx),
  },
];

export async function handleApiRequest(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith(API_PREFIX)) return null;
  if (
    url.pathname === "/api/v1/customer/rewards/collections" ||
    url.pathname === "/api/v1/customer/rewards/referral" ||
    url.pathname === "/api/v1/admin/rewards/collections" ||
    url.pathname.startsWith("/api/v1/admin/rewards/collections/")
  )
    return (await import("./customer-reward-extras")).handleCustomerRewardExtras(request, env);
  if (url.pathname === "/api/v1/customer/delivery/lockers")
    return (await import("./customer-delivery")).handleCustomerDelivery(request, env);
  if (url.pathname === "/api/v1/admin/social/native")
    return (await import("./native-social-admin")).handleNativeSocialAdmin(request, env);
  if (url.pathname === "/api/v1/webhooks/meta-social")
    return (await import("./native-social-webhook")).handleNativeSocialWebhook(request, env);
  if (
    url.pathname === "/api/v1/corporate" ||
    /^\/api\/v1\/admin\/corporate(?:\/[a-f0-9-]{36}\/logo)?$/.test(url.pathname)
  )
    return (await import("./corporate")).handleCorporate(request, env);
  if (url.pathname === "/api/v1/admin/journal")
    return (await import("./journal-editorial")).handleJournalEditorial(request, env, ctx);
  if (
    /^\/api\/v1\/(?:journal\/[a-z0-9-]{1,100}\/comments|admin\/journal\/comments(?:\/[a-f0-9-]{36})?)$/.test(
      url.pathname,
    )
  )
    return (await import("./journal-comments")).handleJournalComments(request, env);
  for (const route of routes) {
    if (!route.matches(url.pathname)) continue;
    const response = await route.handle(request, env, ctx);
    if (response) return response;
  }

  if (url.pathname === "/api/v1/orders") {
    if (request.method !== "POST") return methodNotAllowed("POST");
    return (await import("./website-order")).createOrder(request, env, ctx);
  }

  if (request.method !== "GET") return methodNotAllowed("GET");

  if (url.pathname === "/api/v1/health") {
    const schemaVersion = await env.DB.prepare(
      "SELECT value FROM schema_metadata WHERE key = 'schema_version'",
    ).first<string>("value");

    return json(
      {
        status: schemaVersion ? "ok" : "degraded",
        environment: env.APP_ENV,
        schemaVersion,
        timestamp: new Date().toISOString(),
      },
      { status: schemaVersion ? 200 : 503 },
    );
  }

  if (url.pathname === "/api/v1/catalog/products") {
    const [{ listStorefrontCatalog }, { localMediaPreview }] = await Promise.all([
      import("../db/catalog.repository"),
      import("../media-policy"),
    ]);
    const products = await listStorefrontCatalog(env.DB, localMediaPreview(env));
    return json({ data: products, meta: { count: products.length, productType: "music_box" } });
  }

  const experienceMatch = url.pathname.match(
    /^\/api\/v1\/catalog\/products\/([a-zA-Z0-9-]+)\/experience$/,
  );
  if (experienceMatch) {
    return (await import("./product-experience")).getPublicProductExperience(
      env,
      experienceMatch[1],
    );
  }

  return json({ error: { code: "NOT_FOUND", message: "Resursa API nu exista." } }, { status: 404 });
}
