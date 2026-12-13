import { storeText } from "@/i18n/storefront";
import { Music2, ShoppingBag } from "lucide-react";
import { useEffect, useState, type CSSProperties, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import type { Product } from "@/data/products";
import { ProductPrice } from "./ProductPrice";
import type { QuantityPromotion } from "@/lib/product-price";

export function ProductMobileBuyBar({
  product,
  quantity,
  promotion,
  audioAvailable,
  onAdd,
}: {
  product: Product;
  quantity: number;
  promotion: QuantityPromotion | null;
  audioAvailable: boolean;
  onAdd: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const [visible, setVisible] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    let frame = 0;
    const update = () => {
      frame = 0;
      const title = document.getElementById("product-story-title");
      const bounds = title?.getBoundingClientRect();
      setVisible(
        matchMedia("(max-width: 767px)").matches
          ? Boolean(bounds && bounds.top + bounds.height / 2 <= innerHeight / 2)
          : window.scrollY > 560,
      );
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [product.id]);

  if (!mounted) return null;
  return createPortal(
    <aside
      className="product-mobile-buy-bar"
      data-visible={visible || undefined}
      data-audio={audioAvailable || undefined}
      aria-label={storeText("Cumpără rapid")}
      inert={!visible}
      style={{ "--world-accent": "#d9ae68" } as CSSProperties}
    >
      <div aria-live="polite" aria-atomic="true">
        <ProductPrice
          product={product}
          quantity={quantity}
          promotion={promotion}
          size="compact"
          tone="light"
          showSavings={false}
        />
      </div>
      {audioAvailable && (
        <button
          type="button"
          className="product-mobile-buy-bar__audio"
          onClick={() => window.dispatchEvent(new CustomEvent("cm:primary-audio-request"))}
          aria-label={storeText("Ascultă cutiuța")}
        >
          <Music2 />
        </button>
      )}
      <button type="button" className="product-mobile-buy-bar__add" onClick={onAdd}>
        <ShoppingBag />
        {storeText(" Adaugă în coș")}
      </button>
    </aside>,
    document.body,
  );
}
