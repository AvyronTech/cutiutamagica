import brand512 from "@/assets/mobile/brand-512.webp";
import brand80 from "@/assets/mobile/brand-80.webp?no-inline";
import brand160 from "@/assets/mobile/brand-160.webp";
import { memo } from "react";

function BrandMarkImpl({
  className = "",
  sizes = "128px",
  priority = false,
  lazy = false,
}: {
  className?: string;
  sizes?: string;
  priority?: boolean;
  lazy?: boolean;
}) {
  return (
    <span className={`music-box-mark ${className}`} aria-hidden="true">
      <img
        src="/brand/music-box-universal.webp"
        srcSet={`${brand80} 80w, /brand/music-box-universal-128.webp 128w, ${brand160} 160w, /brand/music-box-universal-320.webp 320w, ${brand512} 512w, /brand/music-box-universal.webp 800w`}
        sizes={sizes}
        alt=""
        width={800}
        height={800}
        decoding="async"
        loading={priority ? "eager" : lazy ? "lazy" : undefined}
        fetchPriority={priority ? "high" : undefined}
        className="music-box-mark__image"
      />
    </span>
  );
}

export const BrandMark = memo(BrandMarkImpl);
