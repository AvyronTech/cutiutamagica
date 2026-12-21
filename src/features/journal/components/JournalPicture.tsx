import type { CSSProperties } from "react";
import type { JournalImage } from "../types";

/** Imagine cu dimensiuni rezervate; sub primul ecran se încarcă amânat. */
export function JournalPicture({
  image,
  alt,
  sizes,
  priority = false,
  className,
  aspect,
}: {
  image: JournalImage;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  /** Raport impus de cadru; altfel se folosește cel al imaginii. */
  aspect?: string;
}) {
  const ratio = aspect ?? image.aspect ?? `${image.width} / ${image.height}`;
  const style = {
    "--j-ratio": ratio,
    "--j-focus": image.focus ?? "50% 50%",
  } as CSSProperties;
  return (
    <picture className={["journal-picture", className].filter(Boolean).join(" ")} style={style}>
      {image.avifSrcSet && <source type="image/avif" srcSet={image.avifSrcSet} sizes={sizes} />}
      <img
        src={image.src}
        width={image.width}
        height={image.height}
        alt={alt}
        decoding="async"
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
      />
    </picture>
  );
}
