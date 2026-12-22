import { isEnglishStore, storeText } from "@/i18n/storefront";
import { Minus, Plus, ShoppingBag } from "lucide-react";
import { useEffect, useState, type CSSProperties, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import type { Product } from "@/data/products";
import { MAX_QTY } from "@/data/products";
import { ProductPrice } from "./ProductPrice";
import type { QuantityPromotion } from "@/lib/product-price";

export function ProductMobileBuyBar({
  product,
  quantity,
  extraBani = 0,
  promotion,
  onQuantityChange,
  onAdd,
}: {
  product: Product;
  quantity: number;
  extraBani?: number;
  promotion: QuantityPromotion | null;
  onQuantityChange: (quantity: number) => void;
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
      aria-label={storeText("Cumpără rapid")}
      inert={!visible}
      style={{ "--world-accent": "#d9ae68" } as CSSProperties}
    >
      <div aria-live="polite" aria-atomic="true">
        <ProductPrice
          product={product}
          quantity={quantity}
          extraBani={extraBani}
          promotion={promotion}
          size="compact"
          tone="light"
          showSavings={false}
          showQuantityLabel={false}
        />
      </div>
      <div
        className="product-mobile-buy-bar__quantity"
        role="group"
        aria-label={storeText("Cantitate")}
      >
        <button
          type="button"
          disabled={quantity <= 1}
          onClick={() => onQuantityChange(Math.max(1, quantity - 1))}
          aria-label={storeText("Scade cantitatea")}
        >
          <Minus aria-hidden />
        </button>
        <output aria-live="polite">
          {quantity}
          <small>{isEnglishStore() ? "Boxes" : "Cutiuțe"}</small>
        </output>
        <button
          type="button"
          disabled={quantity >= MAX_QTY}
          onClick={() => onQuantityChange(Math.min(MAX_QTY, quantity + 1))}
          aria-label={storeText("Crește cantitatea")}
        >
          <Plus aria-hidden />
        </button>
      </div>
      <button type="button" className="product-mobile-buy-bar__add" onClick={onAdd}>
        <ShoppingBag />
        {storeText(" Adaugă în coș")}
      </button>
    </aside>,
    document.body,
  );
}
