import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { isEnglishStore } from "@/i18n/storefront";

export function MagicCartHeading({ title }: { title?: string }) {
  const english = isEnglishStore();
  return (
    <header className="magic-cart-heading">
      <Link to="/produse" className="magic-cart-back">
        <ArrowLeft size={15} aria-hidden />
        {english ? "Continue shopping" : "Continuă cumpărăturile"}
      </Link>
      <p className="magic-cart-eyebrow">CUTIUȚA MAGICĂ · MAGIC CART</p>
      <h1>{title ?? (english ? "Your cart" : "Coșul tău")}</h1>
      <p>
        {english
          ? "A story you can listen to. Now give it a home with someone you love."
          : "Ai ales o poveste care se ascultă. Mai rămâne să-i găsești drumul către cineva drag."}
      </p>
    </header>
  );
}

export function MagicCartLoading() {
  return (
    <p className="magic-cart-loading" role="status">
      {isEnglishStore() ? "Preparing your selection…" : "Pregătim cutiuțele alese…"}
    </p>
  );
}
