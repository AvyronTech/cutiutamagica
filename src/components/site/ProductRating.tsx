import { isEnglishStore, storeText } from "@/i18n/storefront";
import type { PublicReviewRating } from "@/lib/reviews";

export function ProductRating({ rating }: { rating: PublicReviewRating }) {
  if (rating.total < 1 || !Number.isFinite(rating.average)) return null;

  const average = Math.round(rating.average * 10) / 10;
  const score = average.toLocaleString(isEnglishStore() ? "en" : "ro", {
    maximumFractionDigits: 1,
  });
  const label = `${rating.total} ${storeText(rating.total === 1 ? "recenzie" : "recenzii")}`;

  return (
    <span className="product-card-rating">
      <span className="product-card-rating__stars" aria-hidden="true">
        <span>★★★★★</span>
        <span style={{ clipPath: `inset(0 ${100 - average * 20}% 0 0)` }}>★★★★★</span>
      </span>
      <span>{score}/5</span>
      <span>·</span>
      <span>{label}</span>
    </span>
  );
}
