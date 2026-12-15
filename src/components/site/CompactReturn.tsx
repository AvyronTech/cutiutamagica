import { storeText } from "@/i18n/storefront";
import { ArrowRight, PackageOpen } from "lucide-react";
import { Link } from "@tanstack/react-router";

export function CompactReturn() {
  return (
    <Link id="ajutor" to="/retur" hash="formular-retur" className="landing-return-entry">
      <span className="landing-return-entry__icon">
        <PackageOpen size={17} aria-hidden />
      </span>
      <span className="landing-return-entry__copy">
        <strong>{storeText("Formular de retur")}</strong>
        <small>{storeText("Trimite online o cerere pentru comanda ta.")}</small>
      </span>
      <ArrowRight size={16} aria-hidden />
    </Link>
  );
}
