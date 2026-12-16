import { storeText } from "@/i18n/storefront";
import { useEffect, useState, useRef, useId } from "react";
export type DesignOption = {
  id: string;
  name: string;
  collection: string;
  url: string;
  body_slugs: string;
  tier: string;
};
function preview(url: string, thumbnail = false) {
  return url.startsWith("/atelier/designs/cinema-v1/")
    ? url.replace(/\.jpg$/, thumbnail ? "-thumb.webp" : "-preview.webp")
    : url;
}
export function DesignPicker({
  options,
  value,
  select,
  width,
  height,
  onImage,
  choosePhoto,
}: {
  options: DesignOption[];
  value: string;
  select: (id: string) => void;
  width: number;
  height: number;
  onImage: (url: string | null) => void;
  choosePhoto: () => void;
}) {
  const [error, setError] = useState("");
  const rail = useRef<HTMLDivElement>(null),
    railId = useId();
  const [edges, setEdges] = useState({ left: false, right: false });
  useEffect(() => {
    const node = rail.current;
    if (!node) return;
    const sync = () =>
      setEdges({
        left: node.scrollLeft > 2,
        right: node.scrollLeft + node.clientWidth < node.scrollWidth - 2,
      });
    const observer = new ResizeObserver(sync);
    observer.observe(node);
    sync();
    node.addEventListener("scroll", sync, { passive: true });
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", sync);
    };
  }, [options.length]);
  const move = (direction: number) => {
    const node = rail.current;
    node?.scrollBy({
      left: direction * node.clientWidth * 0.8,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  };
  const url = options.find((d) => d.id === value)?.url;
  useEffect(() => {
    let active = true,
      href: string | undefined;
    onImage(null);
    setError("");
    if (!url) return;
    const image = new Image();
    image.onload = () => {
      if (!active) return;
      const c = document.createElement("canvas");
      c.width = Math.ceil((width / 25.4) * 300);
      c.height = Math.ceil((height / 25.4) * 300);
      const ctx = c.getContext("2d")!,
        s = Math.max(c.width / image.width, c.height / image.height);
      ctx.drawImage(
        image,
        (c.width - image.width * s) / 2,
        (c.height - image.height * s) / 2,
        image.width * s,
        image.height * s,
      );
      c.toBlob((b) => {
        if (!active || !b) return;
        href = URL.createObjectURL(b);
        onImage(href);
      }, "image/png");
    };
    image.onerror = () => {
      if (active) setError("Imaginea selectată nu poate fi deschisă.");
    };
    image.src = preview(url);
    return () => {
      active = false;
      if (href) URL.revokeObjectURL(href);
    };
  }, [url, width, height, onImage]);
  return (
    <fieldset className="work-design-picker">
      <legend>{storeText("Imaginile Atelierului")}</legend>
      <div className="work-design-carousel">
        <button
          type="button"
          className="work-design-arrow"
          disabled={!edges.left}
          onClick={() => move(-1)}
          aria-label={storeText("Imaginile anterioare")}
          aria-controls={railId}
        >
          ‹
        </button>
        <div
          className="work-design-rail"
          ref={rail}
          id={railId}
          role="group"
          aria-label={storeText("Alege imaginea")}
        >
          {options.map((d) => (
            <button
              type="button"
              key={d.id}
              aria-label={storeText(d.name)}
              aria-pressed={value === d.id}
              title={storeText(d.name)}
              onClick={() => select(d.id)}
            >
              <img
                src={preview(d.url, true)}
                width="160"
                height="120"
                alt=""
                loading="lazy"
                decoding="async"
              />
            </button>
          ))}
          <button
            type="button"
            className="work-design-own"
            aria-pressed={!value}
            onClick={choosePhoto}
          >
            <span aria-hidden>＋</span>
            <small>{storeText("Fotografia ta")}</small>
          </button>
        </div>
        <button
          type="button"
          className="work-design-arrow"
          disabled={!edges.right}
          onClick={() => move(1)}
          aria-label={storeText("Imaginile următoare")}
          aria-controls={railId}
        >
          ›
        </button>
      </div>
      {error && <small role="alert">{storeText(error)}</small>}
    </fieldset>
  );
}
