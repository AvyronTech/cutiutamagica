import type { ReviewList } from "./reviews";

/** Google ratings describe reviews collected here, not imported marketplace/social ratings. */
export function productReviewSchema(data: ReviewList) {
  const reviews = data.reviews
    .filter((review) => review.source === "store" && review.schemaEligible === true)
    .slice(0, 10)
    .map((review) => ({
      "@type": "Review",
      author: { "@type": "Person", name: review.displayName },
      reviewBody: review.body,
      inLanguage: review.language,
      datePublished:
        review.publishedAt && /^\d{4}-\d{2}-\d{2}$/.test(review.publishedAt)
          ? review.publishedAt
          : undefined,
      reviewRating: {
        "@type": "Rating",
        ratingValue: review.rating,
        bestRating: 5,
        worstRating: 1,
      },
    }));
  const total = data.nativeTotal ?? 0;
  const average = data.nativeAverage;
  return {
    aggregateRating:
      Number.isInteger(total) &&
      total > 0 &&
      average != null &&
      Number.isFinite(average) &&
      average >= 1 &&
      average <= 5
        ? {
            "@type": "AggregateRating",
            ratingValue: average,
            reviewCount: total,
            bestRating: 5,
            worstRating: 1,
          }
        : undefined,
    review: reviews.length ? reviews : undefined,
  };
}
