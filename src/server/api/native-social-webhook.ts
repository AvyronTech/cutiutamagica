import { credential } from "../services/growth-settings";
import {
  constantTimeEqual,
  digestHex,
  hmacHex,
  type CommerceEnv,
} from "../integrations/provider-runtime";
import { boundedBytes } from "./bounded-json";
const provider = "meta_social";
export async function handleNativeSocialWebhook(
  request: Request,
  env: CommerceEnv,
): Promise<Response> {
  const url = new URL(request.url);
  const headers = { "cache-control": "no-store", "content-type": "text/plain; charset=utf-8" };
  if (request.method === "GET") {
    const expected = await credential(env, "meta_webhook_verify");
    const supplied = url.searchParams.get("hub.verify_token") ?? "";
    const challenge = url.searchParams.get("hub.challenge") ?? "";
    return expected &&
      url.searchParams.get("hub.mode") === "subscribe" &&
      constantTimeEqual(expected, supplied) &&
      /^\d{1,100}$/.test(challenge)
      ? new Response(challenge, { headers })
      : new Response("Forbidden", { status: 403, headers });
  }
  if (request.method !== "POST")
    return new Response("Method not allowed", { status: 405, headers });
  const secret = await credential(env, "meta_webhook_secret");
  const signature = request.headers.get("x-hub-signature-256") ?? "";
  if (!secret || !/^sha256=[a-f0-9]{64}$/.test(signature))
    return new Response("Forbidden", { status: 403, headers });
  try {
    const raw = await boundedBytes(request, 256_000);
    const text = new TextDecoder("utf-8", { fatal: true }).decode(raw);
    if (!constantTimeEqual(signature, "sha256=" + (await hmacHex(secret, text))))
      return new Response("Forbidden", { status: 403, headers });
    const payload = JSON.parse(text) as {
      object?: string;
      entry?: Array<{ id?: string; changes?: Array<{ field?: string }> }>;
    };
    const expectedIds = new Set(["1154774271054604", "17841421482828090"]);
    const account = await env.DB.prepare(
      "SELECT external_account_id AS id FROM social_accounts WHERE id='social_threads_business' AND status='active'",
    ).first<{ id: string }>();
    if (account?.id) expectedIds.add(account.id);
    if (
      !["page", "instagram", "threads"].includes(payload.object ?? "") ||
      !Array.isArray(payload.entry) ||
      !payload.entry.some((e) => expectedIds.has(String(e.id)))
    )
      return new Response("Ignored", { headers });
    const hash = await digestHex("SHA-256", raw.buffer);
    const now = new Date().toISOString();
    // Store minimal receipt only. Never retain messages, comments, sender identifiers or raw payload.
    await env.DB.batch([
      env.DB.prepare(
        "INSERT OR IGNORE INTO webhook_events(id,provider,event_type,signature_valid,payload_hash,status,processed_at) VALUES(?,?,?,1,?,'processed',?)",
      ).bind(crypto.randomUUID(), provider, `social.${payload.object}`, hash, now),
      env.DB.prepare(
        "DELETE FROM webhook_events WHERE id IN (SELECT id FROM webhook_events WHERE provider=? AND datetime(received_at)<datetime('now','-30 days') LIMIT 100)",
      ).bind(provider),
    ]);
    return new Response("EVENT_RECEIVED", { headers });
  } catch {
    return new Response("Invalid event", { status: 400, headers });
  }
}
