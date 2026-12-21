import { authenticateAdminRequest } from "@/lib/admin-auth";
import { orderGift } from "../services/gift-mode";
import { decryptSecretValue } from "../services/growth-settings";
import { digestHex, type CommerceEnv } from "../integrations/provider-runtime";
import { rateLimit } from "../security/events";
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex, nofollow, noarchive",
      "referrer-policy": "no-referrer",
    },
  });
export async function handleGiftMode(request: Request, env: CommerceEnv): Promise<Response | null> {
  const path = new URL(request.url).pathname,
    admin = path.match(/^\/api\/v1\/admin\/orders\/([a-zA-Z0-9_-]+)\/gift$/),
    pub = path.match(/^\/api\/v1\/gift\/([a-f0-9]{64})$/);
  if (!admin && !pub) return null;
  try {
    if (request.method !== "GET") return json({ error: { message: "Metodă nepermisă." } }, 405);
    if (admin) {
      await authenticateAdminRequest(request, env, "orders.read");
      const gift = await orderGift(env, admin[1]);
      const recipient = gift
        ? await env.DB.prepare(
            "SELECT full_name,phone_e164,line1,city,county FROM order_addresses WHERE order_id=?1 AND address_type='shipping'",
          )
            .bind(admin[1])
            .first()
        : null;
      return json({
        data: gift
          ? {
              dedication: gift.dedication,
              cards: gift.cards ?? [],
              url: gift.url,
              expiresAt: gift.expiresAt,
              invoiceDelivery: gift.invoiceDelivery,
              invoiceSentAt: gift.invoiceSentAt,
              recipient,
            }
          : null,
      });
    }
    await rateLimit(
      env.DB,
      "gift-read",
      request.headers.get("cf-connecting-ip") ?? "local",
      60,
      60,
    );
    const row = await env.DB.prepare(
      "SELECT g.order_id,g.ciphertext,g.iv FROM order_gifts g JOIN orders o ON o.id=g.order_id WHERE g.public_token_hash=?1 AND g.expires_at>?2 AND o.order_status!='cancelled' AND (o.payment_method_requested!='card' OR o.payment_status='paid')",
    )
      .bind(await digestHex("SHA-256", pub![1]), new Date().toISOString())
      .first<{ order_id: string; ciphertext: string; iv: string }>();
    if (!row) return json({ error: { message: "Dedicația nu este disponibilă." } }, 404);
    const gift = JSON.parse(await decryptSecretValue(env, row, "order-gift:" + row.order_id));
    return json({ data: { dedication: gift.dedication } });
  } catch (e) {
    const status = e && typeof e === "object" && "statusCode" in e ? Number(e.statusCode) : 503;
    return json({ error: { message: "Dedicația nu poate fi deschisă acum." } }, status);
  }
}
