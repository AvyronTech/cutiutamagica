import { storeText, storeFormat } from "@/i18n/storefront";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Pause, Play, ShoppingBag } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Product } from "@/data/products";
import { ProductImage } from "./ProductImage";
import { useShop } from "@/store/shop";
import { animateIntoCart } from "@/lib/cart-flight";
import { notifyAddedToCart } from "@/lib/notify";
import { LimitedEditionBadge } from "./LimitedEditionBadge";
import { productLink } from "@/lib/product-url";
import { currentVisualEffectsTier, type VisualEffectsTier } from "@/lib/visual-performance";
import { MelodySample } from "./MelodySample";
import { isAvailable } from "@/data/products";

const ROTATION_INTERVAL_MS = 4800;
const productImagePreloadSource = (src: string) =>
  /^\/produse\/(hp-keeper|got-winter|sunshine|kitten|halloween)\//.test(src) &&
  src.endsWith(".webp")
    ? `${src.slice(0, -".webp".length)}.avif`
    : src;

export function HeroProductRotator({ products }: { products: Product[] }) {
  const { addToCart } = useShop();
  const items = useMemo(
    () => products.filter((product) => isAvailable(product) && product.image).slice(0, 6),
    [products],
  );
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ id: number; x: number; y: number; at: number } | null>(null);
  const suppressTouchClick = useRef(false);
  const [visible, setVisible] = useState(true);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [samplePlaying, setSamplePlaying] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [effectsTier, setEffectsTier] = useState<VisualEffectsTier>("minimal");

  useEffect(() => setEffectsTier(currentVisualEffectsTier()), []);

  const activeIndex = items.length ? index % items.length : 0;
  const active = items[activeIndex];

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    let inView = true;
    const sync = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    observer.observe(node);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  useEffect(() => {
    if (
      paused ||
      samplePlaying ||
      interacting ||
      !visible ||
      reduced ||
      effectsTier === "minimal" ||
      items.length < 2
    )
      return;
    let active = true;
    const timer = window.setTimeout(
      async () => {
        const next = (activeIndex + 1) % items.length;
        const image = new Image();
        image.decoding = "async";
        image.fetchPriority = "low";
        image.src = productImagePreloadSource(items[next].image);
        try {
          await image.decode();
        } catch {
          image.src = items[next].image;
          try {
            await image.decode();
          } catch {
            return;
          }
        }
        if (active && !touchStart.current && !document.hidden) setIndex(next);
      },
      effectsTier === "balanced" ? ROTATION_INTERVAL_MS * 1.5 : ROTATION_INTERVAL_MS,
    );
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [activeIndex, effectsTier, interacting, items, paused, samplePlaying, reduced, visible]);

  if (!active) return null;

  return (
    <div
      ref={root}
      className="hero-photo hero-photo--rotator"
      data-magic-card
      onPointerDownCapture={(event) => {
        if (!event.isPrimary) {
          touchStart.current = null;
          return;
        }
        suppressTouchClick.current = false;
        if (event.pointerType === "mouse" || items.length < 2) return;
        touchStart.current = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          at: event.timeStamp,
        };
      }}
      onPointerUpCapture={(event) => {
        const start = touchStart.current;
        if (!start || start.id !== event.pointerId) return;
        touchStart.current = null;
        const x = event.clientX - start.x;
        const y = event.clientY - start.y;
        if (
          event.timeStamp - start.at >= 700 ||
          Math.abs(x) <= 46 ||
          Math.abs(x) <= Math.abs(y) * 1.2
        )
          return;
        suppressTouchClick.current = true;
        const direction = x < 0 ? 1 : -1;
        setIndex((previous) => (previous + items.length + direction) % items.length);
      }}
      onPointerCancelCapture={(event) => {
        if (touchStart.current?.id === event.pointerId) touchStart.current = null;
      }}
      onClickCapture={(event) => {
        if (!suppressTouchClick.current || event.detail === 0) return;
        suppressTouchClick.current = false;
        event.preventDefault();
        event.stopPropagation();
      }}
      onPointerEnter={() => setInteracting(true)}
      onPointerLeave={() => setInteracting(false)}
      onFocusCapture={() => setInteracting(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setInteracting(false);
      }}
    >
      <AnimatePresence initial={false} mode="sync">
        <motion.div
          key={active.id}
          className="hero-product-frame"
          initial={reduced ? false : { opacity: 0, scale: 1.006 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={reduced ? undefined : { opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.85, ease: [0.22, 1, 0.36, 1] }}
        >
          <Link
            {...productLink(active.id)}
            aria-label={storeFormat`Descoperă ${active.name}`}
            className="hero-product-link"
            data-product-slug={active.id}
          >
            <ProductImage
              src={active.image}
              alt={storeText(active.name)}
              loading="eager"
              fetchPriority={activeIndex === 0 ? "high" : "auto"}
              sizes="(max-width: 767px) 78vw, (max-width: 1200px) 42vw, 470px"
              width={800}
              height={800}
            />
          </Link>
        </motion.div>
      </AnimatePresence>

      <LimitedEditionBadge edition={active.limitedEdition} surface="hero" />
      <div className="hero-photo-caption">
        <span>
          <small>{storeText("Melodia")}</small>
          <MelodySample
            key={active.id}
            slug={active.id}
            onPlayingChange={setSamplePlaying}
            melody={active.melody || active.shortName || active.category}
          />
        </span>
        <span className="hero-photo-actions">
          <Link {...productLink(active.id)}>
            {storeText("Vezi cutiuța ")}
            <ArrowUpRight size={14} aria-hidden />
          </Link>
          <button
            type="button"
            onClick={(event) => {
              const added = addToCart(active.id, 1);
              if (added > 0) window.dispatchEvent(new Event("cutiuta:hero-cart-added"));
              animateIntoCart(event.currentTarget, active.image, added);
              notifyAddedToCart(active.name, added);
            }}
          >
            <ShoppingBag size={14} aria-hidden />
            {storeText(" Adaugă")}
          </button>
        </span>
      </div>

      {items.length > 1 && effectsTier !== "minimal" && (
        <div className="hero-rotation-controls">
          <span aria-hidden>
            {items.map((product, itemIndex) => (
              <i key={product.id} data-active={itemIndex === activeIndex || undefined} />
            ))}
          </span>
          <button
            type="button"
            onClick={() => setPaused((value) => !value)}
            aria-label={storeText(
              paused ? "Pornește schimbarea imaginilor" : "Oprește schimbarea imaginilor",
            )}
            title={storeText(paused ? "Pornește imaginile" : "Oprește imaginile")}
          >
            {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
          </button>
        </div>
      )}
    </div>
  );
}
