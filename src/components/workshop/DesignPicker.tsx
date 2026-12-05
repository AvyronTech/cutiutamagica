import { useEffect, useState } from "react";
export type DesignOption = {
  id: string;
  name: string;
  collection: string;
  url: string;
  body_slugs: string;
  tier: string;
};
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
    image.src = url;
    return () => {
      active = false;
      if (href) URL.revokeObjectURL(href);
    };
  }, [url, width, height, onImage]);
  return (
    <label>
      Biblioteca de design
      <select value={value} onChange={(e) => select(e.target.value)}>
        <option value="">Fotografie proprie sau design descris</option>
        {options.map((d) => (
          <option key={d.id} value={d.id}>
            {d.collection} · {d.name}
          </option>
        ))}
      </select>
      {error && <small role="alert">{error}</small>}
    </label>
  );
}
