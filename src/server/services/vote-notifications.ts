import { z } from "zod";
import { hmacHex, type CommerceEnv } from "../integrations/provider-runtime";
import { encryptSecretValue, decryptSecretValue } from "./growth-settings";
import { listPublicCatalog } from "../db/catalog.repository";
import { sendEmail } from "../integrations/resend";
import { escapeEmailHtml } from "./email-center";
import { productPath, productPublicSlug } from "@/lib/product-url";
export const voteNotificationInput = z
  .object({
    candidateId: z.string().regex(/^magic-vote-[1-3]$/),
    email: z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((v) => v.toLowerCase()),
    locale: z.enum(["ro", "en"]),
    website: z.string().max(0),
  })
  .strict();
const key = (env: CommerceEnv) => {
  if (!env.INTEGRATION_ENCRYPTION_KEY) throw Error("Missing encryption configuration");
  return env.INTEGRATION_ENCRYPTION_KEY;
};
export async function subscribeVoteNotification(
  env: CommerceEnv,
  voterHash: string,
  input: z.infer<typeof voteNotificationInput>,
) {
  const id = crypto.randomUUID();
  const emailHash = await hmacHex(key(env), "vote-notification-email:" + input.email);
  const sealed = await encryptSecretValue(env, input.email, "vote-notification:" + id);
  // The confirmed ballot and the absence of an activated launch are checked in the same statement as the insert.
  const result = await env.DB.prepare(
    `INSERT INTO magic_vote_notification_subscriptions(id,candidate_id,email_hash,email_ciphertext,locale,voter_hash)
 SELECT ?1,?2,?3,?4,?5,?6 WHERE EXISTS(SELECT 1 FROM magic_vote_ballots WHERE candidate_id=?2 AND voter_hash=?6)
 AND NOT EXISTS(SELECT 1 FROM magic_vote_notification_settings WHERE candidate_id=?2 AND activated_at IS NOT NULL)
 ON CONFLICT(candidate_id,email_hash) DO NOTHING`,
  )
    .bind(id, input.candidateId, emailHash, JSON.stringify(sealed), input.locale, voterHash)
    .run();
  if (!result.meta.changes) {
    const allowed = await env.DB.prepare(
      `SELECT 1 FROM magic_vote_ballots WHERE candidate_id=?1 AND voter_hash=?2 AND NOT EXISTS(SELECT 1 FROM magic_vote_notification_settings WHERE candidate_id=?1 AND activated_at IS NOT NULL)`,
    )
      .bind(input.candidateId, voterHash)
      .first();
    if (!allowed) return false;
    const withdrawn = await env.DB.prepare(
      "SELECT id FROM magic_vote_notification_subscriptions WHERE candidate_id=?1 AND email_hash=?2 AND voter_hash=?3 AND state='unsubscribed' AND sent_at IS NULL",
    )
      .bind(input.candidateId, emailHash, voterHash)
      .first<{ id: string }>();
    if (withdrawn) {
      const replacement = await encryptSecretValue(
        env,
        input.email,
        "vote-notification:" + withdrawn.id,
      );
      await env.DB.prepare(
        "UPDATE magic_vote_notification_subscriptions SET state='pending',email_ciphertext=?2,locale=?3 WHERE id=?1 AND state='unsubscribed' AND sent_at IS NULL AND EXISTS(SELECT 1 FROM magic_vote_ballots WHERE candidate_id=?4 AND voter_hash=?5) AND NOT EXISTS(SELECT 1 FROM magic_vote_notification_settings WHERE candidate_id=?4 AND activated_at IS NOT NULL)",
      )
        .bind(withdrawn.id, JSON.stringify(replacement), input.locale, input.candidateId, voterHash)
        .run();
    }
  }
  // Identical success for existing addresses, including when another visitor subscribed.
  return true;
}
export async function cancelVoteNotification(
  env: CommerceEnv,
  candidateId: string,
  voterHash: string,
) {
  await env.DB.prepare(
    "UPDATE magic_vote_notification_subscriptions SET state='unsubscribed',email_ciphertext='' WHERE candidate_id=?1 AND voter_hash=?2 AND state IN('pending','sending','review')",
  )
    .bind(candidateId, voterHash)
    .run();
}
export async function notificationToken(env: CommerceEnv, id: string) {
  return `${id}.${await hmacHex(key(env), "vote-notification-unsubscribe:" + id)}`;
}
export async function unsubscribeVoteNotification(env: CommerceEnv, token: string, apply: boolean) {
  const [id, sig, ...rest] = token.split(".");
  if (rest.length || !/^[a-f0-9-]{36}$/.test(id ?? "") || !/^[a-f0-9]{64}$/.test(sig ?? ""))
    return false;
  const expected = await notificationToken(env, id);
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++)
    mismatch |= expected.charCodeAt(i) ^ token.charCodeAt(i);
  if (mismatch) return false;
  if (apply)
    await env.DB.prepare(
      "UPDATE magic_vote_notification_subscriptions SET state='unsubscribed',email_ciphertext='' WHERE id=?1 AND state IN('pending','sending','sent','review')",
    )
      .bind(id)
      .run();
  return true;
}
export async function listNotificationProducts(env: CommerceEnv) {
  return (await listPublicCatalog(env.DB))
    .filter((p) => p.availability === "available" && p.price !== null && p.price > 0)
    .map((p) => ({ id: p.id, name: p.name, slug: p.slug }));
}
export async function activateVoteNotification(
  env: CommerceEnv,
  candidateId: string,
  productId: string,
  actor: { id: string; email: string },
) {
  const product = (await listNotificationProducts(env)).find((p) => p.id === productId);
  if (!product) return false;
  const now = new Date().toISOString();
  const [result] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO magic_vote_notification_settings(candidate_id,product_id,activated_at,activated_by) SELECT id,?2,?3,?4 FROM magic_vote_candidates WHERE id=?1 ON CONFLICT(candidate_id) DO NOTHING`,
    ).bind(candidateId, product.id, now, actor.id),
    env.DB.prepare(
      "INSERT INTO audit_log(id,actor_admin_user_id,actor_label,action,entity_type,entity_id,after_json,metadata_json) SELECT ?1,?2,?3,'magic_vote.notification.activate','magic_vote_candidate',?4,?5,'{}' WHERE changes()=1",
    ).bind(crypto.randomUUID(), actor.id, actor.email, candidateId, JSON.stringify({ productId })),
  ]);
  return result.meta.changes === 1;
}
export async function deliverVoteNotifications(
  env: CommerceEnv,
  candidateId: string,
  deliver: typeof sendEmail = sendEmail,
) {
  // Real transport is only permitted in production and only via an explicitly approved admin action.
  if (env.APP_ENV !== "production" && deliver === sendEmail)
    return { sent: 0, review: 0, disabled: true };
  const campaign = await env.DB.prepare(
    `SELECT s.product_id,c.title_ro,c.title_en FROM magic_vote_notification_settings s JOIN magic_vote_candidates c ON c.id=s.candidate_id WHERE s.candidate_id=?1 AND s.activated_at IS NOT NULL`,
  )
    .bind(candidateId)
    .first<{ product_id: string; title_ro: string; title_en: string }>();
  const product =
    campaign && (await listNotificationProducts(env)).find((p) => p.id === campaign.product_id);
  if (!campaign || !product) return { sent: 0, review: 0, disabled: true };
  const { results } = await env.DB.prepare(
    "SELECT id FROM magic_vote_notification_subscriptions WHERE candidate_id=?1 AND state='pending' ORDER BY created_at,id LIMIT 20",
  )
    .bind(candidateId)
    .all<{ id: string }>();
  let sent = 0,
    review = 0;
  for (const row of results) {
    // Atomic claim prevents simultaneous sends. An ambiguous delivery requires review, never automatic retry.
    const claimed = await env.DB.prepare(
      "UPDATE magic_vote_notification_subscriptions SET state='sending' WHERE id=?1 AND state='pending' RETURNING email_ciphertext,locale",
    )
      .bind(row.id)
      .first<{ email_ciphertext: string; locale: "ro" | "en" }>();
    if (!claimed) continue;
    try {
      if (!(await listNotificationProducts(env)).some((p) => p.id === campaign.product_id)) {
        await env.DB.prepare(
          "UPDATE magic_vote_notification_subscriptions SET state='pending' WHERE id=?1 AND state='sending'",
        )
          .bind(row.id)
          .run();
        break;
      }
      const email = await decryptSecretValue(
        env,
        JSON.parse(claimed.email_ciphertext),
        "vote-notification:" + row.id,
      );
      const base = env.PUBLIC_SITE_URL || "https://cutiutamagica.eu",
        en = claimed.locale === "en";
      const url = new URL(
        en ? `/en/music-box/${productPublicSlug(product.slug)}` : productPath(product.slug),
        base,
      ).href;
      const unsubscribe = new URL("/api/v1/magic-vote/unsubscribe", base);
      unsubscribe.searchParams.set("token", await notificationToken(env, row.id));
      const title = en ? campaign.title_en : campaign.title_ro,
        subject = en ? `${title} is now available` : `${title} este acum disponibilă`,
        message = en
          ? "The music box you asked to hear about is now available."
          : "Cutiuța pentru care ai cerut o notificare este acum disponibilă.";
      if (
        !(await env.DB.prepare(
          "SELECT 1 FROM magic_vote_notification_subscriptions WHERE id=?1 AND state='sending'",
        )
          .bind(row.id)
          .first())
      )
        continue;
      await deliver(env, {
        to: email,
        subject,
        text: `${message}\n${url}\n${en ? "Unsubscribe" : "Renunță la notificare"}: ${unsubscribe.href}`,
        html: `<p>${escapeEmailHtml(message)}</p><p><a href="${escapeEmailHtml(url)}">${escapeEmailHtml(title)}</a></p><p><a href="${escapeEmailHtml(unsubscribe.href)}">${en ? "Unsubscribe" : "Renunță la notificare"}</a></p>`,
        unsubscribeUrl: unsubscribe.href,
        idempotencyKey: `vote-notification/${row.id}`,
        entityType: "magic_vote_candidate",
        entityId: candidateId,
      });
      await env.DB.prepare(
        "UPDATE magic_vote_notification_subscriptions SET state='sent',email_ciphertext='',sent_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?1 AND state='sending'",
      )
        .bind(row.id)
        .run();
      sent++;
    } catch {
      await env.DB.prepare(
        "UPDATE magic_vote_notification_subscriptions SET state='review' WHERE id=?1 AND state='sending'",
      )
        .bind(row.id)
        .run();
      review++;
    }
  }
  return { sent, review, disabled: false };
}
