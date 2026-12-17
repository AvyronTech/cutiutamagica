import { storeText, storeFormat } from "@/i18n/storefront";
import { saveReviewWithPhoto, type SavedReview } from "@/lib/review-submission";
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { clearCustomerSession } from "@/lib/customer-session";
import {
  reviewApi,
  reviewCountries,
  type Reviewer,
  type ReviewList,
  type ReviewScope,
} from "@/lib/reviews";
import { ReviewCard, ReviewStars } from "./ReviewCard";
import { ArrowLeft, ArrowRight, MessageSquare } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { trackGrowthEvent } from "@/lib/growth-events";

const REVIEWS_PER_PAGE = 4;
export function ProductReviews({
  slug,
  name,
  products,
  initial,
  scope = "product",
}: {
  slug: string;
  name: string;
  products: Array<{ id: string; name: string }>;
  initial: ReviewList;
  scope?: ReviewScope;
}) {
  const id = useId(),
    carousel = useRef<HTMLDivElement>(null),
    [open, setOpen] = useState(false),
    [page, setPage] = useState(0),
    [slide, setSlide] = useState(0),
    [paused, setPaused] = useState(false),
    [inView, setInView] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [rating, setRating] = useState(0),
    reduced = useReducedMotion();
  const isWorkshop = scope === "workshop";
  const defaultProduct = products.some((product) => product.id === slug) ? slug : products[0]?.id;
  const canReview = isWorkshop ? Boolean(defaultProduct) : defaultProduct === slug;
  const [savedReview, setSavedReview] = useState<SavedReview | null>(null);
  const sending = useRef(false);
  const queryClient = useQueryClient();
  useEffect(() => {
    setSavedReview(null);
    setError("");
    setMessage("");
  }, [slug]);
  const account = useQuery({
    queryKey: ["reviewer"],
    queryFn: () => reviewApi<Reviewer | null>("/api/v1/reviewer"),
    enabled: open && canReview,
    retry: false,
    staleTime: 30000,
  });
  const query = useQuery({
    queryKey: ["reviews", scope, isWorkshop ? null : slug, page],
    queryFn: () =>
      reviewApi<ReviewList>(
        `/api/v1/reviews?scope=${scope}${isWorkshop ? "" : `&product=${slug}`}&offset=${page * REVIEWS_PER_PAGE}&limit=${REVIEWS_PER_PAGE}`,
      ),
    initialData: page === 0 ? initial : undefined,
    staleTime: 30000,
  });
  const data = query.data;
  const displayedReviews = data?.reviews.slice(0, REVIEWS_PER_PAGE) ?? [];

  useEffect(() => {
    const node = carousel.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      rootMargin: "100px",
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [displayedReviews.length]);

  function inferredLocale() {
    if (typeof navigator === "undefined")
      return { language: "ro" as const, countryCode: "RO" as const };
    const locale = navigator.languages?.[0] || navigator.language || "ro-RO";
    const [languageCode, countryCode] = locale.replace("_", "-").split("-");
    const supportedCountry = countryCode?.toUpperCase();
    return {
      language: languageCode.toLowerCase() === "ro" ? ("ro" as const) : ("en" as const),
      countryCode:
        supportedCountry && supportedCountry in reviewCountries
          ? (supportedCountry as keyof typeof reviewCountries)
          : languageCode.toLowerCase() === "ro"
            ? ("RO" as const)
            : null,
    };
  }

  const goToSlide = useCallback(
    (next: number) => {
      const count = displayedReviews.length;
      if (!count) return;
      const index = (next + count) % count;
      setSlide(index);
      const track = carousel.current;
      const card = track?.querySelector<HTMLElement>(`[data-review-slide="${index}"]`);
      if (track && card)
        track.scrollTo({
          left: card.offsetLeft - track.offsetLeft,
          behavior: reduced ? "auto" : "smooth",
        });
    },
    [displayedReviews.length, reduced],
  );

  useEffect(() => {
    if (!inView) return;
    setSlide(0);
    const frame = window.requestAnimationFrame(() => goToSlide(0));
    return () => window.cancelAnimationFrame(frame);
  }, [goToSlide, inView, page, slug]);

  useEffect(() => {
    if (!inView || reduced || paused || displayedReviews.length < 2) return;
    const timer = window.setInterval(() => goToSlide(slide + 1), 6200);
    return () => window.clearInterval(timer);
  }, [displayedReviews.length, goToSlide, inView, paused, reduced, slide]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    sending.current = true;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (!savedReview && !rating) throw new Error("Alege între 1 și 5 stele.");
      const photo = form.get("photo");
      const locale = inferredLocale();
      const selectedProduct =
        savedReview?.productSlug ?? String(form.get("productSlug") || defaultProduct || slug);
      if (!savedReview && !products.some((product) => product.id === selectedProduct))
        throw new Error("Poți trimite o recenzie după lansarea cutiuței.");
      await saveReviewWithPhoto({
        draft: {
          productSlug: selectedProduct,
          scope,
          displayName: account.data ? undefined : form.get("displayName"),
          email: account.data ? undefined : form.get("email"),
          rating,
          body: form.get("body"),
          language: locale.language,
          countryCode: locale.countryCode,
          consent: form.get("consent") === "on",
          website: form.get("website"),
        },
        photo: account.data && photo instanceof File ? photo : undefined,
        saved: savedReview,
        onSaved: setSavedReview,
      });
      trackGrowthEvent("review_submitted", {
        productSlug: selectedProduct,
        quantity: 1,
        properties: { rating, mode: account.data ? "account" : "guest", scope },
      });
      setMessage("Mulțumim! Recenzia ta va apărea după verificare.");
      setOpen(false);
      setSavedReview(null);
      setRating(0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reîncearcă.");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  return (
    <section id="recenzii" className="product-reviews scroll-mt-24" aria-labelledby={`${id}-title`}>
      <div className="product-reviews-heading">
        <div>
          <p className="catalog-eyebrow">
            {storeText(isWorkshop ? "Păreri din atelier" : "Păreri și mici povești")}
          </p>
          <h2 id={`${id}-title`}>{storeText("Cum a sunat povestea ta?")}</h2>
          <p>{storeText(name)}</p>
          {!!data?.total && (
            <p>
              <ReviewStars rating={Math.round(data.average || 0)} />{" "}
              {storeText(data.average?.toFixed(1))} / 5 · {storeText(data.total)}{" "}
              {storeText(data.total === 1 ? "recenzie" : "recenzii")}
            </p>
          )}
          {!!data?.nativeTotal && data.nativeTotal !== data.total && (
            <p className="text-xs">
              {storeText("Evaluări primite în magazin")}: {data.nativeAverage?.toFixed(1)} / 5 ·{" "}
              {data.nativeTotal}
            </p>
          )}
        </div>
        {canReview && (
          <button
            className="review-button"
            aria-expanded={open}
            aria-controls={`${id}-form`}
            onClick={() => {
              setOpen(!open);
              setError("");
            }}
          >
            {" "}
            {storeText(open ? "Închide formularul" : "Scrie o recenzie")}{" "}
          </button>
        )}
      </div>
      {message && (
        <p role="status" className="review-feedback">
          {storeText(message)}
        </p>
      )}
      {open && canReview && (
        <div id={`${id}-form`} className="review-form-wrap">
          {account.data ? (
            <p>
              {storeText("Scrii ca ")}
              <strong>{account.data.displayName}</strong>.{" "}
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await reviewApi("/api/v1/reviewer/logout", { method: "POST" });
                    await clearCustomerSession(queryClient);
                  } catch (e) {
                    setError((e as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {storeText("Deconectează-te")}
              </button>
            </p>
          ) : (
            <p className="review-feedback">
              {storeText(
                "Poți publica fără cont. Pentru o fotografie și Magic Stars, intră în cont.",
              )}{" "}
              <Link to="/cont">{storeText("Deschide contul")}</Link>
            </p>
          )}
          <form onSubmit={submit} className="review-form" aria-busy={busy}>
            {savedReview && (
              <p role="status" className="review-feedback">
                {storeText(
                  "Recenzia este salvată. Reîncearcă încărcarea fotografiei sau continuă fără ea; recenzia nu va fi trimisă din nou.",
                )}
              </p>
            )}
            <fieldset disabled={busy || !!savedReview} className="contents">
              <div className="review-trap" aria-hidden="true">
                <label>
                  {storeText("Website")}
                  <input name="website" tabIndex={-1} autoComplete="off" />
                </label>
              </div>
              <label className="review-product-field">
                {storeText(
                  isWorkshop ? "Modelul cutiuței personalizate" : "Cutiuța despre care scrii",
                )}
                <select name="productSlug" defaultValue={defaultProduct} required>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {storeText(product.name)}
                    </option>
                  ))}
                </select>
              </label>
              {!account.data && (
                <div className="review-fields">
                  <label>
                    {storeText("Numele afișat")}
                    <input
                      name="displayName"
                      required
                      minLength={2}
                      maxLength={60}
                      autoComplete="nickname"
                      placeholder={storeText("Prenume și inițială")}
                    />
                  </label>
                  <label>
                    {storeText("E-mail · nu apare public")}
                    <input
                      name="email"
                      required
                      type="email"
                      maxLength={254}
                      autoComplete="email"
                    />
                  </label>
                </div>
              )}
              {
                <>
                  <fieldset className="review-rating">
                    <legend>{storeText("Câte stele îi oferi?")}</legend>
                    {[1, 2, 3, 4, 5].map((value) => (
                      <label key={value} className={value <= rating ? "chosen" : ""}>
                        <input
                          type="radio"
                          name="rating"
                          value={value}
                          checked={rating === value}
                          onChange={() => setRating(value)}
                          required
                          aria-label={storeFormat`${value} ${value === 1 ? "stea" : "stele"}`}
                        />
                        <span aria-hidden>★</span>
                      </label>
                    ))}
                  </fieldset>
                  <label>
                    {storeText("Părerea ta despre ")}
                    {storeText(name)}
                    <textarea
                      name="body"
                      required
                      minLength={10}
                      maxLength={1200}
                      rows={3}
                      placeholder={storeText("Cum ai ales-o? Ce ți-a plăcut sau ce ai îmbunătăți?")}
                    />
                  </label>
                  <label className="review-consent">
                    <input type="checkbox" name="consent" required />
                    {storeText(
                      isWorkshop
                        ? "Accept publicarea numelui afișat, a părerii mele și a fotografiei alese, dacă încarc una, după verificare."
                        : "Accept publicarea numelui afișat și a părerii mele după verificare.",
                    )}{" "}
                    <Link to="/politica-de-confidentialitate">
                      {storeText("Confidențialitate")}
                    </Link>
                  </label>
                  <p className="review-form-note">
                    {storeText(
                      "Limba și țara sunt deduse automat. Sunt binevenite și părerile critice; nu include date personale în text. Recenziile sunt moderate înainte de publicare.",
                    )}
                  </p>
                </>
              }
            </fieldset>
            {account.data && (
              <label>
                {storeText("Fotografie proprie · opțional, maximum 5 MB")}
                <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
              </label>
            )}

            {error && (
              <p role="alert" className="review-error">
                {storeText(error)}
              </p>
            )}
            <button className="review-button" disabled={busy || account.isFetching}>
              {storeText(
                busy
                  ? "Se salvează…"
                  : savedReview
                    ? "Finalizează fotografia"
                    : "Trimite părerea ta",
              )}
            </button>
          </form>
        </div>
      )}
      {query.isError ? (
        <p role="status">
          {storeText("Recenziile nu pot fi încărcate.")}{" "}
          <button onClick={() => void query.refetch()}>{storeText("Reîncearcă")}</button>
        </p>
      ) : displayedReviews.length ? (
        <div
          className="product-review-carousel"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={() => setPaused(false)}
        >
          <div
            ref={carousel}
            className="product-review-carousel__track"
            aria-label={storeFormat`Recenzii pentru ${name}`}
          >
            {displayedReviews.map((review, index) => (
              <div key={review.id} data-review-slide={index}>
                <ReviewCard review={review} />
              </div>
            ))}
          </div>
          {displayedReviews.length > 1 && (
            <div className="product-review-carousel__meta">
              <div className="product-review-carousel__controls">
                <button
                  type="button"
                  onClick={() => goToSlide(slide - 1)}
                  aria-label={storeText("Recenzia anterioară")}
                >
                  <ArrowLeft size={17} />
                </button>
                <span aria-live="polite">
                  {storeText(slide + 1)} / {storeText(displayedReviews.length)}
                </span>
                <button
                  type="button"
                  onClick={() => goToSlide(slide + 1)}
                  aria-label={storeText("Recenzia următoare")}
                >
                  <ArrowRight size={17} />
                </button>
              </div>
            </div>
          )}
          {displayedReviews.length > 1 && (
            <div className="product-review-carousel__dots" aria-hidden>
              {displayedReviews.map((review, index) => (
                <i key={review.id} className={slide === index ? "is-active" : ""} />
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="product-reviews-empty">
          <MessageSquare size={19} aria-hidden />
          <p>
            {storeText(
              isWorkshop
                ? "Povestește-ne despre cutiuța pe care ai personalizat-o."
                : canReview
                  ? "Lasă prima recenzie pentru această cutiuță."
                  : "Recenziile vor fi disponibile după lansarea cutiuței.",
            )}
          </p>
        </div>
      )}
      {(page > 0 || (data?.total ?? 0) > (page + 1) * REVIEWS_PER_PAGE) && (
        <nav className="review-pagination" aria-label={storeText("Paginile recenziilor")}>
          <button disabled={!page || query.isFetching} onClick={() => setPage(page - 1)}>
            {storeText("← Înapoi")}
          </button>
          <span>
            {storeText("Pagina ")}
            {storeText(page + 1)}
          </span>
          <button
            disabled={(data?.total ?? 0) <= (page + 1) * REVIEWS_PER_PAGE || query.isFetching}
            onClick={() => setPage(page + 1)}
          >
            {storeText("Mai multe păreri →")}
          </button>
        </nav>
      )}
    </section>
  );
}
