import { boundedFormData } from "./bounded-json";
import { z } from "zod";
import { awardMagicStarsForApprovedReview } from "@/server/services/magic-rewards";
import { authenticateAdminRequest } from "@/lib/admin-auth";
import {
  REVIEW_PHOTO_MAX_BYTES,
  reviewInput,
  reviewScope,
  type ReviewScope,
  validReviewSource,
  type PublicReview,
  type PublicReviewRating,
} from "@/lib/reviews";
import { boundedJson } from "./bounded-json";
import {
  currentReviewer,
  reviewFailure,
  reviewJson,
  reviewRate,
  requestIP,
  sameOrigin,
} from "../review-accounts";
const sourceEnum = z.enum([
  "store",
  "facebook",
  "tiktok",
  "emag",
  "trendyol",
  "vinted",
  "olx",
  "okazii",
]);
const importInput = reviewInput
  .omit({ email: true, website: true, consent: true, scope: true })
  .extend({
    displayName: z.string().trim().min(2).max(60),
    source: sourceEnum,
    sourceUrl: z.string().url().max(1000),
    authentic: z.literal(true),
  })
  .refine((v) => validReviewSource(v.source, v.sourceUrl), {
    message: "Leagă recenzia de adresa originală de pe platforma selectată.",
  });
const moderationInput = z.object({
  expectedVersion: z.number().int().positive(),
  status: z.enum(["pending", "approved", "rejected", "deleted"]),
  featured: z.boolean(),
  note: z.string().trim().max(500).default(""),
});
const visible = "p.status='active' AND p.published_at IS NOT NULL AND p.product_type='music_box'";
const workshopVisible =
  "p.status='active' AND p.product_type='music_box' AND p.slug IN ('kitten','sunshine') AND EXISTS(SELECT 1 FROM studio_profile_versions sp WHERE sp.product_id=p.id)";
const reviewVisibility = (scope: ReviewScope) => (scope === "workshop" ? workshopVisible : visible);
const nativeReview =
  "r.review_scope='product' AND r.source='store' AND r.origin IN ('guest','account')";
const publicSelect = `r.id,p.slug AS productSlug,r.review_scope AS scope,CASE WHEN r.review_scope='workshop' THEN 'Cutiuță muzicală personalizată · '||CASE p.slug WHEN 'kitten' THEN 'Bej' WHEN 'sunshine' THEN 'Negru' ELSE p.name END ELSE p.name END AS productName,r.display_name AS displayName,r.rating,r.body,r.language,r.country_code AS countryCode,r.source,r.source_url AS sourceUrl,CASE WHEN r.photo_r2_key IS NOT NULL THEN '/api/v1/review-media/'||r.id ELSE NULL END AS photoUrl,CASE WHEN ${nativeReview} THEN substr(r.created_at,1,10) END AS publishedAt,CASE WHEN ${nativeReview} THEN 1 ELSE 0 END AS schemaEligible`;

function imageExtension(bytes: Uint8Array, type: string): "jpg" | "png" | "webp" | null {
  if (type === "image/jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return "jpg";
  if (
    type === "image/png" &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  )
    return "png";
  if (
    type === "image/webp" &&
    new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" &&
    new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP"
  )
    return "webp";
  return null;
}
async function product(env: Env, slug: string, scope: ReviewScope = "product") {
  const p = await env.DB.prepare(
    `SELECT p.id,p.name,p.storefront_state AS storefrontState FROM products p WHERE p.slug=?1 AND ${reviewVisibility(scope)}`,
  )
    .bind(slug)
    .first<{
      id: string;
      name: string;
      storefrontState: "available" | "out_of_stock" | "coming_soon";
    }>();
  if (!p) throw reviewFailure("Cutiuța nu este disponibilă.", 404);
  return p;
}
export async function listPublicReviewRatings(
  env: Env,
): Promise<Record<string, PublicReviewRating>> {
  const { results } = await env.DB.prepare(
    `SELECT p.slug,COUNT(*) AS total,AVG(r.rating) AS average
     FROM product_reviews r JOIN products p ON p.id=r.product_id
     WHERE ${visible} AND r.status='approved' AND r.review_scope='product'
     GROUP BY p.slug`,
  ).all<PublicReviewRating & { slug: string }>();
  return Object.fromEntries(results.map(({ slug, total, average }) => [slug, { total, average }]));
}

export async function listReviews(
  env: Env,
  slug: string | null,
  offset = 0,
  limit = 20,
  scope: ReviewScope = "product",
) {
  if (slug) await product(env, slug, scope);
  const where = `${reviewVisibility(scope)} AND r.status='approved' AND r.review_scope=?2 AND (?1 IS NULL OR p.slug=?1)`;
  const [rows, summary] = await Promise.all([
    env.DB.prepare(
      `SELECT ${publicSelect} FROM product_reviews r JOIN products p ON p.id=r.product_id WHERE ${where} ORDER BY r.featured DESC,r.created_at DESC,r.id LIMIT ?4 OFFSET ?3`,
    )
      .bind(slug, scope, offset, limit)
      .all<PublicReview>(),
    env.DB.prepare(
      `SELECT COUNT(*) AS total,AVG(r.rating) AS average,COUNT(CASE WHEN ${nativeReview} THEN 1 END) AS nativeTotal,AVG(CASE WHEN ${nativeReview} THEN r.rating END) AS nativeAverage FROM product_reviews r JOIN products p ON p.id=r.product_id WHERE ${where}`,
    )
      .bind(slug, scope)
      .first<{
        total: number;
        average: number | null;
        nativeTotal: number;
        nativeAverage: number | null;
      }>(),
  ]);
  return {
    reviews: rows.results.map((review) => ({
      ...review,
      schemaEligible: Boolean(review.schemaEligible),
    })),
    total: summary?.total || 0,
    average: summary?.average || null,
    hasMore: (summary?.total || 0) > offset + limit,
    nativeTotal: summary?.nativeTotal || 0,
    nativeAverage: summary?.nativeAverage || null,
  };
}
async function serveReviewPhoto(env: Env, id: string, adminPreview: boolean) {
  const row = await env.DB.prepare(
    `SELECT photo_r2_key FROM product_reviews WHERE id=?1 AND photo_r2_key IS NOT NULL ${adminPreview ? "" : "AND status='approved'"}`,
  )
    .bind(id)
    .first<{ photo_r2_key: string }>();
  if (!row)
    return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  const object = await env.MEDIA.get(row.photo_r2_key);
  if (!object)
    return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set(
    "cache-control",
    adminPreview ? "private, no-store" : "public, no-cache, must-revalidate",
  );
  headers.set("x-content-type-options", "nosniff");
  return new Response(object.body, { headers });
}

export async function handleReviews(request: Request, env: Env): Promise<Response | null> {
  const url = new URL(request.url),
    path = url.pathname,
    admin = path === "/api/v1/admin/reviews" || path.startsWith("/api/v1/admin/reviews/");
  const photoMatch = path.match(/^\/api\/v1\/reviews\/([a-f0-9-]{36})\/photo$/);
  const publicPhotoMatch = path.match(/^\/api\/v1\/review-media\/([a-f0-9-]{36})$/);
  if (!admin && path !== "/api/v1/reviews" && !photoMatch && !publicPhotoMatch) return null;
  try {
    if (publicPhotoMatch && request.method === "GET") {
      return await serveReviewPhoto(env, publicPhotoMatch[1], false);
    }
    if (photoMatch && request.method === "POST") {
      sameOrigin(request);
      const account = await currentReviewer(request, env);
      if (!account) throw reviewFailure("Intră în cont pentru a adăuga fotografia.", 401);
      const review = await env.DB.prepare(
        `SELECT id FROM product_reviews
         WHERE id=?1 AND account_id=?2 AND status='pending' AND photo_r2_key IS NULL`,
      )
        .bind(photoMatch[1], account.id)
        .first<{ id: string }>();
      if (!review)
        throw reviewFailure("Fotografia nu mai poate fi adăugată acestei recenzii.", 409);
      const contentLength = Number(request.headers.get("content-length") ?? 0);
      if (contentLength > 5_500_000)
        throw reviewFailure("Fotografia poate avea maximum 5 MB.", 413);
      const form = await boundedFormData(request, 5_500_000);
      const file = form.get("photo");
      if (!(file instanceof File) || file.size < 100 || file.size > REVIEW_PHOTO_MAX_BYTES)
        throw reviewFailure("Alege o fotografie JPG, PNG sau WebP de maximum 5 MB.");
      const bytes = new Uint8Array(await file.arrayBuffer());
      const extension = imageExtension(bytes, file.type);
      if (!extension) throw reviewFailure("Formatul fotografiei nu este acceptat.");
      const key = `reviews/${account.id}/${review.id}/${crypto.randomUUID()}.${extension}`;
      await env.MEDIA.put(key, bytes, {
        httpMetadata: { contentType: file.type },
        customMetadata: { reviewId: review.id, accountId: account.id },
      });
      const result = await env.DB.prepare(
        "UPDATE product_reviews SET photo_r2_key=?1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?2 AND account_id=?3 AND status='pending' AND photo_r2_key IS NULL",
      )
        .bind(key, review.id, account.id)
        .run();
      if (!result.meta.changes) {
        await env.MEDIA.delete(key);
        throw reviewFailure("Fotografia a fost deja adăugată.", 409);
      }
      return reviewJson({ data: { uploaded: true } }, 201);
    }
    if (admin) {
      const identity = await authenticateAdminRequest(
        request,
        env,
        request.method === "GET" ? "catalog.read" : "catalog.write",
      );
      const adminPhoto = path.match(/^\/api\/v1\/admin\/reviews\/([a-f0-9-]{36})\/photo$/);
      if (adminPhoto && request.method === "GET")
        return await serveReviewPhoto(env, adminPhoto[1], true);
      if (request.method === "GET" && path === "/api/v1/admin/reviews") {
        const status = z
          .enum(["pending", "approved", "rejected", "deleted", "all"])
          .parse(url.searchParams.get("status") || "pending");
        const offset = z.coerce
          .number()
          .int()
          .min(0)
          .max(100000)
          .parse(url.searchParams.get("offset") || 0);
        const productFilter = url.searchParams.get("product") || "";
        const scopeFilter = z
          .enum(["all", "product", "workshop"])
          .parse(url.searchParams.get("scope") || "all");
        const adminStatus = "CASE WHEN r.deleted_at IS NOT NULL THEN 'deleted' ELSE r.status END";
        const rows = await env.DB.prepare(
          `SELECT ${publicSelect},r.email,r.origin,${adminStatus} AS status,r.featured,r.version,r.moderation_note AS note,r.created_at AS createdAt,r.deleted_at AS deletedAt
           FROM product_reviews r JOIN products p ON p.id=r.product_id
           WHERE ((?1='all' AND r.deleted_at IS NULL) OR ${adminStatus}=?1)
             AND (?3='' OR p.slug=?3) AND (?4='all' OR r.review_scope=?4) ORDER BY r.created_at DESC,r.id LIMIT 51 OFFSET ?2`,
        )
          .bind(status, offset, productFilter, scopeFilter)
          .all();
        const counts = await env.DB.prepare(
          `SELECT ${adminStatus} AS status,COUNT(*) AS count
           FROM product_reviews r JOIN products p ON p.id=r.product_id
           WHERE (?1='' OR p.slug=?1) AND (?2='all' OR r.review_scope=?2) GROUP BY 1`,
        )
          .bind(productFilter, scopeFilter)
          .all();
        return reviewJson({
          data: {
            reviews: rows.results.slice(0, 50),
            hasMore: rows.results.length > 50,
            counts: counts.results,
          },
        });
      }
      sameOrigin(request);
      if (path === "/api/v1/admin/reviews/import" && request.method === "POST") {
        const parsed = importInput.safeParse(await boundedJson(request, 8192));
        if (!parsed.success)
          throw reviewFailure("Completează recenzia reală și un link valid către sursa originală.");
        const v = parsed.data,
          p = await product(env, v.productSlug),
          id = crypto.randomUUID();
        const result = await env.DB.batch([
          env.DB.prepare(
            "INSERT OR IGNORE INTO product_reviews(id,product_id,display_name,rating,body,language,country_code,source,source_url,origin) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,'import')",
          ).bind(
            id,
            p.id,
            v.displayName,
            v.rating,
            v.body,
            v.language,
            v.countryCode || null,
            v.source,
            v.sourceUrl,
          ),
          env.DB.prepare(
            "INSERT INTO business_activity(id,actor_id,action,entity_id,created_at) SELECT ?1,?2,'review.imported',?3,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE changes()=1",
          ).bind(crypto.randomUUID(), identity.id, id),
        ]);
        if (!result[0].meta.changes)
          throw reviewFailure("Această sursă a fost deja importată.", 409);
        return reviewJson({ data: { id, status: "pending" } }, 201);
      }
      const match = path.match(/^\/api\/v1\/admin\/reviews\/([a-f0-9-]{36})$/);
      if (request.method === "PATCH" && match) {
        const parsed = moderationInput.safeParse(await boundedJson(request, 4096));
        if (!parsed.success) throw reviewFailure("Date de moderare invalide.");
        const v = parsed.data;
        const deleted = v.status === "deleted";
        const featured = !deleted && v.featured;
        const result = await env.DB.batch([
          env.DB.prepare(
            `UPDATE product_reviews
             SET status=?1,featured=?2,moderation_note=?3,moderated_by=?4,version=version+1,
                 deleted_at=CASE WHEN ?7='deleted' THEN strftime('%Y-%m-%dT%H:%M:%fZ','now') ELSE NULL END,
                 updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
             WHERE id=?5 AND version=?6 AND (deleted_at IS NULL OR ?7='pending')`,
          ).bind(
            deleted ? "rejected" : v.status,
            Number(featured),
            v.note,
            identity.id,
            match[1],
            v.expectedVersion,
            v.status,
          ),
          env.DB.prepare(
            "INSERT INTO audit_log(id,actor_admin_user_id,action,entity_type,entity_id,after_json,metadata_json) SELECT ?1,?2,'review.moderated','product_review',?3,?4,'{}' WHERE changes()=1",
          ).bind(
            crypto.randomUUID(),
            identity.id,
            match[1],
            JSON.stringify({ status: v.status, featured }),
          ),
        ]);
        if (!result[0].meta.changes)
          throw reviewFailure("Recenzia s-a schimbat. Reîncarcă lista.", 409);
        if (v.status === "approved") await awardMagicStarsForApprovedReview(env.DB, match[1]);
        return reviewJson({ data: { saved: true } });
      }
      throw reviewFailure("Metodă nepermisă.", 405);
    }
    if (request.method === "GET") {
      const slug = url.searchParams.get("product"),
        scope = reviewScope.parse(url.searchParams.get("scope") || "product"),
        offset = z.coerce
          .number()
          .int()
          .min(0)
          .max(100000)
          .parse(url.searchParams.get("offset") || 0),
        limit = z.coerce
          .number()
          .int()
          .min(1)
          .max(20)
          .parse(url.searchParams.get("limit") || 20);
      if (slug && !/^[a-z0-9-]{1,128}$/.test(slug)) throw reviewFailure("Produs invalid.");
      return reviewJson({ data: await listReviews(env, slug, offset, limit, scope) });
    }
    if (request.method !== "POST") throw reviewFailure("Metodă nepermisă.", 405);
    sameOrigin(request);
    const parsed = reviewInput.safeParse(await boundedJson(request, 8192));
    if (!parsed.success)
      throw reviewFailure(
        "Completează numele, e-mailul, evaluarea și un text de 10–1200 de caractere.",
      );
    const v = parsed.data,
      account = await currentReviewer(request, env),
      email = account?.email || v.email,
      name = account?.displayName || v.displayName;
    if (!email || !name) throw reviewFailure("Completează numele și e-mailul.");
    await reviewRate(env, ["review-ip:" + requestIP(request), "review-email:" + email], 6);
    const p = await product(env, v.productSlug, v.scope);
    if (v.scope === "product" && p.storefrontState === "coming_soon")
      throw reviewFailure("Poți trimite o recenzie după lansarea cutiuței.", 409);
    const id = crypto.randomUUID();
    const result = await env.DB.prepare(
      `INSERT OR IGNORE INTO product_reviews(id,product_id,account_id,display_name,email,rating,body,language,country_code,origin,review_scope)
       SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11
       FROM products p WHERE p.id=?2 AND ${reviewVisibility(v.scope)}
       ${v.scope === "product" ? "AND p.storefront_state IN ('available','out_of_stock')" : ""}`,
    )
      .bind(
        id,
        p.id,
        account?.id || null,
        name,
        email,
        v.rating,
        v.body,
        v.language,
        v.countryCode || null,
        account ? "account" : "guest",
        v.scope,
      )
      .run();
    if (!result.meta.changes)
      throw reviewFailure("Ai trimis deja o recenzie pentru această cutiuță.", 409);
    return reviewJson(
      {
        data: { id, status: "pending", message: "Mulțumim! Părerea ta va apărea după verificare." },
      },
      201,
    );
  } catch (error) {
    const status =
      error instanceof z.ZodError
        ? 400
        : error && typeof error === "object" && "statusCode" in error
          ? Number(error.statusCode)
          : 500;
    return reviewJson(
      {
        error: {
          message:
            status === 500
              ? "Recenziile nu pot fi încărcate acum. Reîncearcă."
              : error instanceof z.ZodError
                ? "Date invalide."
                : (error as Error).message,
        },
      },
      status,
    );
  }
}
