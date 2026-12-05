import { ArrowRight, PackageOpen } from "lucide-react";
import { Link } from "@tanstack/react-router";
import "./returns.css";

export function CompactReturn() {
  return (
    <section
      data-world="atelier"
      id="ajutor"
      className="landing-return-entry"
      aria-label="Retur și ajutor cu o comandă"
    >
      <Link to="/livrare" hash="formular-retur" className="return-trigger">
        <PackageOpen size={19} aria-hidden /> Formular de retur <ArrowRight size={16} aria-hidden />
      </Link>
    </section>
  );
}
