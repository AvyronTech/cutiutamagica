import { storeText } from "@/i18n/storefront";
import { ArrowRight, PackageOpen } from "lucide-react";
import { Link } from "@tanstack/react-router";
import "./returns.css";

export function CompactReturn() {
  return (
    <section
      data-world="atelier"
      id="ajutor"
      className="landing-return-entry"
      aria-label={storeText("Retur și ajutor cu o comandă")}
    >
      <Link to="/retur" hash="formular-retur" className="return-trigger">
        <PackageOpen size={19} aria-hidden />
        {storeText(" Formular de retur ")}
        <ArrowRight size={16} aria-hidden />
      </Link>
    </section>
  );
}
