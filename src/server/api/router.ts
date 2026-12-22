import { CART_WITH_ARTWORK_MAX_BYTES } from "@/lib/magic-card-order";
import { deliverOrderConfirmation } from "../queue/order-email";
import { handleOrderTracking } from "./order-tracking";
import { handleAdminManifest } from "./admin-pwa";
import { handleGiftMode } from "./gift-mode";
import { handleMagicVote } from "./magic-vote";
import { handleRecoveryWebhook } from "../services/cart-recovery-webhook";
import { handleCartRecovery } from "./cart-recovery";
import { handleCartSession, convertCartSession } from "./cart-session";
import { safeErrorMetadata } from "@/server/security/logging";
import { handleReviews } from "./reviews";
import { handleSecurityCenter } from "./security-center";
import { handleWorkshopProduction } from "./workshop-production";
import { handleWorkshopFiles } from "./workshop-configurations";
import { handleWorkshop } from "./workshop";
import { handlePersonalization } from "./personalization";
import { currentReviewer, handleReviewAccount } from "../review-accounts";
import { handleCustomerBilling } from "./customer-billing";
import { handleCustomerProfile } from "./customer-profile";
import { localMediaPreview } from "@/server/media-policy";
import { handleCheckoutAdmin } from "./checkout-admin";
import { handleStoryScene } from "./story-scene";
import { handleLandingMusic } from "./landing-music";
import { handleShippingCheckout } from "./shipping-checkout";
import { handlePayments } from "./payments";
import { checkoutReadiness } from "../services/checkout-readiness";
import { boundedJson } from "./bounded-json";
import { handleSalesWorkbench } from "./sales-workbench";
import { handleTrendyol } from "./trendyol";
import { handleDropshipping } from "./dropshipping";
import { handleStorefrontDesign } from "./storefront-design";
import { handleAdminInventory } from "./admin-inventory";
import { handleProductInterest } from "./product-interest";
import { listPublicCatalog } from "@/server/db/catalog.repository";
import { websiteOrderInputSchema, type WebsiteOrderInput } from "@/lib/order-contracts";
import {
  CheckoutError,
  createWebsiteOrder,
  markOrderNotificationQueued,
} from "@/server/db/order.repository";
import { handleAdminMediaApi } from "@/server/api/admin-media";
import { handleAdminProductExperienceApi } from "@/server/api/admin-product-experience";
import { handleAdminProductApi } from "@/server/api/admin-product";
import { handleProductTechnicalSheet } from "@/server/api/product-technical-sheet";
import { handleProductIdentification } from "@/server/api/product-identification";
import { handleAdminAvyronSyncApi } from "@/server/api/admin-avyron-sync";
import { handleAdminMarketingAgentApi } from "@/server/api/admin-marketing-agent";
import { handleAdminAiStudioApi } from "@/server/api/admin-ai-studio";
import { handleAdminShippingLabel } from "@/server/api/admin-shipping-label";
import { handlePromotionCodes } from "@/server/api/promotions";
import { getPublicProductExperience } from "@/server/api/product-experience";
import { handleCommerceApi } from "@/server/api/commerce";
import { handleChatApi } from "@/server/api/chat";
import { sendOrderOwnerNotification } from "@/server/integrations/resend";
import type { CommerceEnv } from "@/server/integrations/provider-runtime";
import { handleGrowthEvents, recordPurchaseGrowthEvent } from "./growth-events";
import { handleCustomerLoyalty } from "./customer-loyalty";

const API_PREFIX = "/api/v1/";

function json(data: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  return Response.json(data, { ...init, headers });
}

function methodNotAllowed(allow: string): Response {
  return json(
    { error: { code: "METHOD_NOT_ALLOWED", message: "Metoda nu este permisa." } },
    { status: 405, headers: { allow } },
  );
}

function recordOrderMetric(
  env: Env,
  result: Awaited<ReturnType<typeof createWebsiteOrder>>,
  input: WebsiteOrderInput,
): void {
  if (result.replayed) return;
  try {
    env.ANALYTICS.writeDataPoint({
      indexes: ["commerce_order"],
      blobs: [
        env.APP_ENV,
        result.orderNumber,
        input.paymentMethod,
        input.shippingOption,
        result.currency,
      ],
      doubles: [result.total, input.items.reduce((sum, item) => sum + item.quantity, 0)],
    });
  } catch (error) {
    console.warn("order.analytics_write_failed", {
      orderId: result.orderId,
      error: safeErrorMetadata(error),
    });
  }
}

async function createOrder(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return json(
      { error: { code: "ORIGIN_NOT_ALLOWED", message: "Originea cererii nu este permisă." } },
      { status: 403 },
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > CART_WITH_ARTWORK_MAX_BYTES) {
    return json(
      { error: { code: "PAYLOAD_TOO_LARGE", message: "Cererea este prea mare." } },
      { status: 413 },
    );
  }
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return json(
      { error: { code: "UNSUPPORTED_MEDIA_TYPE", message: "Conținutul trebuie trimis ca JSON." } },
      { status: 415 },
    );
  }

  let body: unknown;
  try {
    body = await boundedJson(request, CART_WITH_ARTWORK_MAX_BYTES);
  } catch {
    return json(
      { error: { code: "INVALID_JSON", message: "Cererea JSON nu este validă." } },
      { status: 400 },
    );
  }

  const parsed = websiteOrderInputSchema.safeParse(body);
  if (!parsed.success || parsed.data.website) {
    return json(
      {
        error: { code: "INVALID_ORDER", message: "Verifică datele comenzii și încearcă din nou." },
      },
      { status: 400 },
    );
  }

  try {
    const customerAccount = await currentReviewer(request, env);
    const result = await createWebsiteOrder(
      env.DB,
      parsed.data,
      async () => {
        if (parsed.data.paymentMethod === "bank_transfer")
          throw new CheckoutError("Alege o metodă de plată disponibilă.", 409);
        if (parsed.data.paymentMethod === "card") {
          const ready = await checkoutReadiness(env as CommerceEnv);
          if (!ready.options.some((o) => o.id === (parsed.data.paymentProvider ?? "stripe")))
            throw new CheckoutError(
              "Metoda de plată nu mai este disponibilă. Alege o altă opțiune.",
              409,
            );
        }
      },
      { customerAccountId: customerAccount?.id, giftEnv: env as CommerceEnv },
    );
    if (!parsed.data.purchaseSource) {
      await convertCartSession(request, env as CommerceEnv, result.orderId).catch(() =>
        console.warn("cart.convert_failed"),
      );
    }
    // Card checkout creates a provisional record. Only a signed, captured
    // payment event may turn it into an accepted order.
    if (parsed.data.paymentMethod !== "card" && result.outboxId) {
      try {
        await env.COMMERCE_EVENTS.send({ version: 1, outboxId: result.outboxId });
        await markOrderNotificationQueued(env.DB, result.outboxId);
      } catch (error) {
        console.warn("order.notification_queue_failed", {
          orderId: result.orderId,
          outboxId: result.outboxId,
          error: safeErrorMetadata(error),
        });
      }
    }
    const commerceEnv = env as CommerceEnv;
    if (parsed.data.paymentMethod !== "card") recordOrderMetric(env, result, parsed.data);
    if (!result.replayed && parsed.data.paymentMethod !== "card") {
      recordPurchaseGrowthEvent(env, ctx, {
        orderId: result.orderId,
        total: result.total,
        quantity: parsed.data.items.reduce((sum, item) => sum + item.quantity, 0),
        shippingOption: parsed.data.shippingOption,
      });
    }
    if (!result.replayed && parsed.data.paymentMethod !== "card") {
      try {
        await env.COMMERCE_EVENTS.send({
          version: 2,
          type: "order.email",
          orderId: result.orderId,
        });
      } catch (error) {
        console.warn("order.email_queue_failed", {
          orderId: result.orderId,
          error: safeErrorMetadata(error),
        });
        ctx.waitUntil(
          Promise.all([
            deliverOrderConfirmation(commerceEnv, result.orderId),
            sendOrderOwnerNotification(commerceEnv, result.orderId),
          ])
            .then(() => undefined)
            .catch((sendError) => {
              console.error("order.email_fallback_failed", {
                orderId: result.orderId,
                error: safeErrorMetadata(sendError),
              });
            }),
        );
      }
    }

    const { outboxId: _outboxId, replayed: _replayed, ...publicResult } = result;
    return json({ data: publicResult }, { status: result.replayed ? 200 : 201 });
  } catch (error) {
    if (error instanceof CheckoutError) {
      return json(
        { error: { code: error.code, message: error.message } },
        { status: error.status },
      );
    }
    console.error("api.order_create_failed", safeErrorMetadata(error));
    return json(
      { error: { code: "ORDER_CREATE_FAILED", message: "Comanda nu a putut fi înregistrată." } },
      { status: 500 },
    );
  }
}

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
  const securityResponse = await handleSecurityCenter(request, env);
  if (securityResponse) return securityResponse;

  const reviewAccountResponse = await handleReviewAccount(request, env);
  if (reviewAccountResponse) return reviewAccountResponse;
  const customerProfileResponse = await handleCustomerProfile(request, env);
  if (customerProfileResponse) return customerProfileResponse;
  const customerBillingResponse = await handleCustomerBilling(request, env);
  if (customerBillingResponse) return customerBillingResponse;
  const loyaltyResponse = await handleCustomerLoyalty(request, env);
  if (loyaltyResponse) return loyaltyResponse;
  const reviewsResponse = await handleReviews(request, env);
  if (reviewsResponse) return reviewsResponse;

  if (url.pathname.startsWith("/api/v1/admin/workshop/orders/")) {
    const { handleAdminWorkshopOrderPhoto } = await import("./admin-workshop-order-photo");
    const orderPhotoResponse = await handleAdminWorkshopOrderPhoto(request, env);
    if (orderPhotoResponse) return orderPhotoResponse;
  }
  const productionResponse = await handleWorkshopProduction(request, env);
  if (productionResponse) return productionResponse;
  const fileResponse = await handleWorkshopFiles(request, env);
  if (fileResponse) return fileResponse;
  const workshopResponse = await handleWorkshop(request, env);
  if (workshopResponse) return workshopResponse;

  const personalizationResponse = await handlePersonalization(request, env);
  if (personalizationResponse) return personalizationResponse;

  const growthResponse = await handleGrowthEvents(request, env, ctx);
  if (growthResponse) return growthResponse;

  const storyResponse = await handleStoryScene(request, env);
  if (storyResponse) return storyResponse;

  const landingMusicResponse = await handleLandingMusic(request, env);
  if (landingMusicResponse) return landingMusicResponse;

  const checkoutAdminResponse = await handleCheckoutAdmin(request, env as CommerceEnv);
  if (checkoutAdminResponse) return checkoutAdminResponse;
  const shippingLabelResponse = await handleAdminShippingLabel(request, env as CommerceEnv);
  if (shippingLabelResponse) return shippingLabelResponse;
  const salesResponse = await handleSalesWorkbench(request, env);
  if (salesResponse) return salesResponse;
  if (url.pathname.startsWith("/api/v1/admin/marketplace-fiscal")) {
    const { handleMarketplaceFiscal } = await import("./marketplace-fiscal");
    const fiscalResponse = await handleMarketplaceFiscal(request, env as CommerceEnv);
    if (fiscalResponse) return fiscalResponse;
  }
  const trendyolResponse = await handleTrendyol(request, env as CommerceEnv);
  if (trendyolResponse) return trendyolResponse;
  const dropshippingResponse = await handleDropshipping(request, env);
  if (dropshippingResponse) return dropshippingResponse;
  const designResponse = await handleStorefrontDesign(request, env);
  if (designResponse) return designResponse;
  const inventoryResponse = await handleAdminInventory(request, env);
  if (inventoryResponse) return inventoryResponse;
  const pwaResponse = await handleAdminManifest(request, env);
  if (pwaResponse) return pwaResponse;
  const trackingResponse = await handleOrderTracking(request, env as CommerceEnv);
  if (trackingResponse) return trackingResponse;
  const giftResponse = await handleGiftMode(request, env as CommerceEnv);
  if (giftResponse) return giftResponse;
  const voteResponse = await handleMagicVote(request, env as CommerceEnv);
  if (voteResponse) return voteResponse;
  const interestResponse = await handleProductInterest(request, env);
  if (interestResponse) return interestResponse;

  const adminMediaResponse = await handleAdminMediaApi(request, env);
  if (adminMediaResponse) return adminMediaResponse;

  const adminExperienceResponse = await handleAdminProductExperienceApi(request, env);
  if (adminExperienceResponse) return adminExperienceResponse;

  const adminProductResponse = await handleAdminProductApi(request, env);
  if (adminProductResponse) return adminProductResponse;

  const technicalSheetResponse = await handleProductTechnicalSheet(request, env);
  if (technicalSheetResponse) return technicalSheetResponse;

  const identificationResponse = await handleProductIdentification(request, env);
  if (identificationResponse) return identificationResponse;

  const adminAvyronResponse = await handleAdminAvyronSyncApi(request, env);
  if (adminAvyronResponse) return adminAvyronResponse;

  const adminMarketingAgentResponse = await handleAdminMarketingAgentApi(request, env);
  if (adminMarketingAgentResponse) return adminMarketingAgentResponse;

  const adminAiStudioResponse = await handleAdminAiStudioApi(request, env);
  if (adminAiStudioResponse) return adminAiStudioResponse;

  const recoveryWebhook = await handleRecoveryWebhook(request, env as CommerceEnv);
  if (recoveryWebhook) return recoveryWebhook;
  const cartRecoveryResponse = await handleCartRecovery(request, env as CommerceEnv);
  if (cartRecoveryResponse) return cartRecoveryResponse;
  const cartSessionResponse = await handleCartSession(request, env as CommerceEnv);
  if (cartSessionResponse) return cartSessionResponse;

  const shippingResponse = await handleShippingCheckout(request, env as CommerceEnv);
  if (shippingResponse) return shippingResponse;
  const paymentResponse = await handlePayments(request, env as CommerceEnv, ctx);
  if (paymentResponse) return paymentResponse;

  const promotionResponse = await handlePromotionCodes(request, env as CommerceEnv);
  if (promotionResponse) return promotionResponse;

  const commerceResponse = await handleCommerceApi(request, env as CommerceEnv, ctx);
  if (commerceResponse) return commerceResponse;

  const chatResponse = await handleChatApi(request, env, ctx);
  if (chatResponse) return chatResponse;

  if (url.pathname === "/api/v1/orders") {
    if (request.method !== "POST") return methodNotAllowed("POST");
    return createOrder(request, env, ctx);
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
    const products = await listPublicCatalog(env.DB, localMediaPreview(env));
    return json({ data: products, meta: { count: products.length, productType: "music_box" } });
  }

  const experienceMatch = url.pathname.match(
    /^\/api\/v1\/catalog\/products\/([a-zA-Z0-9-]+)\/experience$/,
  );
  if (experienceMatch) {
    return getPublicProductExperience(env, experienceMatch[1]);
  }

  return json({ error: { code: "NOT_FOUND", message: "Resursa API nu exista." } }, { status: 404 });
}
