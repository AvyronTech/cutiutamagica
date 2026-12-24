import { useCarouselResize } from "./useCarouselResize";
import { storeText } from "@/i18n/storefront";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { currentVisualEffectsTier } from "@/lib/visual-performance";
import { useReducedMotion } from "framer-motion";
import AutoScroll from "embla-carousel-auto-scroll";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import type { PublicReviewRating } from "@/lib/reviews";
import type { Product } from "@/data/products";
import { ProductCard } from "./ProductCard";

export function ProductCardCarousel({
  products,
  ariaLabel,
  renderMeta,
  ratings,
  compact = false,
  continuous = false,
  hideArrows = false,
  autoAdvance = true,
}: {
  products: Product[];
  ariaLabel: string;
  renderMeta?: (product: Product) => ReactNode;
  ratings?: Record<string, PublicReviewRating>;
  compact?: boolean;
  continuous?: boolean;
  hideArrows?: boolean;
  autoAdvance?: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const [capable, setCapable] = useState(false);
  useEffect(() => setCapable(currentVisualEffectsTier() === "full"), []);
  const reduced = reducedMotion || !capable;
  const root = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const autoScroll = useMemo(
    () =>
      AutoScroll({
        speed: 0.45,
        playOnInit: false,
        stopOnInteraction: true,
        stopOnMouseEnter: false,
        stopOnFocusIn: false,
      }),
    [],
  );
  const [viewportRef, api] = useEmblaCarousel(
    {
      watchResize: useCarouselResize(),
      align: "start",
      loop: products.length > 1,
      skipSnaps: false,
      dragFree: continuous,
    },
    continuous ? [autoScroll] : [],
  );
  const [selected, setSelected] = useState(0);
  const [snapCount, setSnapCount] = useState(1);

  useEffect(() => {
    if (!api) return;
    const update = () => {
      setSelected(api.selectedScrollSnap());
      setSnapCount(Math.max(api.scrollSnapList().length, 1));
    };
    update();
    api.on("select", update).on("reInit", update);
    return () => {
      api.off("select", update).off("reInit", update);
    };
  }, [api]);

  useEffect(() => {
    if (!autoAdvance || !api || reduced || continuous || products.length < 2) return;
    const timer = window.setInterval(
      () => {
        const node = root.current;
        if (
          !node ||
          document.hidden ||
          node.matches(":hover") ||
          node.contains(document.activeElement)
        )
          return;
        api.scrollNext();
      },
      compact ? 4600 : 6500,
    );
    return () => window.clearInterval(timer);
  }, [api, autoAdvance, compact, continuous, products.length, reduced]);

  useEffect(() => {
    const node = root.current;
    if (!api || !continuous || !node || products.length < 2 || snapCount < 2 || reduced || paused) {
      autoScroll.stop();
      return;
    }
    let active = true;
    let visible = false;
    let dragging = false;
    const canHover = window.matchMedia("(hover: hover)").matches;
    const sync = () => {
      if (!active) return;
      if (
        visible &&
        api.scrollSnapList().length > 1 &&
        !document.hidden &&
        !dragging &&
        !(canHover && node.matches(":hover")) &&
        !node.querySelector(".product-card-rail__viewport")?.contains(document.activeElement)
      )
        autoScroll.play();
      else autoScroll.stop();
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync();
      },
      { threshold: 0.1 },
    );
    const afterFocus = () => queueMicrotask(sync);
    const pointerDown = () => {
      dragging = true;
      autoScroll.stop();
    };
    const pointerUp = () => {
      dragging = false;
      sync();
    };
    observer.observe(node);
    document.addEventListener("visibilitychange", sync);
    node.addEventListener("pointerenter", sync);
    node.addEventListener("pointerleave", sync);
    node.addEventListener("focusin", sync);
    node.addEventListener("focusout", afterFocus);
    api.on("pointerDown", pointerDown).on("pointerUp", pointerUp).on("reInit", sync);
    return () => {
      active = false;
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      node.removeEventListener("pointerenter", sync);
      node.removeEventListener("pointerleave", sync);
      node.removeEventListener("focusin", sync);
      node.removeEventListener("focusout", afterFocus);
      api.off("pointerDown", pointerDown).off("pointerUp", pointerUp).off("reInit", sync);
      autoScroll.stop();
    };
  }, [api, autoScroll, continuous, paused, products.length, reduced, snapCount]);

  if (!products.length) return null;

  return (
    <div ref={root} className="product-card-rail" data-compact={compact || undefined}>
      {hideArrows ? (
        continuous &&
        !reduced &&
        products.length > 1 &&
        snapCount > 1 && (
          <div className="product-card-rail__controls product-card-rail__controls--auto">
            <button
              type="button"
              onClick={() => setPaused((value) => !value)}
              aria-label={storeText(
                paused ? "Pornește derularea automată" : "Oprește derularea automată",
              )}
              aria-pressed={paused}
            >
              {paused ? <Play size={15} aria-hidden /> : <Pause size={15} aria-hidden />}
            </button>
          </div>
        )
      ) : (
        <div className="product-card-rail__controls">
          <span aria-live="polite">
            {storeText(selected + 1)} / {storeText(snapCount)}
          </span>
          <button
            type="button"
            onClick={() => api?.scrollPrev()}
            aria-label={storeText("Produsele precedente")}
          >
            <ArrowLeft size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => api?.scrollNext()}
            aria-label={storeText("Produsele următoare")}
          >
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      )}
      <div
        ref={viewportRef}
        className="product-card-rail__viewport"
        role="region"
        aria-roledescription={storeText("carusel")}
        aria-label={storeText(ariaLabel)}
      >
        <div className="product-card-rail__track">
          {products.map((product, index) => (
            <div className="product-card-rail__slide" key={product.id}>
              {storeText(renderMeta?.(product))}
              <ProductCard
                product={product}
                index={index}
                variant="solid"
                compact={compact}
                rating={ratings?.[product.id]}
              />
            </div>
          ))}
        </div>
      </div>
      <p className="product-card-rail__hint">{storeText("Glisează pentru a continua")}</p>
    </div>
  );
}
