import { SAMEDAY_EAWB_PROVIDER, SAMEDAY_TRACKING_URL } from "@/lib/sameday-eawb";
import { type CommerceEnv } from "../integrations/provider-runtime";
import { smartShipTrackingUrl } from "../integrations/smartship";
import { verifyOrderTrackingToken, type TrackingIdentity } from "../services/order-tracking";
import { rateLimit } from "../security/events";
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex, nofollow, noarchive",
      "referrer-policy": "no-referrer",
    },
  });
export async function handleOrderTracking(
  request: Request,
  env: CommerceEnv,
): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  if (!path.startsWith("/api/v1/order-tracking/")) return null;
  if (request.method !== "GET") return reply({ error: { message: "Metodă nepermisă." } }, 405);
  try {
    await rateLimit(
      env.DB,
      "order-tracking",
      request.headers.get("cf-connecting-ip") ?? "local",
      60,
      60,
    );
    const token = path.slice("/api/v1/order-tracking/".length);
    const match = /^([a-f0-9-]{36})\.\d{13}\.[a-f0-9]{64}$/.exec(token);
    const missing = () => reply({ error: { message: "Link indisponibil sau expirat." } }, 404);
    if (!match || !env.INTEGRATION_ENCRYPTION_KEY) return missing();
    const order = await env.DB.prepare(
      "SELECT id,public_token,placed_at,order_number,order_status,fulfillment_status FROM orders WHERE id=?1 AND channel_id='channel_website'",
    )
      .bind(match[1])
      .first<
        TrackingIdentity & {
          order_number: string;
          order_status: string;
          fulfillment_status: string;
        }
      >();
    if (!order || !(await verifyOrderTrackingToken(env.INTEGRATION_ENCRYPTION_KEY, order, token)))
      return missing();
    const [items, shipment] = await Promise.all([
      env.DB.prepare(
        "SELECT product_name,quantity FROM order_items WHERE order_id=?1 ORDER BY created_at,id",
      )
        .bind(order.id)
        .all<{ product_name: string; quantity: number }>(),
      env.DB.prepare(
        "SELECT provider,awb,tracking_url,status FROM shipments WHERE order_id=?1 AND provider IN ('smartship',?2) AND status!='cancelled' ORDER BY updated_at DESC,id LIMIT 1",
      )
        .bind(order.id, SAMEDAY_EAWB_PROVIDER)
        .first<{
          provider: string;
          awb: string | null;
          tracking_url: string | null;
          status: string;
        }>(),
    ]);
    return reply({
      data: {
        number: order.order_number,
        placedAt: order.placed_at,
        status: order.order_status,
        fulfillment: order.fulfillment_status,
        shipmentStatus: shipment?.status ?? null,
        trackingUrl:
          shipment?.provider === SAMEDAY_EAWB_PROVIDER && shipment.awb
            ? SAMEDAY_TRACKING_URL
            : smartShipTrackingUrl(shipment?.tracking_url ?? null),
        ...(shipment?.provider === SAMEDAY_EAWB_PROVIDER ? { awb: shipment.awb } : {}),
        items: items.results,
      },
    });
  } catch (error) {
    const status =
      error && typeof error === "object" && "statusCode" in error ? Number(error.statusCode) : 503;
    return reply(
      { error: { message: "Urmărirea nu este disponibilă momentan." } },
      status >= 400 && status <= 599 ? status : 503,
    );
  }
}
