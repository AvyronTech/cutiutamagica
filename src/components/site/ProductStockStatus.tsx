import { useId, useState } from "react";
import { storeText } from "@/i18n/storefront";

export function ProductStockStatus({ standardDelivery }: { standardDelivery: boolean }) {
  const hintId = useId();
  const [hovered, setHovered] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const visible = hovered || expanded;

  function dismiss() {
    setHovered(false);
    setExpanded(false);
  }

  return (
    <div
      className="product-stock-status"
      data-delivery={standardDelivery ? "standard" : "quick"}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onBlur={dismiss}
      onKeyDown={(event) => {
        if (event.key === "Escape" && visible) dismiss();
      }}
    >
      <button
        type="button"
        aria-controls={hintId}
        aria-expanded={visible}
        onClick={() => {
          if (expanded) dismiss();
          else setExpanded(true);
        }}
      >
        <span className="product-stock-status__dot" aria-hidden />
        {storeText("În stoc")}
      </button>
      <p className="product-stock-status__hint" id={hintId} hidden={!visible}>
        {storeText("Disponibilă pentru comandă. Termenul de transport se confirmă separat.")}
      </p>
    </div>
  );
}
