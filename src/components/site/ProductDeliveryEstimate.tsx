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
          {storeText(policy?.easybox ? "Curier sau Easybox" : "Curier")}
        </p>
        <p className="text-xs leading-relaxed font-sans">
          {storeText(
            "Înainte să plasezi comanda, vezi cât costă livrarea și, când este disponibilă, data estimată la care ajunge cutiuța ta.",
          )}
        </p>
      </div>
    </section>
  );
}
