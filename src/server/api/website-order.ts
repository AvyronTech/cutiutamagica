import { CART_WITH_ARTWORK_MAX_BYTES } from "@/lib/magic-card-order";
import { deliverOrderConfirmation } from "../queue/order-email";
import { convertCartSession } from "./cart-session";
import { safeErrorMetadata } from "@/server/security/logging";
import { currentReviewer } from "../review-accounts";
import { checkoutReadiness } from "../services/checkout-readiness";
import { boundedJson } from "./bounded-json";
import { websiteOrderInputSchema, type WebsiteOrderInput } from "@/lib/order-contracts";
import {
  CheckoutError,
  createWebsiteOrder,
  markOrderNotificationQueued,
} from "@/server/db/order.repository";
import { sendOrderOwnerNotification } from "@/server/integrations/resend";
import type { CommerceEnv } from "@/server/integrations/provider-runtime";
import { recordPurchaseGrowthEvent } from "./growth-events";
import { json } from "./router-response";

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

export async function createOrder(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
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
