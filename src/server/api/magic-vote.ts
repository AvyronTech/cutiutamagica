import {
  subscribeVoteNotification,
  cancelVoteNotification,
  voteNotificationInput,
  unsubscribeVoteNotification,
  listNotificationProducts,
  activateVoteNotification,
  deliverVoteNotifications,
} from "../services/vote-notifications";
import { authenticateAdminRequest } from "@/lib/admin-auth";
import {
  voteCandidateSchema,
  type PublicVoteCandidate,
  type AdminVoteCandidate,
} from "@/lib/magic-vote";
import { hmacHex, digestHex, type CommerceEnv } from "../integrations/provider-runtime";
import { rateLimit } from "../security/events";
import { boundedJson } from "./bounded-json";
import { z } from "zod";
const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(data, {
    status,
    headers: {
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex, nofollow",
      ...headers,
    },
  });
const name = (r: Request) => (new URL(r.url).protocol === "https:" ? "__Host-cm_vote" : "cm_vote");
async function voter(request: Request, env: CommerceEnv) {
  const value = (request.headers.get("cookie") ?? "")
    .split(";")
    .map((v) => v.trim())
    .filter((v) => v.startsWith(name(request) + "="));
  if (value.length !== 1) return null;
  const parts = value[0].slice(name(request).length + 1).split(".");
  if (parts.length !== 2 || !/^[a-f0-9]{64}$/.test(parts[0]) || !/^[a-f0-9]{64}$/.test(parts[1]))
    return null;
  const signature = await hmacHex(env.INTEGRATION_ENCRYPTION_KEY!, "magic-vote:" + parts[0]);
  let mismatch = 0;
  for (let i = 0; i < 64; i++) mismatch |= signature.charCodeAt(i) ^ parts[1].charCodeAt(i);
  return mismatch ? null : parts[0];
}
export async function readPublicVoteCandidates(db: D1Database): Promise<PublicVoteCandidate[]> {
  const rows = await db
    .prepare(
      "SELECT c.id,c.title_ro,c.title_en,c.description_ro,c.description_en,c.image_url,c.status,c.position,c.archived_votes+(SELECT COUNT(*) FROM magic_vote_ballots b WHERE b.candidate_id=c.id) AS votes FROM magic_vote_candidates c ORDER BY position,id",
    )
    .all<PublicVoteCandidate>();
  return rows.results;
}

async function voterChoices(db: D1Database, voterHash: string): Promise<string[]> {
  const result = await db
    .prepare("SELECT candidate_id FROM magic_vote_ballots WHERE voter_hash=?1")
    .bind(voterHash)
    .all<{ candidate_id: string }>();
  return result.results.map((row) => row.candidate_id);
}

export async function handleMagicVote(
  request: Request,
  env: CommerceEnv,
): Promise<Response | null> {
  const url = new URL(request.url),
    path = url.pathname,
    admin = path === "/api/v1/admin/magic-vote";
  const adminNotify = path === "/api/v1/admin/magic-vote/notification";
  const notification = path === "/api/v1/magic-vote/notification";
  const unsubscribe = path === "/api/v1/magic-vote/unsubscribe";
  if (
    !admin &&
    !adminNotify &&
    !notification &&
    !unsubscribe &&
    !["/api/v1/magic-vote", "/api/v1/magic-vote/session"].includes(path)
  )
    return null;
  try {
    if (unsubscribe) {
      if (!["GET", "POST"].includes(request.method)) return json({}, 405);
      const token = url.searchParams.get("token") ?? "";
      if (!(await unsubscribeVoteNotification(env, token, request.method === "POST")))
        return json({ error: { message: "Link invalid." } }, 400);
      return new Response(
        request.method === "GET"
          ? `<!doctype html><html lang="ro"><meta charset="utf-8"><meta name="robots" content="noindex"><title>Renunță la notificare / Unsubscribe</title><body><form method="post"><button>Renunță la notificare / Unsubscribe</button></form></body></html>`
          : "Notificarea a fost dezactivată. / Unsubscribed.",
        {
          headers: {
            "content-type":
              request.method === "GET" ? "text/html; charset=utf-8" : "text/plain; charset=utf-8",
            "cache-control": "private, no-store",
            "x-robots-tag": "noindex, nofollow",
            "referrer-policy": "no-referrer",
          },
        },
      );
    }
    if (adminNotify) {
      const actor = await authenticateAdminRequest(
        request,
        env,
        request.method === "GET" ? "catalog.read" : "catalog.write",
      );
      if (request.method === "GET") return json({ data: await listNotificationProducts(env) });
      if (request.method !== "POST" || request.headers.get("origin") !== url.origin)
        return json({}, 403);
      const parsed = z
        .object({
          candidateId: z.string().regex(/^magic-vote-[1-3]$/),
          action: z.enum(["activate", "send"]),
          productId: z.string().max(160).optional(),
          approved: z.literal(true),
        })
        .strict()
        .safeParse(await boundedJson(request, 512));
      if (!parsed.success) return json({ error: { message: "Date invalide." } }, 400);
      if (parsed.data.action === "activate") {
        if (
          !parsed.data.productId ||
          !(await activateVoteNotification(
            env,
            parsed.data.candidateId,
            parsed.data.productId,
            actor,
          ))
        )
          return json(
            { error: { message: "Produsul trebuie să fie disponibil și activarea unică." } },
            409,
          );
        return json({ data: { ok: true } });
      }
      await env.DB.prepare(
        "INSERT INTO audit_log(id,actor_admin_user_id,actor_label,action,entity_type,entity_id,metadata_json) VALUES(?1,?2,?3,'magic_vote.notification.send.approved','magic_vote_candidate',?4,'{}')",
      )
        .bind(crypto.randomUUID(), actor.id, actor.email, parsed.data.candidateId)
        .run();
      return json({ data: await deliverVoteNotifications(env, parsed.data.candidateId) });
    }
    if (notification) {
      if (
        !["POST", "DELETE"].includes(request.method) ||
        request.headers.get("origin") !== url.origin
      )
        return json({}, 403);
      if (!env.INTEGRATION_ENCRYPTION_KEY) throw Error();
      const id = await voter(request, env);
      if (!id) return json({}, 403);
      const voterHash = await digestHex("SHA-256", id);
      const network = await hmacHex(
        env.INTEGRATION_ENCRYPTION_KEY,
        "vote-network:" + (request.headers.get("cf-connecting-ip") ?? "local"),
      );
      await rateLimit(env.DB, "magic-vote-notification", network, 10, 3600);
      await rateLimit(env.DB, "magic-vote-notification-voter", voterHash, 5, 3600);
      const raw = await boundedJson(request, 1024);
      if (request.method === "DELETE") {
        const parsed = z
          .object({ candidateId: z.string().regex(/^magic-vote-[1-3]$/) })
          .strict()
          .safeParse(raw);
        if (!parsed.success) return json({}, 400);
        await cancelVoteNotification(env, parsed.data.candidateId, voterHash);
        return json({ data: { ok: true } });
      }
      const parsed = voteNotificationInput.safeParse(raw);
      if (!parsed.success) return json({ error: { message: "Date invalide." } }, 400);
      if (!(await subscribeVoteNotification(env, voterHash, parsed.data)))
        return json({ error: { message: "Notificarea nu este disponibilă." } }, 409);
      return json({ data: { ok: true } });
    }
    if (admin) {
      const actor = await authenticateAdminRequest(
        request,
        env,
        request.method === "GET" ? "catalog.read" : "catalog.write",
      );
      if (request.method === "PATCH") {
        if (request.headers.get("origin") !== url.origin)
          return json({ error: { message: "Origine nepermisă." } }, 403);
        const parsed = voteCandidateSchema.safeParse(await boundedJson(request, 4096));
        if (!parsed.success)
          return json(
            { error: { message: parsed.error.issues[0]?.message ?? "Date invalide." } },
            400,
          );
        const c = parsed.data;
        const current = await env.DB.prepare(
          "SELECT image_url,title_ro,title_en,archived_votes+(SELECT COUNT(*) FROM magic_vote_ballots WHERE candidate_id=c.id)+(SELECT COUNT(*) FROM magic_vote_notification_subscriptions WHERE candidate_id=c.id) AS votes FROM magic_vote_candidates c WHERE id=?1",
        )
          .bind(c.id)
          .first<{ image_url: string; title_ro: string; title_en: string; votes: number }>();
        if (
          current?.votes &&
          (current.image_url !== c.image_url ||
            current.title_ro !== c.title_ro ||
            current.title_en !== c.title_en)
        )
          return json(
            {
              error: {
                message:
                  "Identitatea unei propuneri care a primit voturi nu poate fi înlocuită. Poți închide votarea.",
              },
            },
            409,
          );

        await env.DB.batch([
          env.DB.prepare(
            "INSERT INTO audit_log(id,actor_admin_user_id,actor_label,action,entity_type,entity_id,after_json,metadata_json) SELECT ?1,?2,?3,'magic_vote.update','magic_vote_candidate',id,?4,'{}' FROM magic_vote_candidates WHERE id=?5 AND version=?6 AND ((image_url=?7 AND title_ro=?8 AND title_en=?9) OR (archived_votes=0 AND NOT EXISTS(SELECT 1 FROM magic_vote_ballots WHERE candidate_id=?5) AND NOT EXISTS(SELECT 1 FROM magic_vote_notification_subscriptions WHERE candidate_id=?5)))",
          ).bind(
            crypto.randomUUID(),
            actor.id,
            actor.email,
            JSON.stringify(c),
            c.id,
            c.version,
            c.image_url,
            c.title_ro,
            c.title_en,
          ),
          env.DB.prepare(
            "UPDATE magic_vote_candidates SET title_ro=?1,title_en=?2,description_ro=?3,description_en=?4,image_url=?5,status=?6,position=?7,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?8 AND version=?9 AND ((image_url=?5 AND title_ro=?1 AND title_en=?2) OR (archived_votes=0 AND NOT EXISTS(SELECT 1 FROM magic_vote_ballots WHERE candidate_id=?8) AND NOT EXISTS(SELECT 1 FROM magic_vote_notification_subscriptions WHERE candidate_id=?8)))",
          ).bind(
            c.title_ro,
            c.title_en,
            c.description_ro,
            c.description_en,
            c.image_url,
            c.status,
            c.position,
            c.id,
            c.version,
          ),
        ]).then((results) => {
          if (!results[1].meta.changes) throw Object.assign(Error(), { statusCode: 409 });
        });
      } else if (request.method !== "GET")
        return json({ error: { message: "Metodă nepermisă." } }, 405);
      const rows = await env.DB.prepare(
        `SELECT c.id,c.title_ro,c.title_en,c.description_ro,c.description_en,c.image_url,c.status,c.position,c.version,
          c.archived_votes+COUNT(b.candidate_id) AS votes,
          COUNT(CASE WHEN datetime(b.created_at)>=datetime('now','-7 days') THEN 1 END) AS votes_7d,
          COUNT(CASE WHEN datetime(b.created_at)>=datetime('now','-30 days') THEN 1 END) AS votes_30d,
          MAX(b.created_at) AS last_vote_at,
          (SELECT COUNT(*) FROM magic_vote_notification_subscriptions n WHERE n.candidate_id=c.id AND n.state!='unsubscribed') AS subscriptions,
          (SELECT COUNT(*) FROM magic_vote_notification_subscriptions n WHERE n.candidate_id=c.id AND n.sent_at IS NOT NULL) AS notifications_sent,
          (SELECT COUNT(*) FROM magic_vote_notification_subscriptions n WHERE n.candidate_id=c.id AND n.state='pending') AS notifications_pending,
          (SELECT COUNT(*) FROM magic_vote_notification_subscriptions n WHERE n.candidate_id=c.id AND n.state IN('sending','review')) AS notifications_review,
          (SELECT activated_at FROM magic_vote_notification_settings n WHERE n.candidate_id=c.id) AS activated_at,
          (SELECT product_id FROM magic_vote_notification_settings n WHERE n.candidate_id=c.id) AS notification_product_id
         FROM magic_vote_candidates c LEFT JOIN magic_vote_ballots b ON b.candidate_id=c.id
         GROUP BY c.id ORDER BY c.position,c.id`,
      ).all<AdminVoteCandidate>();
      return json({ data: rows.results });
    }
    if (path.endsWith("/session")) {
      if (request.method === "GET") {
        const id = env.INTEGRATION_ENCRYPTION_KEY ? await voter(request, env) : null;
        return json({
          data: { voted: id ? await voterChoices(env.DB, await digestHex("SHA-256", id)) : [] },
        });
      }
      if (request.method !== "POST") return json({ error: { message: "Metodă nepermisă." } }, 405);
      if (request.headers.get("origin") !== url.origin)
        return json({ error: { message: "Origine nepermisă." } }, 403);
      if (!env.INTEGRATION_ENCRYPTION_KEY) throw Error();
      await rateLimit(
        env.DB,
        "vote-session",
        request.headers.get("cf-connecting-ip") ?? "local",
        20,
        3600,
      );
      const id =
        (await voter(request, env)) ??
        Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
          b.toString(16).padStart(2, "0"),
        ).join("");
      const sig = await hmacHex(env.INTEGRATION_ENCRYPTION_KEY, "magic-vote:" + id);
      const voted = await voterChoices(env.DB, await digestHex("SHA-256", id));
      return json({ data: { voted } }, 200, {
        "set-cookie": `${name(request)}=${id}.${sig}; Path=/; HttpOnly; SameSite=Lax; Max-Age=7776000${url.protocol === "https:" ? "; Secure" : ""}`,
      });
    }
    if (request.method === "GET") return json({ data: await readPublicVoteCandidates(env.DB) });
    if (request.method !== "POST" && request.method !== "DELETE")
      return json({ error: { message: "Metodă nepermisă." } }, 405);
    if (request.headers.get("origin") !== url.origin)
      return json({ error: { message: "Origine nepermisă." } }, 403);
    if (!env.INTEGRATION_ENCRYPTION_KEY) throw Error();
    const id = await voter(request, env);
    if (!id) return json({ error: { message: "Deschide din nou votarea." } }, 403);
    const voterHash = await digestHex("SHA-256", id);
    const network = await hmacHex(
      env.INTEGRATION_ENCRYPTION_KEY,
      "vote-network:" + (request.headers.get("cf-connecting-ip") ?? "local"),
    );
    if (request.method === "DELETE") {
      await rateLimit(env.DB, "magic-vote-reset", network, 6, 3600);
      // A shared network is never sufficient to withdraw another visitor's ballot.
      await env.DB.prepare("DELETE FROM magic_vote_ballots WHERE voter_hash=?1")
        .bind(voterHash)
        .run();
      return json({ data: { voted: [] } });
    }
    const input = z
      .object({ candidateId: z.string().regex(/^magic-vote-[1-3]$/), website: z.string().max(0) })
      .strict()
      .safeParse(await boundedJson(request, 512));
    if (!input.success) return json({ error: { message: "Vot invalid." } }, 400);
    await rateLimit(env.DB, "magic-vote", network, 12, 3600);
    const row = await env.DB.prepare("SELECT status FROM magic_vote_candidates WHERE id=?1")
      .bind(input.data.candidateId)
      .first<{ status: string }>();
    if (row?.status !== "active")
      return json({ error: { message: "Votarea nu este deschisă pentru acest model." } }, 409);
    const result = await env.DB.prepare(
      `INSERT INTO magic_vote_ballots(candidate_id,voter_hash,network_hash)
       SELECT ?1,?2,?3 FROM magic_vote_candidates WHERE id=?1 AND status='active'
       AND NOT EXISTS(SELECT 1 FROM magic_vote_ballots WHERE voter_hash=?2 OR network_hash=?3)
       ON CONFLICT DO NOTHING`,
    )
      .bind(input.data.candidateId, voterHash, network)
      .run();
    const choices = await voterChoices(env.DB, voterHash);
    return json(
      { data: { voted: choices.length > 0, choices, alreadyVoted: !result.meta.changes } },
      200,
    );
  } catch (e) {
    const status = e && typeof e === "object" && "statusCode" in e ? Number(e.statusCode) : 503;
    return json(
      {
        error: {
          message:
            status === 429
              ? "Ai trimis mai multe încercări. Revino puțin mai târziu."
              : status === 409
                ? "Propunerea a fost actualizată. Reîncarcă datele."
                : "Votarea nu este disponibilă acum.",
        },
      },
      status,
    );
  }
}
