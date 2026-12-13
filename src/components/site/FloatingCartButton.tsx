import { storeFormat, storeText } from "@/i18n/storefront";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ShoppingBag } from "lucide-react";
import { useShop } from "@/store/shop";
import { showFloatingCart, useChatPlacement, type WidgetSide } from "@/lib/floating-widgets";

export function FloatingCartButton({
  pathname,
  open,
  onOpen,
}: {
  pathname: string;
  open: boolean;
  onOpen: (trigger: HTMLButtonElement, side: WidgetSide) => void;
}) {
  const { totalQty } = useShop();
  const chat = useChatPlacement();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted || !showFloatingCart(pathname, totalQty)) return null;
  return createPortal(
    <>
      <button
        type="button"
        hidden={open || chat.open}
        className="store-cart-bubble store-widget-trigger floating-contact"
        data-cart-target="floating"
        aria-label={
          totalQty > 0
            ? `${storeText("Coșul meu")} ${totalQty > 99 ? "99+" : totalQty}`
            : storeText("Coșul meu")
        }
        title={storeText("Coșul meu")}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={(event) => onOpen(event.currentTarget, "right")}
      >
        <ShoppingBag size={21} aria-hidden />
        <span className="floating-contact-tooltip">{storeText("Coșul meu")}</span>
        {totalQty > 0 && (
          <span className="store-cart-count" key={totalQty} aria-hidden>
            {totalQty > 99 ? "99+" : totalQty}
          </span>
        )}
      </button>
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {totalQty === 1
          ? storeText("Un produs în coș")
          : totalQty > 0
            ? storeFormat`${totalQty} produse în coș`
            : ""}
      </span>
    </>,
    document.body,
  );
}
