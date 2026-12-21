import type { GiftDraft } from "@/lib/gift-mode";
import { encryptSecretValue, decryptSecretValue } from "./growth-settings";
import { digestHex, type CommerceEnv } from "../integrations/provider-runtime";
export type GiftEnvelope = { token: string | null; dedication: string; cards?: GiftDraft["cards"] };
export async function giftStatement(
  db: D1Database,
  env: CommerceEnv,
  orderId: string,
  gift: GiftDraft,
) {
  const token = gift.dedication
    ? Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("")
    : null;
  const data = await encryptSecretValue(
    env,
    JSON.stringify({
      token,
      dedication: gift.dedication,
      ...(gift.cards?.length ? { cards: gift.cards } : {}),
    } satisfies GiftEnvelope),
    "order-gift:" + orderId,
  );
  return db
    .prepare(
      "INSERT INTO order_gifts(order_id,public_token_hash,ciphertext,iv,expires_at) VALUES(?1,?2,?3,?4,?5)",
    )
    .bind(
      orderId,
      token ? await digestHex("SHA-256", token) : null,
      data.ciphertext,
      data.iv,
      new Date(Date.now() + 90 * 86400000).toISOString(),
    );
}
export async function orderGift(env: CommerceEnv, orderId: string) {
  const row = await env.DB.prepare(
    "SELECT ciphertext,iv,expires_at,invoice_delivery_status,invoice_sent_at FROM order_gifts WHERE order_id=?1 AND expires_at>?2",
  )
    .bind(orderId, new Date().toISOString())
    .first<{
      ciphertext: string;
      iv: string;
      expires_at: string;
      invoice_delivery_status: string;
      invoice_sent_at: string | null;
    }>();
  if (!row) return null;
  const gift = JSON.parse(
    await decryptSecretValue(env, row, "order-gift:" + orderId),
  ) as GiftEnvelope;
  return {
    ...gift,
    url: gift.token ? new URL("/dar/" + gift.token, env.PUBLIC_SITE_URL).href : null,
    expiresAt: row.expires_at,
    invoiceDelivery: row.invoice_delivery_status,
    invoiceSentAt: row.invoice_sent_at,
  };
}
