import { storeText } from "@/i18n/storefront";
import { toast } from "sonner";
import { playChime, playSparkle } from "@/lib/sound";

/**
 * Notificările storefront-ului: textul și sunetul pleacă împreună,
 * ca fiecare acțiune să aibă același răspuns oriunde e făcută.
 * Sunetul rămâne tăcut dacă vizitatorul nu l-a pornit.
 */

/** Successful additions update the cart badge and live status, without an overlay. */
export function notifyAddedToCart(productName: string, qty: number) {
  if (qty <= 0) {
    toast.info(storeText("Ai deja cantitatea maximă pentru această cutiuță în coș."), {
      description: storeText(productName),
      duration: 3000,
    });
    return;
  }
  playChime();
}

export function notifyFavorite(productName: string, added: boolean) {
  if (added) playSparkle();
  toast(storeText(added ? "Păstrată printre favorite" : "Scoasă din favorite"), {
    description: storeText(productName),
    duration: 2200,
  });
}
