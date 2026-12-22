import type { ReviewScope, PublicReview, PublicReviewRating } from "@/lib/reviews";
import { reviewFailure } from "../review-error";

const visible = "p.status='active' AND p.published_at IS NOT NULL AND p.product_type='music_box'";
const workshopVisible =
  "p.status='active' AND p.product_type='music_box' AND p.slug IN ('kitten','sunshine') AND EXISTS(SELECT 1 FROM studio_profile_versions sp WHERE sp.product_id=p.id)";
export const reviewVisibility = (scope: ReviewScope) =>
  scope === "workshop" ? workshopVisible : visible;
const nativeReview =
  "r.review_scope='product' AND r.source='store' AND r.origin IN ('guest','account')";
export const publicSelect = `r.id,p.slug AS productSlug,r.review_scope AS scope,CASE WHEN r.review_scope='workshop' THEN 'Cutiuță muzicală personalizată · '||CASE p.slug WHEN 'kitten' THEN 'Bej' WHEN 'sunshine' THEN 'Negru' ELSE p.name END ELSE p.name END AS productName,r.display_name AS displayName,r.rating,r.body,r.language,r.country_code AS countryCode,r.source,r.source_url AS sourceUrl,CASE WHEN r.photo_r2_key IS NOT NULL THEN '/api/v1/review-media/'||r.id ELSE NULL END AS photoUrl,CASE WHEN ${nativeReview} THEN substr(r.created_at,1,10) END AS publishedAt,CASE WHEN ${nativeReview} THEN 1 ELSE 0 END AS schemaEligible`;

export async function product(env: Env, slug: string, scope: ReviewScope = "product") {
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
