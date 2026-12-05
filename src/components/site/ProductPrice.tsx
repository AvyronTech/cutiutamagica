import { isEnglishStore, storeText } from "@/i18n/storefront";
import type { Product } from "@/data/products";
import {
  currentPriceBani,
  hasProductDiscount,
  productSavingsBani,
  referencePriceBani,
} from "@/lib/product-price";

const money = (bani: number) =>
  isEnglishStore()
    ? `RON ${(bani / 100).toLocaleString("en-GB")}`
    : `${(bani / 100).toLocaleString("ro-RO")} lei`;

export function ProductPrice({
  product,
  quantity = 1,
  size = "card",
  tone = "dark",
  className = "",
  showSavings = true,
}: {
  product: Pick<Product, "price" | "originalPrice">;
  quantity?: number;
  size?: "compact" | "card" | "detail";
  tone?: "dark" | "light";
  className?: string;
  showSavings?: boolean;
}) {
  const qty = Math.max(1, Math.floor(quantity));
  const discounted = hasProductDiscount(product);
  const current = currentPriceBani(product) * qty;
  const reference = referencePriceBani(product) * qty;
  const savings = productSavingsBani(product) * qty;

  return (
    <div
      className={`product-price product-price--${size} product-price--${tone} ${className}`.trim()}
      aria-label={storeText(
        discounted
          ? `Preț final redus ${money(current)}, de la ${money(reference)}`
          : `Preț final ${money(current)}`,
      )}
    >
      {discounted && (
        <del title={storeText("Preț anterior documentat")}>{storeText(money(reference))}</del>
      )}
      <span className="product-price__current">{storeText(money(current))}</span>
      <small className="sr-only">{storeText("Preț final")}</small>
      {discounted && showSavings && (
        <span className="product-price__saving">
          {storeText("Economisești ")}
          {storeText(money(savings))}
        </span>
      )}
    </div>
  );
}
