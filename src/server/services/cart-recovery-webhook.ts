import { checkoutSettingsSchema } from "@/lib/checkout-settings";
import { readSetting } from "./growth-settings";
import { boundedBytes } from "../api/bounded-json";
import type { CommerceEnv } from "../integrations/provider-runtime";
export async function verifyRecoveryWebhook(
  body: string,
  headers: Headers,
  secret: string,
  now = Date.now(),
) {
  const id = headers.get("svix-id"),
    timestamp = headers.get("svix-timestamp"),
    signatures = headers.get("svix-signature");
  if (
    !id ||
    !timestamp ||
    !signatures ||
    !/^\d+$/.test(timestamp) ||
    Math.abs(now / 1000 - Number(timestamp)) > 300
  )
    return false;
  const raw = Uint8Array.from(atob(secret.replace(/^whsec_/, "")), (c) => c.charCodeAt(0)),
    key = await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, [
      "sign",
    ]);
  const signature = btoa(
    String.fromCharCode(
      ...new Uint8Array(
        await crypto.subtle.sign(
          "HMAC",
          key,
          new TextEncoder().encode(`${id}.${timestamp}.${body}`),
        ),
      ),
    ),
  );
  return signatures.split(/\s+/).some((s) => {
    const [version, value] = s.split(",");
    if (version !== "v1" || !value) return false;
    let mismatch = signature.length ^ value.length;
    for (let i = 0; i < signature.length; i++)
      mismatch |= signature.charCodeAt(i) ^ (value.charCodeAt(i) || 0);
    return mismatch === 0;
  });
}
export async function handleRecoveryWebhook(
  request: Request,
  env: CommerceEnv,
): Promise<Response | null> {
  if (new URL(request.url).pathname !== "/api/v1/webhooks/resend") return null;
  const reply = (status: number) =>
    Response.json(
      { received: status === 200 },
      { status, headers: { "cache-control": "no-store" } },
    );
  if (request.method !== "POST") return reply(405);
  if (!env.RESEND_WEBHOOK_SECRET) return reply(503);
  try {
    const body = new TextDecoder().decode(await boundedBytes(request, 65536));
    if (!(await verifyRecoveryWebhook(body, request.headers, env.RESEND_WEBHOOK_SECRET)))
      return reply(401);
    const event = JSON.parse(body) as { type: string; data?: { email_id?: string } };
    if (
      !event.data?.email_id ||
      !["email.delivered", "email.bounced", "email.complained"].includes(event.type)
    )
      return reply(200);
    const now = new Date().toISOString();
    const deliveryStatus = event.type.slice("email.".length);
    await env.DB.prepare(
      `UPDATE provider_operations SET email_delivery_status=?2,email_delivery_at=?3
       WHERE provider='resend' AND operation_type='email.send' AND external_id=?1
       AND CASE ?2 WHEN 'complained' THEN 3 WHEN 'bounced' THEN 2 ELSE 1 END >
           CASE email_delivery_status WHEN 'complained' THEN 3 WHEN 'bounced' THEN 2 WHEN 'delivered' THEN 1 ELSE 0 END`,
    )
      .bind(event.data.email_id, deliveryStatus, now)
      .run();
    const row = await env.DB.prepare(
      "SELECT d.id,c.recovery_consent_email_hash hash FROM cart_recovery_deliveries d LEFT JOIN carts c ON c.id=d.cart_id WHERE d.provider_id=?1",
    )
      .bind(event.data.email_id)
      .first<{ id: string; hash: string | null }>();
    if (!row) return reply(200);
    if (event.type === "email.delivered")
      await env.DB.prepare(
        "UPDATE cart_recovery_deliveries SET delivered_at=COALESCE(delivered_at,?2) WHERE id=?1 AND status NOT IN('bounced','complained')",
      )
        .bind(row.id, now)
        .run();
    else {
      const status = event.type === "email.bounced" ? "bounced" : "complained";
      await env.DB.prepare("UPDATE cart_recovery_deliveries SET status=?2,reason=?2 WHERE id=?1")
        .bind(row.id, status)
        .run();
      if (row.hash) {
        const checkout = await readSetting(env.DB, "commerce.checkout", checkoutSettingsSchema);
        const expiry = new Date(Date.now() + checkout.cartRetentionHours * 3600_000).toISOString();
        await env.DB.batch([
          env.DB.prepare(
            "INSERT INTO cart_recovery_suppressions(email_hash,reason,expires_at) VALUES(?1,?2,?3) ON CONFLICT(email_hash) DO UPDATE SET reason=excluded.reason,expires_at=excluded.expires_at",
          ).bind(row.hash, status, new Date(Date.now() + 30 * 86400_000).toISOString()),
          env.DB.prepare(
            "UPDATE carts SET recovery_unsubscribed_at=?2,recovery_consent_at=NULL,expires_at=MIN(expires_at,?3) WHERE recovery_consent_email_hash=?1",
          ).bind(row.hash, now, expiry),
          env.DB.prepare(
            "UPDATE cart_recovery_deliveries SET status='cancelled',reason='Adresă suprimată' WHERE cart_id IN(SELECT id FROM carts WHERE recovery_consent_email_hash=?1) AND status='pending'",
          ).bind(row.hash),
        ]);
      }
    }
    return reply(200);
  } catch {
    return reply(400);
  }
}
