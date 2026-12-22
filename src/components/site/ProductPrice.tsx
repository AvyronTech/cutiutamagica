import type { ReactNode } from "react";
import { IndicativePriceNote } from "./CurrencyPreference";
import { useDisplayMoney } from "@/store/store-preferences-context";
import { isEnglishStore, storeFormat, storeText } from "@/i18n/storefront";
import type { Product } from "@/data/products";
import {
  hasProductDiscount,
  productSelectionPrice,
  type QuantityPromotion,
} from "@/lib/product-price";

export function ProductPrice({
  product,
  quantity = 1,
  extraBani = 0,
  bundleEligible = true,
  promotion,
  size = "card",
  tone = "dark",
  className = "",
  showSavings = true,
  showQuantityLabel = true,
  stockStatus,
}: {
  product: Pick<Product, "price" | "originalPrice">;
  quantity?: number;
  extraBani?: number;
  bundleEligible?: boolean;
  promotion?: QuantityPromotion | null;
  size?: "compact" | "card" | "detail";
  tone?: "dark" | "light";
  className?: string;
  showSavings?: boolean;
  showQuantityLabel?: boolean;
  stockStatus?: ReactNode;
}) {
  const money = useDisplayMoney();
  const price = productSelectionPrice(product, quantity, promotion, bundleEligible);
  const current = price.currentBani + extraBani,
    reference = price.referenceBani + extraBani,
    savings = price.savingsBani;
  const discounted = savings > 0;

  const priceLabel = isEnglishStore()
    ? discounted
      ? `Discounted total ${money(current)}, from ${money(reference)}`
      : `Total ${money(current)}`
    : discounted
      ? `Preț final redus ${money(current)}, de la ${money(reference)}`
      : `Preț final ${money(current)}`;
  const purchaseLayout = stockStatus != null;

  return (
    <div
      className={`product-price product-price--${size} product-price--${tone}${purchaseLayout ? " product-price--purchase" : ""} ${className}`.trim()}
      aria-label={purchaseLayout ? undefined : priceLabel}
    >
      {purchaseLayout && (
        <span className="sr-only" aria-live="polite" aria-atomic="true">
          {priceLabel}
        </span>
      )}
      {showQuantityLabel && price.quantity > 1 && (
        <span className="product-price__quantity">
          {storeFormat`Total pentru ${price.quantity} cutiuțe`}
        </span>
      )}
      {discounted && (
        <del
          title={storeText(
            hasProductDiscount(product)
              ? "Preț anterior documentat"
              : "Total fără oferta de cantitate",
          )}
        >
          {storeText(money(reference))}
        </del>
      )}
      <span className="product-price__current">{storeText(money(current))}</span>
      <small className="sr-only">{storeText("Preț final")}</small>
      {discounted && showSavings && (
        <span className="product-price__saving">
          {storeText(purchaseLayout ? "Economie " : "Economisești ")}
          {storeText(money(savings))}
        </span>
      )}
      {purchaseLayout && <div className="product-price__stock">{stockStatus}</div>}
      {size === "detail" && <IndicativePriceNote english={isEnglishStore()} />}
      {price.volumeSavingsBani > 0 && showSavings && (
        <small className="product-price__volume">{storeText("Oferta de cantitate inclusă")}</small>
      )}
    </div>
  );
}
