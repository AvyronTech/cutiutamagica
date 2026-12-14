import { useEffect, useRef } from "react";
import { isEnglishStore } from "@/i18n/storefront";

/** Pre-rendered atelier depth, responsive and decorative: no canvas or animation loop. */
export function FooterScene() {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const node = image.current;
    if (!node || (node.complete && node.naturalWidth > 0) || !("IntersectionObserver" in window))
      return;
    // A one-shot near-viewport trigger also handles rapid jumps to the footer.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        node.loading = "eager";
        observer.disconnect();
      },
      { rootMargin: "400px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="footer-scene" aria-hidden="true">
      <picture className="footer-scene__art">
        <source
          media="(max-width: 767px)"
          type="image/avif"
          srcSet="/scenes/footer-story-v3-mobile-480.avif 480w, /scenes/footer-story-v3-mobile-768.avif 768w, /scenes/footer-story-v3-mobile-1024.avif 1024w"
          sizes="100vw"
        />
        <source
          media="(max-width: 767px)"
          type="image/webp"
          srcSet="/scenes/footer-story-v3-mobile-480.webp 480w, /scenes/footer-story-v3-mobile-768.webp 768w, /scenes/footer-story-v3-mobile-1024.webp 1024w"
          sizes="100vw"
        />
        <source
          type="image/avif"
          srcSet="/scenes/footer-story-v3-wide-960.avif 960w, /scenes/footer-story-v3-wide-1600.avif 1600w, /scenes/footer-story-v3-wide-2172.avif 2172w"
          sizes="100vw"
        />
        <img
          ref={image}
          src="/scenes/footer-story-v3-wide-1600.webp"
          srcSet="/scenes/footer-story-v3-wide-960.webp 960w, /scenes/footer-story-v3-wide-1600.webp 1600w, /scenes/footer-story-v3-wide-2172.webp 2172w"
          sizes="100vw"
          width={2172}
          height={724}
          loading="lazy"
          decoding="async"
          fetchPriority="low"
          alt={
            isEnglishStore()
              ? "Music boxes in the Cutiuța Magică storybook workshop"
              : "Cutiuțe muzicale în atelierul de poveste Cutiuța Magică"
          }
        />
      </picture>
      <div className="footer-scene__shade" />
      <div className="footer-scene__edge" />
    </div>
  );
}
