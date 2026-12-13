import { describe, expect, it } from "vitest";
import { productReviewSchema } from "./review-schema";
import type { PublicReview } from "./reviews";
const direct: PublicReview = {
  id: "native",
  productSlug: "kitten",
  productName: "Pisicuță și Lună",
  displayName: "Client",
  rating: 4,
  body: "O experiență reală cu această cutiuță.",
  language: "ro",
  countryCode: "RO",
  source: "store",
  sourceUrl: null,
  photoUrl: null,
  publishedAt: "2026-12-01",
  schemaEligible: true,
};
describe("honest product review structured data", () => {
  it("omits optional review fields when no approved first-party review exists", () => {
    expect(
      JSON.stringify(
        productReviewSchema({
          reviews: [],
          total: 0,
          average: null,
          hasMore: false,
          nativeTotal: 0,
          nativeAverage: null,
        }),
      ),
    ).toBe("{}");
  });
  it("uses the complete native summary while preserving the original published review", () => {
    const result = productReviewSchema({
      reviews: [direct],
      total: 24,
      average: 3,
      hasMore: true,
      nativeTotal: 21,
      nativeAverage: 4.5,
    });
    expect(result.aggregateRating).toMatchObject({ ratingValue: 4.5, reviewCount: 21 });
    expect(result.review).toMatchObject([
      { reviewBody: direct.body, datePublished: "2026-12-01", inLanguage: "ro" },
    ]);
  });
  it("does not aggregate external or imported reviews and never infers eligibility", () => {
    const external = {
      ...direct,
      id: "import",
      source: "trendyol" as const,
      schemaEligible: false,
    };
    const unclassified = { ...direct, id: "old", schemaEligible: undefined };
    expect(
      JSON.stringify(
        productReviewSchema({
          reviews: [external, unclassified],
          total: 2,
          average: 4,
          hasMore: false,
          nativeTotal: 0,
          nativeAverage: null,
        }),
      ),
    ).toBe("{}");
  });
  it("rejects unusable aggregate values without fabricating a fallback rating", () => {
    for (const nativeAverage of [NaN, Infinity, 0, 6, null])
      expect(
        productReviewSchema({
          reviews: [],
          total: 1,
          average: 5,
          hasMore: false,
          nativeTotal: 1,
          nativeAverage,
        }).aggregateRating,
      ).toBeUndefined();
  });
});
