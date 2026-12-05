import { storeText, storeFormat } from "@/i18n/storefront";
import { Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Pause, Play, ShoppingBag } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { Product } from "@/data/products";
import { ProductImage } from "./ProductImage";
import { useShop } from "@/store/shop";
import { animateIntoCart } from "@/lib/cart-flight";
import { notifyAddedToCart } from "@/lib/notify";
import { LimitedEditionBadge } from "./LimitedEditionBadge";
import { productLink } from "@/lib/product-url";
import { currentVisualEffectsTier, type VisualEffectsTier } from "@/lib/visual-performance";
import { isAvailable } from "@/data/products";

const ROTATION_INTERVAL_MS = 2500;
const productImagePreloadSource = (src: string) =>
  /^\/produse\/(hp-keeper|got-winter|sunshine|kitten|halloween)\//.test(src) &&
  src.endsWith(".webp")
    ? `${src.slice(0, -".webp".length)}.avif`
    : src;

export function HeroProductRotator({ products }: { products: Product[] }) {
  const { addToCart } = useShop();
  const navigate = useNavigate();
  const items = useMemo(
    () => products.filter((product) => isAvailable(product) && product.image).slice(0, 6),
    [products],
  );
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [effectsTier, setEffectsTier] = useState<VisualEffectsTier>("minimal");

  useEffect(() => setEffectsTier(currentVisualEffectsTier()), []);

  const activeIndex = items.length ? index % items.length : 0;
  const active = items[activeIndex];

  useEffect(() => {
    if (paused || interacting || reduced || effectsTier === "minimal" || items.length < 2) return;
    const timer = window.setTimeout(
      () => setIndex((value) => (value + 1) % items.length),
      effectsTier === "balanced" ? ROTATION_INTERVAL_MS * 2 : ROTATION_INTERVAL_MS,
    );
    return () => window.clearTimeout(timer);
  }, [activeIndex, effectsTier, interacting, items.length, paused, reduced]);

  useEffect(() => {
    if (items.length < 2 || effectsTier !== "full") return;
    const next = items[(activeIndex + 1) % items.length];
    const image = new Image();
    image.decoding = "async";
    image.fetchPriority = "low";
    image.src = productImagePreloadSource(next.image);
    void image.decode().catch(() => undefined);
  }, [activeIndex, effectsTier, items]);

  if (!active) return null;

  return (
    <div
      className="hero-photo hero-photo--rotator"
      data-magic-card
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
          initial={reduced ? false : { opacity: 0, scale: 1.025, y: 5 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={reduced ? undefined : { opacity: 0, scale: 0.992, y: -2 }}
          transition={{ duration: reduced ? 0 : 0.62, ease: [0.22, 1, 0.36, 1] }}
        >
          <Link
            {...productLink(active.id)}
            aria-label={storeFormat`Descoperă ${active.name}`}
            className="hero-product-link"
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
          <small>{storeText("Cutiuța din cadru")}</small>
          {storeText(active.shortName || active.category)}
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
              animateIntoCart(event.currentTarget, active.image, added);
              notifyAddedToCart(active.name, added, () => navigate({ to: "/comanda" }));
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
