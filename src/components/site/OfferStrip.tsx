import { useDisplayMoney } from "@/store/store-preferences-context";
import { storeText } from "@/i18n/storefront";
import { useShop } from "@/store/shop";
export function OfferStrip() {
  const money = useDisplayMoney();
  const { promotion } = useShop();
  if (!promotion) return null;
  return (
    <div className="wood-grain text-[color:var(--cream)] text-xs md:text-sm">
      <div className="max-w-7xl mx-auto px-4 py-2 flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-center">
        <span>
          <strong className="text-[color:var(--gold)]">
            {storeText("De la ")}
            {storeText(promotion.minQuantity)}
            {storeText(" cutiuțe")}
          </strong>
        </span>
        <span>
          <strong className="text-[color:var(--gold)]">
            {money(Math.round(promotion.unitPrice * 100))}
            {storeText("/cutiuță sau prețul individual mai mic")}
          </strong>
        </span>
      </div>
    </div>
  );
}
