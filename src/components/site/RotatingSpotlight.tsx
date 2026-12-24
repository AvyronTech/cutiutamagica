import { useCarouselResize } from "./useCarouselResize";
import { useNearbyCarousel } from "./useNearbyCarousel";
import winterSmall from "@/assets/performance/got-winter-card-384.avif?no-inline";
import winterMedium from "@/assets/performance/got-winter-card-544.avif?no-inline";
import potterSmall from "@/assets/performance/hp-keeper-card-384.avif?no-inline";
import potterMedium from "@/assets/performance/hp-keeper-card-544.avif?no-inline";
import sunshineSmall from "@/assets/performance/sunshine-card-384.avif?no-inline";
import sunshineMedium from "@/assets/performance/sunshine-card-544.avif?no-inline";
import loveSmall from "@/assets/performance/falling-in-love-card-384.avif?no-inline";
import loveMedium from "@/assets/performance/falling-in-love-card-544.avif?no-inline";
import { storeText } from "@/i18n/storefront";
import { useCallback, useEffect, useRef, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { useReducedMotion } from "framer-motion";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Play,
  Pause,
  ShoppingBag,
  Minus,
  Plus,
} from "lucide-react";
import { ProductImage } from "./ProductImage";
import type { Product } from "@/data/products";
import { LimitedEditionBadge } from "./LimitedEditionBadge";
import { ProductPrice } from "./ProductPrice";
import { useShop } from "@/store/shop";
import { animateIntoCart } from "@/lib/cart-flight";
import { notifyAddedToCart } from "@/lib/notify";
import { MAX_QTY, isAvailable } from "@/data/products";
import { productLink } from "@/lib/product-url";

import { MelodySample } from "./MelodySample";
import { ProductRating } from "./ProductRating";
import type { PublicReviewRating } from "@/lib/reviews";

const responsiveCards = {
  "/produse/got-winter/card": [winterSmall, winterMedium],
  "/produse/hp-keeper/card": [potterSmall, potterMedium],
  "/produse/sunshine/card": [sunshineSmall, sunshineMedium],
  "/produse/falling-in-love/card": [loveSmall, loveMedium],
};

function SpotlightCard({
  product,
  onQuantityEdit,
  onMelodyPlayingChange,
  rating,
}: {
  product: Product;
  onQuantityEdit: () => void;
  onMelodyPlayingChange: (productId: string, playing: boolean) => void;
  rating?: PublicReviewRating;
}) {
  const { addToCart, products, promotion } = useShop();
  const [quantity, setQuantity] = useState(1);
  product = products.find((candidate) => candidate.id === product.id) ?? product;
  const available = isAvailable(product);
  const productId = product.id;
  const reportMelodyPlaying = useCallback(
    (playing: boolean) => onMelodyPlayingChange(productId, playing),
    [onMelodyPlayingChange, productId],
  );
  const imageBase = product.image
    .replace(/^https:\/\/cutiutamagica\.eu(?=\/)/, "")
    .replace(/\.(avif|webp)$/, "");
  const imageVariants = responsiveCards[imageBase as keyof typeof responsiveCards];

  return (
    <article className="spotlight-card" data-magic-card>
      <Link
        {...productLink(product.id)}
        className="spotlight-card__media"
        data-product-slug={product.id}
      >
        <ProductImage
          src={product.image}
          alt={storeText(product.name)}
          className="spotlight-card__image"
          avifSrcSet={
            imageVariants &&
            `${imageVariants[0]} 384w, ${imageVariants[1]} 544w, ${imageBase}.avif 640w${imageBase === "/produse/falling-in-love/card" ? `, ${imageBase}@2x.avif 1120w` : ""}`
          }
          sizes="(max-width: 767px) min(292px, calc(100vw - 96px)), 346px"
          width={720}
          height={720}
        />
        <LimitedEditionBadge edition={product.limitedEdition} surface="card" />
        <span className="spotlight-card__category">{storeText(product.category)}</span>
      </Link>
      <div className="spotlight-card__copy">
        <h3>
          <Link {...productLink(product.id)}>{storeText(product.shortName || product.name)}</Link>
        </h3>
        <p>{storeText(product.tagline)}</p>
        {rating && <ProductRating rating={rating} />}
        <div className="spotlight-card__meta">
          {available ? (
            <div className="spotlight-quantity" role="group" aria-label={storeText("Cantitate")}>
              <button
                type="button"
                aria-label={storeText("Scade cantitatea")}
                disabled={quantity <= 1}
                onClick={() => {
                  onQuantityEdit();
                  setQuantity((q) => Math.max(1, q - 1));
                }}
              >
                <Minus size={16} />
              </button>
              <div aria-live="polite" aria-atomic="true">
                <ProductPrice
                  product={product}
                  quantity={quantity}
                  promotion={promotion}
                  size="compact"
                  tone="light"
                  showSavings={false}
                  showQuantityLabel={false}
                />
                <output className="spotlight-quantity__count">
                  {quantity} {storeText("buc.")}
                </output>
              </div>
              <button
                type="button"
                aria-label={storeText("Crește cantitatea")}
                disabled={quantity >= MAX_QTY}
                onClick={() => {
                  onQuantityEdit();
                  setQuantity((q) => Math.min(MAX_QTY, q + 1));
                }}
              >
                <Plus size={16} />
              </button>
            </div>
          ) : (
            <span className="spotlight-card__availability">
              {storeText(
                product.availability === "out_of_stock" ? "Revine în colecție" : "În curând",
              )}
            </span>
          )}
        </div>
        <div className="spotlight-card__actions">
          {available && (
            <button
              type="button"
              className="spotlight-card__add"
              onClick={(event) => {
                const added = addToCart(product.id, quantity);
                animateIntoCart(event.currentTarget, product.image, added);
                notifyAddedToCart(product.name, added);
              }}
            >
              <ShoppingBag aria-hidden />
              {storeText(" Adaugă în coș")}
            </button>
          )}
          <div className="spotlight-card__secondary">
            <MelodySample
              slug={product.id}
              melody={product.melody || "Melodie mecanică"}
              placement="card-action"
              onPlayingChange={reportMelodyPlaying}
            />
            <Link className="spotlight-card__link" {...productLink(product.id)}>
              {storeText("Vezi cutiuța ")}
              <ArrowUpRight aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

export function RotatingSpotlight({
  products,
  eyebrow,
  ratings,
}: {
  products: Product[];
  eyebrow?: string;
  ratings?: Record<string, PublicReviewRating>;
}) {
  const reduced = useReducedMotion();
  const [viewport, api] = useEmblaCarousel({
    watchResize: useCarouselResize(),
    loop: products.length > 1,
    align: "center",
    duration: reduced ? 0 : 30,
    skipSnaps: false,
  });
  const viewportRef = useNearbyCarousel(viewport);
  const [selected, setSelected] = useState(0);
  const [visible, setVisible] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  const [quantityEdited, setQuantityEdited] = useState(false);
  const [playingProduct, setPlayingProduct] = useState<string | null>(null);
  const pauseForQuantity = useCallback(() => setQuantityEdited(true), []);
  const onMelodyPlayingChange = useCallback((productId: string, playing: boolean) => {
    setPlayingProduct((current) => {
      if (playing) return productId;
      return current === productId ? null : current;
    });
  }, []);
  const cooldownTimer = useRef<number | undefined>(undefined);
  const update = useCallback(() => setSelected(api?.selectedScrollSnap() ?? 0), [api]);
  useEffect(() => {
    if (!api) return;
    update();
    api.on("select", update).on("reInit", update);
    return () => {
      api.off("select", update).off("reInit", update);
    };
  }, [api, update]);
  useEffect(() => {
    if (!api) return;
    const node = api.rootNode();
    let inView = false;
    const sync = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        sync();
      },
      { threshold: 0.4 },
    );
    observer.observe(node);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [api]);
  useEffect(() => {
    if (
      !api ||
      reduced ||
      !visible ||
      interacting ||
      cooldown ||
      quantityEdited ||
      playingProduct ||
      products.length < 2
    )
      return;
    const timer = window.setTimeout(() => api.scrollNext(), 4800);
    return () => window.clearTimeout(timer);
  }, [
    api,
    cooldown,
    interacting,
    playingProduct,
    products.length,
    quantityEdited,
    reduced,
    selected,
    visible,
  ]);
  useEffect(
    () => () => {
      if (cooldownTimer.current) window.clearTimeout(cooldownTimer.current);
    },
    [],
  );

  const moveManually = (direction: "previous" | "next") => {
    setCooldown(true);
    if (cooldownTimer.current) window.clearTimeout(cooldownTimer.current);
    cooldownTimer.current = window.setTimeout(() => setCooldown(false), 6500);
    if (direction === "previous") api?.scrollPrev();
    else api?.scrollNext();
  };
  if (!products.length)
    return (
      <p className="collection-empty">
        {storeText(
          "Pregătim următoarea cutiuță din această poveste. Descoperă modelele din „Magia care urmează”.",
        )}
      </p>
    );
  return (
    <div
      className="collection-spotlight"
      role="region"
      aria-roledescription={storeText("carusel")}
      aria-label={storeText(eyebrow || "Cutiuțele colecției")}
      onPointerEnter={() => setInteracting(true)}
      onPointerLeave={() => setInteracting(false)}
      onFocusCapture={() => setInteracting(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setInteracting(false);
      }}
    >
      {eyebrow && <p className="scene-eyebrow">{storeText(eyebrow)}</p>}
      <div ref={viewportRef} className="spotlight-viewport">
        <div className="spotlight-track">
          {products.map((product, i) => (
            <div
              className="spotlight-slide"
              key={product.id}
              data-selected={selected === i || undefined}
            >
              <SpotlightCard
                product={product}
                onQuantityEdit={pauseForQuantity}
                onMelodyPlayingChange={onMelodyPlayingChange}
                rating={ratings?.[product.id]}
              />
            </div>
          ))}
        </div>
      </div>
      {products.length > 1 && (
        <div className="carousel-controls">
          <button
            type="button"
            aria-label={storeText("Cutiuța precedentă")}
            onClick={() => moveManually("previous")}
          >
            <ArrowLeft size={17} />
          </button>
          <span aria-live="off" aria-atomic="true">
            {storeText(String(selected + 1).padStart(2, "0"))} <span aria-hidden>/</span>{" "}
            {storeText(String(products.length).padStart(2, "0"))}
          </span>
          <button
            type="button"
            aria-label={storeText("Cutiuța următoare")}
            onClick={() => moveManually("next")}
          >
            <ArrowRight size={17} />
          </button>
        </div>
      )}
    </div>
  );
}
