import { hmacHex, type CommerceEnv } from "../integrations/provider-runtime";
export type TrackingIdentity = { id: string; public_token: string; placed_at: string };
const MAX_AGE = 180 * 86400000;
export async function orderTrackingToken(secret: string, order: TrackingIdentity) {
  const expiry = Date.parse(order.placed_at) + MAX_AGE;
  if (!Number.isFinite(expiry)) return null;
  const payload = `${order.id}.${expiry}`;
  return `${payload}.${await hmacHex(secret, `order-tracking:${payload}:${order.public_token}`)}`;
}
export async function verifyOrderTrackingToken(
  secret: string,
  order: TrackingIdentity,
  token: string,
  now = Date.now(),
) {
  const expected = await orderTrackingToken(secret, order);
  if (!expected || now >= Date.parse(order.placed_at) + MAX_AGE || token.length !== expected.length)
    return false;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++)
    mismatch |= expected.charCodeAt(i) ^ token.charCodeAt(i);
  return mismatch === 0;
}
export async function orderTrackingLink(env: CommerceEnv, orderId: string) {
  if (!env.INTEGRATION_ENCRYPTION_KEY) return null;
  const order = await env.DB.prepare(
    "SELECT id,public_token,placed_at FROM orders WHERE id=?1 AND channel_id='channel_website'",
  )
    .bind(orderId)
    .first<TrackingIdentity>();
  if (!order) return null;
  const token = await orderTrackingToken(env.INTEGRATION_ENCRYPTION_KEY, order);
  return token ? new URL("/urmareste-comanda/" + token, env.PUBLIC_SITE_URL).href : null;
}
