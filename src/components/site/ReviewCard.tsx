import { storeText, storeFormat } from "@/i18n/storefront";
import { BadgeCheck, Quote } from "lucide-react";
import { reviewCountries, reviewSources, type PublicReview } from "@/lib/reviews";

function countryFlag(code: string) {
  return String.fromCodePoint(...[...code].map((letter) => 127397 + letter.charCodeAt(0)));
}
export function ReviewStars({ rating }: { rating: number }) {
  return (
    <span className="review-stars" role="img" aria-label={storeFormat`${rating} din 5 stele`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} aria-hidden className={i <= rating ? "filled" : ""}>
          ★
        </span>
      ))}
    </span>
  );
}
export function ReviewCard({
  review,
  compact = false,
}: {
  review: PublicReview;
  compact?: boolean;
}) {
  return (
    <article className={`review-card ${compact ? "review-card-compact" : ""}`}>
      <div className="review-card-top">
        <div>
          <strong translate="no">{review.displayName}</strong>
          {review.sourceUrl && (
            <span className="review-source-proof">
              <BadgeCheck aria-hidden />
              {storeText(" Sursă verificabilă")}
            </span>
          )}
        </div>
        <ReviewStars rating={review.rating} />
      </div>
      <p className="review-product-name">{storeText(review.productName)}</p>
      {review.photoUrl && (
        <img
          src={review.photoUrl}
          alt={storeFormat`Fotografie trimisă pentru ${review.productName}`}
          loading="lazy"
          decoding="async"
          className="review-card-photo"
        />
      )}
      <blockquote lang={review.language} translate="no">
        <Quote aria-hidden />
        {review.body}
      </blockquote>
      <footer>
        <div>
          {review.sourceUrl ? (
            <a href={review.sourceUrl} target="_blank" rel="noopener noreferrer">
              {storeText("Preluată din ")}
              {storeText(reviewSources[review.source])} ↗
            </a>
          ) : (
            <span>
              {storeText(review.sourceUrl ? "Preluată din" : "Publicată pe")}{" "}
              {storeText(reviewSources[review.source])}
            </span>
          )}
        </div>
        <div className="review-origin">
          {review.countryCode && (
            <span title={storeText(reviewCountries[review.countryCode])}>
              {storeText(countryFlag(review.countryCode))} {storeText(review.countryCode)}
            </span>
          )}
          <span title={storeText("Recenzie în limba originală")}>
            {storeText(review.language.toUpperCase())}
          </span>
        </div>
      </footer>
    </article>
  );
}
