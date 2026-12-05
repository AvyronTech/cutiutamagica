import { storeText } from "@/i18n/storefront";
import { useEffect, useState } from "react";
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
}: {
  options: DesignOption[];
  value: string;
  select: (id: string) => void;
  width: number;
  height: number;
  onImage: (url: string | null) => void;
}) {
  const [error, setError] = useState("");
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
    <fieldset className="min-w-0">
      <legend className="mb-2 font-display text-xl">{storeText("Imaginile Atelierului")}</legend>
      <label>
        {storeText("Alege imaginea")}
        <select value={value} onChange={(e) => select(e.target.value)}>
          <option value="">{storeText("Fotografie proprie sau design descris")}</option>
          {options.map((d) => (
            <option key={d.id} value={d.id}>
              {storeText(d.collection)} · {storeText(d.name)}
            </option>
          ))}
        </select>
      </label>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {options.map((d) => (
          <button
            type="button"
            key={d.id}
            aria-label={storeText(d.name)}
            aria-pressed={value === d.id}
            title={storeText(d.name)}
            onClick={() => select(d.id)}
            className="overflow-hidden rounded-md border border-border focus-visible:outline-2 aria-pressed:ring-2 aria-pressed:ring-primary"
          >
            <img
              src={preview(d.url, true)}
              width="160"
              height="120"
              alt=""
              loading="lazy"
              decoding="async"
              className="aspect-4/3 w-full object-cover"
            />
          </button>
        ))}
      </div>
      {error && <small role="alert">{storeText(error)}</small>}
    </fieldset>
  );
}
