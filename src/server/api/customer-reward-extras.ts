import { z } from "zod";
import { authenticateAdminRequest } from "@/lib/admin-auth";
import { imageDimensions } from "@/lib/workshop-image";
import { boundedFormData, boundedJson } from "./bounded-json";
import {
  currentReviewer,
  reviewFailure,
  reviewJson,
  reviewRate,
  sameOrigin,
} from "../review-accounts";
import { issuePostDeliveryReferral } from "../services/referrals";
import { safeErrorMetadata } from "../security/logging";

const COLLECTION_PATH = "/api/v1/customer/rewards/collections";
const ADMIN_PATH = "/api/v1/admin/rewards/collections";
const PHOTOS_LIMIT = 12_000_000;
const photoTypes = ["image/jpeg", "image/png"];
type Collection = {
  id: string;
  name: string;
  models: { id: string; slug: string; name: string }[];
};

/** Only distinct, currently published collections of released models can be submitted. */
async function collections(db: D1Database) {
  const rows = await db
    .prepare(
      `SELECT c.id,c.name,p.id AS product_id,p.slug,p.name AS product_name
    FROM collections c JOIN product_collections pc ON pc.collection_id=c.id JOIN products p ON p.id=pc.product_id
    WHERE c.status='active' AND c.published_at IS NOT NULL AND p.status='active' AND p.published_at IS NOT NULL
      AND p.product_type='music_box' AND p.storefront_state IN ('available','out_of_stock')
    ORDER BY CASE WHEN c.id='collection_all' THEN 0 ELSE 1 END,c.id,p.id`,
    )
    .all<{ id: string; name: string; product_id: string; slug: string; product_name: string }>();
  const grouped = new Map<string, Collection>();
  for (const row of rows.results) {
    const group = grouped.get(row.id) ?? { id: row.id, name: row.name, models: [] };
    group.models.push({ id: row.product_id, slug: row.slug, name: row.product_name });
    grouped.set(row.id, group);
  }
  const seen = new Set<string>();
  return [...grouped.values()].filter((group) => {
    const key = group.models.map((m) => m.id).join("|");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const validOrder = `o.fulfillment_status='delivered' AND o.order_status!='cancelled' AND o.payment_status!='refunded'
    AND NOT EXISTS(SELECT 1 FROM return_requests r WHERE r.order_id=o.id AND r.status NOT IN ('cancelled','rejected'))
    AND NOT EXISTS(SELECT 1 FROM order_tags t WHERE t.order_id=o.id AND t.tag='delivery_refused')`;
async function referrals(db: D1Database, accountId: string) {
  const code = await db
    .prepare(
      `SELECT rc.code,rc.expires_at AS expiresAt,rc.usage_limit-rc.used_count AS remaining,
    campaign.friend_reward_bani AS friendRewardBani, activity.stars AS stars
    FROM referral_codes rc JOIN referral_campaigns campaign ON campaign.id=rc.campaign_id
    JOIN orders o ON o.id=rc.source_order_id JOIN review_accounts a ON a.customer_id=rc.advocate_customer_id
    JOIN magic_reward_activities activity ON activity.code='referral_completed'
    WHERE a.id=?1 AND a.status='active' AND rc.status='active' AND rc.used_count<rc.usage_limit
      AND datetime(rc.expires_at)>CURRENT_TIMESTAMP AND campaign.status='active' AND activity.enabled=1 AND ${validOrder}
    ORDER BY rc.created_at DESC LIMIT 1`,
    )
    .bind(accountId)
    .first<{
      code: string;
      expiresAt: string;
      remaining: number;
      friendRewardBani: number;
      stars: number;
    }>();
  const eligible = await db
    .prepare(
      `SELECT o.id FROM orders o JOIN review_accounts a ON a.customer_id=o.customer_id
    WHERE a.id=?1 AND a.status='active' AND o.customer_email IS NOT NULL AND trim(o.customer_email)!='' AND ${validOrder} AND NOT EXISTS (SELECT 1 FROM referral_codes rc WHERE rc.source_order_id=o.id)
    AND EXISTS(SELECT 1 FROM referral_campaigns WHERE status='active' AND trigger_status='delivered')
    AND EXISTS(SELECT 1 FROM magic_reward_activities WHERE code='referral_completed' AND enabled=1)
    ORDER BY o.placed_at DESC LIMIT 1`,
    )
    .bind(accountId)
    .first<{ id: string }>();
  return { code, eligibleOrderId: eligible?.id ?? null };
}

async function customerData(db: D1Database, id: string) {
  const [options, submissions, reviews, awarded, referral] = await Promise.all([
    collections(db),
    db
      .prepare(
        `SELECT id,collection_id AS collectionId,collection_name AS collectionName,status,moderation_note AS moderationNote,created_at AS createdAt FROM collection_reward_submissions WHERE review_account_id=?1 ORDER BY created_at DESC LIMIT 50`,
      )
      .bind(id)
      .all(),
    db
      .prepare(
        `SELECT p.slug,r.status FROM product_reviews r JOIN products p ON p.id=r.product_id WHERE r.account_id=?1 AND r.review_scope='product' AND r.deleted_at IS NULL`,
      )
      .bind(id)
      .all<{ slug: string; status: string }>(),
    db
      .prepare(
        `SELECT source_id AS collectionId FROM magic_reward_activity_events WHERE review_account_id=?1 AND activity_code='collection_completed' AND source_type='collection'`,
      )
      .bind(id)
      .all<{ collectionId: string }>(),
    referrals(db, id),
  ]);
  return {
    collections: options,
    submissions: submissions.results,
    reviews: reviews.results,
    awarded: awarded.results.map((r) => r.collectionId),
    referral: { code: referral.code, canGenerate: Boolean(referral.eligibleOrderId) },
  };
}

async function submitCollection(request: Request, env: Env, accountId: string) {
  await reviewRate(env, [`collection-submission:${accountId}`], 4);
  const active = await env.DB.prepare(
    "SELECT 1 AS enabled FROM magic_reward_activities WHERE code='collection_completed' AND enabled=1 AND stars=15 AND EXISTS(SELECT 1 FROM magic_rewards_program WHERE code='magic_stars' AND enabled=1)",
  ).first();
  if (!active) throw reviewFailure("Beneficiul colecției este momentan indisponibil.", 409);
  const form = await boundedFormData(request, PHOTOS_LIMIT + 20_000);
  const input = z
    .object({ collectionId: z.string().min(1).max(128), note: z.string().trim().max(800) })
    .parse({ collectionId: form.get("collectionId"), note: form.get("note") ?? "" });
  const collection = (await collections(env.DB)).find((c) => c.id === input.collectionId);
  if (!collection) throw reviewFailure("Alege o colecție disponibilă.");
  const status = await env.DB.prepare(
    `SELECT 1 AS claimed WHERE EXISTS(SELECT 1 FROM collection_reward_submissions WHERE review_account_id=?1 AND collection_id=?2 AND status IN ('pending','approved')) OR EXISTS(SELECT 1 FROM magic_reward_activity_events WHERE review_account_id=?1 AND activity_code='collection_completed' AND source_type='collection' AND source_id=?2)`,
  )
    .bind(accountId, collection.id)
    .first();
  if (status) throw reviewFailure("Colecția este deja în verificare sau a fost recompensată.", 409);
  const files = form.getAll("photos");
  if (
    !files.length ||
    files.length > 3 ||
    files.some(
      (f) =>
        !(f instanceof File) || !photoTypes.includes(f.type) || f.size < 100 || f.size > 5_000_000,
    )
  )
    throw reviewFailure("Adaugă între una și trei fotografii JPG sau PNG, maximum 5 MB fiecare.");
  const id = crypto.randomUUID();
  const validated = [] as { file: File; bytes: Uint8Array<ArrayBuffer>; key: string; id: string }[];
  for (const file of files as File[]) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    try {
      const size = imageDimensions(bytes, file.type);
      if (!size || size.width * size.height > 25_000_000) throw Error();
    } catch {
      throw reviewFailure("Fotografie nevalidă sau prea mare.");
    }
    const photoId = crypto.randomUUID();
    validated.push({
      file,
      bytes,
      id: photoId,
      key: `private/collection-evidence/${id}/${photoId}`,
    });
  }
  try {
    for (const photo of validated) {
      await env.MEDIA.put(photo.key, photo.bytes, {
        httpMetadata: { contentType: photo.file.type },
      });
    }
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO collection_reward_submissions(id,review_account_id,collection_id,collection_name,models_json,note) VALUES(?1,?2,?3,?4,?5,?6)`,
      ).bind(
        id,
        accountId,
        collection.id,
        collection.name,
        JSON.stringify(collection.models),
        input.note,
      ),
      ...validated.map((photo, index) =>
        env.DB.prepare(
          `INSERT INTO collection_reward_photos(id,submission_id,object_key,content_type,sort_order) VALUES(?1,?2,?3,?4,?5)`,
        ).bind(photo.id, id, photo.key, photo.file.type, index),
      ),
    ]);
  } catch (error) {
    // A provider can commit before the response reaches the Worker. Keep the
    // private evidence if the submission exists, or when D1 cannot confirm it.
    const observed = await env.DB.prepare(
      "SELECT id FROM collection_reward_submissions WHERE id=?1 AND review_account_id=?2",
    )
      .bind(id, accountId)
      .first<{ id: string }>()
      .catch(() => undefined);
    if (observed) return reviewJson({ data: { id, status: "pending" } }, 201);
    if (observed === null)
      await env.MEDIA.delete(validated.map((photo) => photo.key)).catch(() => undefined);
    if (String(error).includes("UNIQUE"))
      throw reviewFailure("Colecția este deja în verificare.", 409);
    throw error;
  }
  return reviewJson({ data: { id, status: "pending" } }, 201);
}

export async function moderateCollection(
  db: D1Database,
  id: string,
  adminId: string,
  status: "approved" | "rejected",
  expectedVersion: number,
  note: string,
) {
  const statements = [
    db
      .prepare(
        `UPDATE collection_reward_submissions SET status=?2,moderation_note=?3,moderated_by=?4,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
    WHERE id=?1 AND status='pending' AND version=?5 AND (?2='rejected' OR (
      EXISTS(SELECT 1 FROM magic_rewards_program WHERE code='magic_stars' AND enabled=1)
      AND EXISTS(SELECT 1 FROM magic_reward_activities WHERE code='collection_completed' AND enabled=1 AND stars=15)
      AND EXISTS(SELECT 1 FROM review_accounts a WHERE a.id=collection_reward_submissions.review_account_id AND a.status='active')
      AND NOT EXISTS(SELECT 1 FROM magic_reward_activity_events e WHERE e.review_account_id=collection_reward_submissions.review_account_id AND e.activity_code='collection_completed' AND e.source_type='collection' AND e.source_id=collection_reward_submissions.collection_id)))`,
      )
      .bind(id, status, note, adminId, expectedVersion),
  ];
  if (status === "approved")
    statements.push(
      db
        .prepare(
          `INSERT INTO magic_reward_activity_events(id,review_account_id,activity_code,source_type,source_id,period_key,period_slot,stars,metadata_json)
    SELECT ?2,s.review_account_id,'collection_completed','collection',s.collection_id,'event:'||s.collection_id,1,15,json_object('submissionId',s.id,'collectionName',s.collection_name)
    FROM collection_reward_submissions s WHERE s.id=?1 AND s.status='approved' AND changes()=1`,
        )
        .bind(id, crypto.randomUUID()),
    );
  statements.push(
    db
      .prepare(
        `INSERT INTO audit_log(id,actor_admin_user_id,action,entity_type,entity_id,after_json,metadata_json) SELECT ?1,?2,'collection_reward.moderated','collection_reward_submission',?3,?4,'{}' WHERE changes()=1`,
      )
      .bind(crypto.randomUUID(), adminId, id, JSON.stringify({ status })),
  );
  const result = await db.batch(statements);
  if (!result[0].meta.changes)
    throw reviewFailure(
      "Solicitarea nu mai este disponibilă sau programul de recompense este oprit.",
      409,
    );
}

export async function handleCustomerRewardExtras(
  request: Request,
  env: Env,
): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  if (
    path !== COLLECTION_PATH &&
    path !== "/api/v1/customer/rewards/referral" &&
    path !== ADMIN_PATH &&
    !path.startsWith(ADMIN_PATH + "/")
  )
    return null;
  try {
    if (path.startsWith(ADMIN_PATH)) {
      const identity = await authenticateAdminRequest(
        request,
        env,
        request.method === "GET" ? "promotions.read" : "promotions.write",
      );
      const photo = path.match(/^\/api\/v1\/admin\/rewards\/collections\/photo\/([a-f0-9-]{36})$/);
      if (photo && request.method === "GET") {
        const row = await env.DB.prepare(
          "SELECT object_key,content_type FROM collection_reward_photos WHERE id=?1",
        )
          .bind(photo[1])
          .first<{ object_key: string; content_type: string }>();
        if (!row || !row.object_key.startsWith("private/collection-evidence/"))
          throw reviewFailure("Fotografia nu este disponibilă.", 404);
        const object = await env.MEDIA.get(row.object_key);
        if (!object) throw reviewFailure("Fotografia nu este disponibilă.", 404);
        return new Response(object.body, {
          headers: {
            "content-type": row.content_type,
            "cache-control": "private, no-store",
            "x-content-type-options": "nosniff",
          },
        });
      }
      if (path === ADMIN_PATH && request.method === "GET") {
        const rows = await env.DB.prepare(
          `SELECT s.id,s.collection_name AS collectionName,s.models_json AS modelsJson,s.note,s.status,s.moderation_note AS moderationNote,s.version,s.created_at AS createdAt,a.display_name AS displayName,
          (SELECT json_group_array(id) FROM collection_reward_photos WHERE submission_id=s.id) AS photosJson FROM collection_reward_submissions s JOIN review_accounts a ON a.id=s.review_account_id ORDER BY (s.status='pending') DESC,s.created_at DESC LIMIT 100`,
        ).all();
        return reviewJson({ data: rows.results });
      }
      const match = path.match(/^\/api\/v1\/admin\/rewards\/collections\/([a-f0-9-]{36})$/);
      if (match && request.method === "PATCH") {
        sameOrigin(request);
        const data = z
          .object({
            status: z.enum(["approved", "rejected"]),
            expectedVersion: z.number().int().positive(),
            note: z.string().trim().max(800).default(""),
          })
          .parse(await boundedJson(request, 4096));
        await moderateCollection(
          env.DB,
          match[1],
          identity.id,
          data.status,
          data.expectedVersion,
          data.note,
        );
        return reviewJson({ data: { saved: true } });
      }
      throw reviewFailure("Metodă nepermisă.", 405);
    }
    const account = await currentReviewer(request, env);
    if (!account) throw reviewFailure("Autentificare necesară.", 401);
    if (path === COLLECTION_PATH && request.method === "GET")
      return reviewJson({ data: await customerData(env.DB, account.id) });
    if (request.method !== "POST") throw reviewFailure("Metodă nepermisă.", 405);
    sameOrigin(request);
    if (path === COLLECTION_PATH) return await submitCollection(request, env, account.id);
    const referral = await referrals(env.DB, account.id);
    if (!referral.code && referral.eligibleOrderId)
      await issuePostDeliveryReferral(env.DB, referral.eligibleOrderId);
    const updated = await referrals(env.DB, account.id);
    return reviewJson({
      data: { code: updated.code, canGenerate: Boolean(updated.eligibleOrderId) },
    });
  } catch (error) {
    const status =
      error instanceof z.ZodError
        ? 400
        : error && typeof error === "object" && "statusCode" in error
          ? Number(error.statusCode)
          : 500;
    if (status === 500) console.error("customer.rewards_extra_failed", safeErrorMetadata(error));
    return reviewJson(
      {
        error: {
          message:
            status === 500
              ? "Operația nu este disponibilă momentan."
              : error instanceof z.ZodError
                ? "Verifică datele introduse."
                : (error as Error).message,
        },
      },
      status,
    );
  }
}
