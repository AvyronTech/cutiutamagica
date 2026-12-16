import brandAvif80 from "@/assets/mobile/brand-80.avif?no-inline";
import brandAvif160 from "@/assets/mobile/brand-160.avif?no-inline";
import brandAvif320 from "@/assets/mobile/brand-320.avif?no-inline";
import brandAvif384 from "@/assets/mobile/brand-384.avif?no-inline";
import brandAvif512 from "@/assets/mobile/brand-512.avif?no-inline";
import brandAvif800 from "@/assets/mobile/brand-800.avif?no-inline";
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
      <picture style={{ display: "contents" }}>
        <source
          type="image/avif"
          srcSet={`${brandAvif80} 80w, ${brandAvif160} 160w, ${brandAvif320} 320w, ${brandAvif384} 384w, ${brandAvif512} 512w, ${brandAvif800} 800w`}
          sizes={sizes}
        />
        <img
          src="/brand/music-box-universal.webp"
          srcSet={`${brand80} 80w, /brand/music-box-universal-128.webp 128w, ${brand160} 160w, /brand/music-box-universal-320.webp 320w, ${brand512} 512w, /brand/music-box-universal.webp 800w`}
          sizes={sizes}
          alt="Cutiuța Magică"
          width={800}
          height={800}
          decoding="async"
          loading={priority ? "eager" : lazy ? "lazy" : undefined}
          fetchPriority={priority ? "high" : undefined}
          className="music-box-mark__image"
        />
      </picture>
    </span>
  );
}

export const BrandMark = memo(BrandMarkImpl);
