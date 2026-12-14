import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";

/** Local chapter art remains the no-JS/reduced-motion fallback. The enhanced
 * world owns its own textures, so it must not download this second copy too. */
export function ChapterBackdrop({
  source,
  mobile,
  mobileAvif,
  width = 1920,
  height = 1080,
}: {
  source: string;
  mobile?: string;
  mobileAvif?: string;
  width?: number;
  height?: number;
}) {
  const picture = useRef<HTMLPictureElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const node = picture.current;
    if (!node) return;
    let observer: IntersectionObserver | undefined;
    const frame = requestAnimationFrame(() => {
      if (node.closest(".landing-world--enhanced")) return;
      const load = () => {
        node.querySelectorAll<HTMLSourceElement>("source[data-srcset]").forEach((s) => {
          s.srcset = s.dataset.srcset!;
        });
        const image = node.querySelector("img");
        if (image) image.src = source;
        observer?.disconnect();
      };
      if (!("IntersectionObserver" in window)) {
        load();
        return;
      }
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) load();
        },
        { rootMargin: "400px 0px" },
      );
      observer.observe(node.parentElement ?? node);
    });
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [source, mobile, mobileAvif, reduced]);
  return (
    <>
      <picture ref={picture} style={{ display: "contents" }} aria-hidden="true">
        {mobileAvif && (
          <source type="image/avif" media="(max-width:640px)" data-srcset={mobileAvif} />
        )}
        {mobile && <source media="(max-width:640px)" data-srcset={mobile} />}
        <img
          className="scene-backdrop"
          alt=""
          decoding="async"
          fetchPriority="low"
          width={width}
          height={height}
        />
      </picture>
      <noscript>
        <picture style={{ display: "contents" }} aria-hidden="true">
          {mobileAvif && <source type="image/avif" media="(max-width:640px)" srcSet={mobileAvif} />}
          {mobile && <source media="(max-width:640px)" srcSet={mobile} />}
          <img
            className="scene-backdrop"
            src={source}
            alt=""
            loading="lazy"
            decoding="async"
            width={width}
            height={height}
          />
        </picture>
      </noscript>
    </>
  );
}
