import { storeText } from "@/i18n/storefront";
import { trackGrowthEvent } from "@/lib/growth-events";
import { useCallback, useEffect, useRef, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { useReducedMotion } from "framer-motion";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Music2,
  Play,
  Pause,
  ShoppingBag,
} from "lucide-react";
import { ProductImage } from "./ProductImage";
import type { Product } from "@/data/products";
import { LimitedEditionBadge } from "./LimitedEditionBadge";
import { ProductPrice } from "./ProductPrice";
import { useShop } from "@/store/shop";
import { animateIntoCart } from "@/lib/cart-flight";
import { notifyAddedToCart } from "@/lib/notify";
import { isAvailable } from "@/data/products";
import { productLink } from "@/lib/product-url";

import { useProductExperience } from "@/lib/use-product-experience";
import { setProductAudioPlaying } from "@/lib/sound";

function MelodySample({ slug, melody }: { slug: string; melody: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const player = useRef<HTMLAudioElement>(null);
  const [near, setNear] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!box.current || !("IntersectionObserver" in window)) {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "160px" },
    );
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  const audio = useProductExperience(slug, near).data?.audio;
  useEffect(() => {
    const el = player.current;
    const stop = (event: Event) => {
      if ((event as CustomEvent).detail !== el) el?.pause();
    };
    window.addEventListener("cutiuta:sample", stop);
    return () => {
      window.removeEventListener("cutiuta:sample", stop);
      if (el && !el.paused) {
        el.pause();
        setProductAudioPlaying(false);
      }
    };
  }, [audio?.url]);
  return (
    <span ref={box}>
      {audio ? (
        <>
          <button
            type="button"
            className="melody-sample"
            aria-label={storeText((playing ? "Pune pe pauză: " : "Ascultă: ") + melody)}
            aria-pressed={playing}
            onClick={() => {
              const el = player.current;
              if (!el) return;
              if (!el.paused) {
                el.pause();
                return;
              }
              window.dispatchEvent(new CustomEvent("cutiuta:sample", { detail: el }));
              setFailed(false);
              void el.play().catch(() => setFailed(true));
            }}
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <audio
            ref={player}
            src={audio.url}
            preload="none"
            onPlaying={() => {
              setPlaying(true);
              trackGrowthEvent("audio_play", { productSlug: slug });
              setProductAudioPlaying(true);
            }}
            onPause={() => {
              setPlaying(false);
              setProductAudioPlaying(false);
            }}
            onEnded={() => {
              setPlaying(false);
              setProductAudioPlaying(false);
            }}
          />
        </>
      ) : (
        <Music2 aria-hidden />
      )}
      {storeText(melody)}
      {failed && <small role="status">{storeText("Audiția nu a pornit. Încearcă din nou.")}</small>}
    </span>
  );
}

function SpotlightCard({ product }: { product: Product }) {
  const { addToCart, products } = useShop();
  const navigate = useNavigate();
  product = products.find((candidate) => candidate.id === product.id) ?? product;
  const available = isAvailable(product);

  return (
    <article className="spotlight-card" data-magic-card>
      <Link {...productLink(product.id)} className="spotlight-card__media">
        <ProductImage
          src={product.image}
          alt={storeText(product.name)}
          className="spotlight-card__image"
          sizes="(max-width: 640px) 78vw, 330px"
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
        <div className="spotlight-card__meta">
          <MelodySample slug={product.id} melody={product.melody || "Melodie mecanică"} />
          {available ? (
            <ProductPrice product={product} size="compact" tone="light" showSavings={false} />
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
                const added = addToCart(product.id, 1);
                animateIntoCart(event.currentTarget, product.image, added);
                notifyAddedToCart(product.name, added, () => navigate({ to: "/comanda" }));
              }}
            >
              <ShoppingBag aria-hidden />
              {storeText(" Adaugă în coș")}
            </button>
          )}
          <Link className="spotlight-card__link" {...productLink(product.id)}>
            {storeText("Vezi cutiuța ")}
            <ArrowUpRight aria-hidden />
          </Link>
        </div>
      </div>
    </article>
  );
}

export function RotatingSpotlight({
  products,
  eyebrow,
}: {
  products: Product[];
  eyebrow?: string;
}) {
  const [viewport, api] = useEmblaCarousel({
    loop: products.length > 1,
    align: "center",
    duration: 18,
    skipSnaps: false,
  });
  const reduced = useReducedMotion();
  const [selected, setSelected] = useState(0);
  const [visible, setVisible] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [cooldown, setCooldown] = useState(false);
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
    if (!api || reduced || !visible || interacting || cooldown || products.length < 2) return;
    const timer = window.setTimeout(() => api.scrollNext(), 4800);
    return () => window.clearTimeout(timer);
  }, [api, cooldown, interacting, products.length, reduced, selected, visible]);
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
      aria-roledescription="carusel"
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
      <div ref={viewport} className="spotlight-viewport">
        <div className="spotlight-track">
          {products.map((product, i) => (
            <div
              className="spotlight-slide"
              key={product.id}
              data-selected={selected === i || undefined}
            >
              <SpotlightCard product={product} />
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
