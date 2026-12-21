import { storeText } from "@/i18n/storefront";
import { Truck } from "lucide-react";
import type { PublicShippingPolicy } from "@/lib/shipping-seo";

export function ProductDeliveryEstimate({
  policy,
  priority = false,
}: {
  policy: PublicShippingPolicy | null;
  priority?: boolean;
}) {
  return (
    <section
      className="product-delivery-promise"
      aria-label={storeText("Informații despre livrare")}
    >
      <div className="product-delivery-compact-heading">
        <Truck size={17} aria-hidden />
        <strong>Magic Express</strong>
      </div>
      <div className="magic-express-estimate space-y-1">
        <strong>{storeText("Pregătire în atelier")}</strong>
        <p className="text-xs leading-relaxed font-sans">
          {storeText(
            priority
              ? "Comanda intră cu prioritate în pregătire. Termenul de predare se confirmă."
              : "Comanda este pregătită în atelier înainte de predarea către curier.",
          )}
        </p>
      </div>
      <div className="border-t border-white/15 pt-2 mt-1 space-y-1">
        <strong>{storeText("Transport după predare")}</strong>
        <p className="text-xs leading-relaxed font-sans">
          {storeText("Curier")}
          {storeText(policy?.easybox ? " sau Easybox" : "")}
          {storeText(" · cost în checkout.")}
        </p>
        <p className="text-xs leading-relaxed font-sans">
          {storeText(
            "Termenul estimat apare dacă metoda de livrare îl furnizează. Altfel, se confirmă la expediere.",
          )}
        </p>
      </div>
    </section>
  );
}
