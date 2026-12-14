import { useEffect, useState } from "react";
import { useShop } from "@/store/shop";
import {
  scheduleCartSession,
  clearPrivateCommerceMemory,
  flushCartSession,
  resumeCartProgress,
} from "@/lib/cart-session-client";
import { isEnglishStore } from "@/i18n/storefront";
import type { SessionCartItem } from "@/lib/cart-session-contracts";
export function CartRecoveryResume() {
  const [token, setToken] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const { restoreCart } = useShop(),
    en = isEnglishStore();
  useEffect(() => {
    const hash = new URLSearchParams(location.hash.slice(1)),
      value = hash.get("recuperare");
    if (value && value.length <= 200) {
      setToken(value);
      history.replaceState(history.state, "", location.pathname + location.search);
    }
  }, []);
  async function resume() {
    setBusy(true);
    setError("");
    try {
      await flushCartSession().catch(() => undefined);
      const r = await fetch("/api/v1/cart/recovery/resume", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ token }),
        }),
        p = (await r.json()) as {
          data?: { cart: SessionCartItem[]; promotionCode: string | null };
          error?: { message: string };
        };
      if (!r.ok || !p.data) throw Error(p.error?.message ?? "Selecția nu poate fi reluată.");
      clearPrivateCommerceMemory();
      resumeCartProgress();
      restoreCart(
        p.data.cart.map((i) => ({
          id: i.productId,
          qty: i.quantity,
          fragranceUnits: i.fragranceUnits,
          extras: i.extras,
        })),
      );
      if (p.data.promotionCode)
        scheduleCartSession({ checkout: { promotionCode: p.data.promotionCode } });
      setToken("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return token ? (
    <section className="mx-auto mb-7 max-w-2xl rounded-2xl border border-amber-900/20 bg-amber-50 p-5 text-center">
      <h2 className="font-display text-2xl">
        {en ? "Your selection, ready to return." : "Povestea ta poate continua."}
      </h2>
      <p className="my-3 text-sm">
        {en
          ? "Resume the selection from your email. It will replace this device’s cart. Prices and stock are checked again; your private address is not included in the link."
          : "Reia selecția din e-mail. Aceasta va înlocui coșul de pe acest dispozitiv. Reverificăm prețurile și stocul; linkul nu dezvăluie datele adresei tale."}
      </p>
      <button className="magic-cart-primary mx-auto" onClick={() => void resume()} disabled={busy}>
        {busy ? (en ? "Restoring…" : "Se reia…") : en ? "Resume my selection" : "Reia selecția mea"}
      </button>
      {error && (
        <p role="alert" className="mt-3 text-sm">
          {error}
        </p>
      )}
    </section>
  ) : null;
}
