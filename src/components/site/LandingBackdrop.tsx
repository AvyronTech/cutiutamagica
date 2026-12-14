import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import bgEmotie from "@/assets/bg-emotie.webp";
import { worldBlend } from "@/lib/landing-motion";
import { currentVisualEffectsTier } from "@/lib/visual-performance";
import { LANDING_HERO_ARTWORK, LANDING_HERO_MOBILE_MEDIA } from "@/lib/landing-artwork";
import { chapterMobileAvif } from "@/lib/chapter-artwork";
const scenes: Array<{
  key: string;
  source: string;
  mobile?: string;
  avif?: string;
  mobileAvif?: string;
}> = [
  {
    key: "hero",
    ...LANDING_HERO_ARTWORK,
  },
  {
    key: "story",
    source: "/scenes/library.webp",
    mobile: "/scenes/library-mobile.webp",
  },
  { key: "emotion", source: bgEmotie },
  {
    key: "dedicated",
    source: "/scenes/landing-dedicated-v2.webp",
    mobile: "/scenes/landing-dedicated-mobile-v2.webp",
  },
  {
    key: "future",
    source: "/scenes/catalog-atelier.webp",
    mobile: "/scenes/catalog-atelier-mobile.webp",
  },
  { key: "personalize", source: "/scenes/footer-atelier.webp" },
  {
    key: "atelier",
    source: "/scenes/footer-atelier.webp",
    mobile: "/scenes/footer-atelier-960.webp",
  },
];
export function LandingBackdrop() {
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const node = root.current,
      world = node?.closest<HTMLElement>(".hero-world-stage");
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
      ?.saveData;
    if (!node || !world || reduced || saveData) return;
    const layers = Array.from(node.querySelectorAll<HTMLElement>(".landing-world-image"));
    const simplifiedMotion =
      currentVisualEffectsTier() !== "full" ||
      matchMedia("(max-width: 767px) and (pointer: coarse)").matches;
    const markers = scenes.slice(1).map((scene, i) => ({
      index: i + 1,
      node: world.querySelector<HTMLElement>(`[data-world="${scene.key}"]`),
    }));
    const ready = new Set([0]);
    const renderedOpacity: number[] = layers.map((_, index) => (index === 0 ? 1 : 0));
    let frame = 0,
      visible = false;
    const draw = () => {
      frame = 0;
      if (!visible || document.hidden) return;
      const blend = worldBlend(
        markers
          .filter((m) => m.node)
          .map((m) => ({
            index: m.index,
            top: m.node!.getBoundingClientRect().top,
            ready: ready.has(m.index),
          })),
        innerHeight,
      );
      const simplifiedIndex =
        blend.overlay != null && blend.progress >= 0.5 ? blend.overlay : blend.base;
      layers.forEach((layer, i) => {
        const opacity = simplifiedMotion
          ? i === simplifiedIndex
            ? 1
            : 0
          : i === blend.base
            ? 1
            : i === blend.overlay
              ? blend.progress
              : 0;
        if (Math.abs(renderedOpacity[i] - opacity) < 0.008) return;
        renderedOpacity[i] = opacity;
        layer.style.opacity = String(opacity);
      });
    };
    const request = () => {
      if (visible && !document.hidden && !frame) frame = requestAnimationFrame(draw);
    };
    const listeners: Array<() => void> = [];
    const load = (index: number) => {
      const img = layers[index]?.querySelector("img");
      if (!img) return;
      const done = () => {
        if (img.naturalWidth) {
          ready.add(index);
          request();
        }
      };
      img.addEventListener("load", done);
      listeners.push(() => img.removeEventListener("load", done));
      const scene = scenes[index];
      layers[index]
        ?.querySelectorAll<HTMLSourceElement>("source[data-srcset]")
        .forEach((source) => {
          if (!source.srcset) source.srcset = source.dataset.srcset!;
        });
      if (!img.hasAttribute("src")) img.src = scene.source!;
      if (img.complete) done();
    };
    const preload = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            const marker = markers.find((m) => m.node === entry.target);
            if (marker) load(marker.index);
            preload.unobserve(entry.target);
          }
      },
      { rootMargin: `${Math.round(innerHeight * 0.85)}px 0px` },
    );
    markers.forEach((m) => {
      if (m.node) preload.observe(m.node);
    });
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      request();
    });
    visibility.observe(world);
    world.classList.add("landing-world--enhanced");
    world.dataset.landingMotion = simplifiedMotion ? "balanced" : "full";
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    document.addEventListener("visibilitychange", request);
    return () => {
      preload.disconnect();
      visibility.disconnect();
      cancelAnimationFrame(frame);
      listeners.forEach((remove) => remove());
      world.classList.remove("landing-world--enhanced");
      delete world.dataset.landingMotion;
      layers.forEach((layer, i) => {
        layer.style.opacity = i === 0 ? "1" : "0";
      });
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      document.removeEventListener("visibilitychange", request);
    };
  }, [reduced]);
  return (
    <div className="hero-world-layer" aria-hidden="true" ref={root}>
      <div className="hero-world-sticky">
        {scenes.map((scene, i) => (
          <div
            key={scene.key}
            className={`landing-world-image landing-world-image--${scene.key}`}
            style={{ opacity: i === 0 ? 1 : 0 }}
          >
            {i === 0 ? (
              <picture>
                <source
                  type="image/avif"
                  media={LANDING_HERO_MOBILE_MEDIA}
                  srcSet={scene.mobileAvif}
                />
                <source media={LANDING_HERO_MOBILE_MEDIA} srcSet={scene.mobile} />
                <source type="image/avif" srcSet={scene.avif} />
                <img
                  src={scene.source}
                  alt=""
                  width={1672}
                  height={941}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  className="hero-world"
                />
              </picture>
            ) : scene.source ? (
              <picture>
                {scene.mobile && chapterMobileAvif[scene.mobile] && (
                  <source
                    type="image/avif"
                    media="(max-width:640px)"
                    data-srcset={chapterMobileAvif[scene.mobile]}
                  />
                )}
                {scene.mobile && <source media="(max-width: 640px)" data-srcset={scene.mobile} />}
                <img alt="" width={1672} height={941} decoding="async" className="hero-world" />
              </picture>
            ) : (
              <div className="landing-world-stars" />
            )}
          </div>
        ))}
        <div className="hero-world-veil" />
        <div className="hero-world-lantern" />
      </div>
    </div>
  );
}
