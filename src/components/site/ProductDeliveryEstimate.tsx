import { isEnglishStore, storeText } from "@/i18n/storefront";
import { useEffect, useState } from "react";
import { Truck } from "lucide-react";
import { Link } from "@tanstack/react-router";
import type { PublicShippingPolicy } from "@/lib/shipping-seo";
import { bucharestDay, formatMagicExpressDay, magicExpressDeliveryDay } from "@/lib/magic-express";

export function ProductDeliveryEstimate({
  policy,
  referenceDay,
  priority = false,
  standardDays = 2,
}: {
  policy: PublicShippingPolicy | null;
  referenceDay: string;
  priority?: boolean;
  standardDays?: 2 | 4;
}) {
  // The serialized loader day keeps SSR and the first hydration render identical.
  const [day, setDay] = useState(referenceDay);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      if (document.visibilityState === "hidden") return;
      setDay(bucharestDay());
      // Only a visible page checks its clock; no network requests or background polling.
      timer = setTimeout(refresh, 60_000 - (Date.now() % 60_000) + 25);
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [referenceDay]);
  const estimate = magicExpressDeliveryDay(day, priority ? 1 : standardDays);
  return (
    <section
      className="product-delivery-promise"
      aria-label={storeText("Informații despre livrare")}
    >
      <div className="product-delivery-compact-heading">
        <Truck size={17} aria-hidden />
        <strong>Magic Express</strong>
      </div>
      <p className="magic-express-estimate">
        {storeText("Livrare estimată ")}
        <time dateTime={estimate}>
          {formatMagicExpressDay(estimate, isEnglishStore() ? "en" : "ro")}
        </time>
        <small>{storeText("începând cu ora 09:00")}</small>
      </p>
      <p>
        {storeText("Curier")}
        {storeText(policy?.easybox ? " sau Easybox" : "")}
        {storeText(" · cost în checkout.")}
      </p>
      <Link to="/cont" className="product-first-order-benefit">
        {storeText("Prima comandă: transport gratuit cu un cont Magic.")}
      </Link>
    </section>
  );
}
