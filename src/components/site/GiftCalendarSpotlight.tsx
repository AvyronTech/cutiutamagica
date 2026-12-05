import { storeText } from "@/i18n/storefront";
import { Link } from "@tanstack/react-router";
import { ArrowRight, BellRing, CalendarHeart, Gift, Mail, Sparkles } from "lucide-react";

export function GiftCalendarSpotlight() {
  return (
    <section className="gift-calendar" data-world="atelier" aria-labelledby="gift-calendar-title">
      <div className="gift-calendar-shell">
        <div className="gift-calendar-copy">
          <p className="gift-calendar-kicker">
            <Sparkles size={14} aria-hidden="true" />
            {storeText("Momentele tale, păstrate cu grijă")}
          </p>
          <h2 id="gift-calendar-title">
            {storeText("Calendarul ")}
            <em>{storeText("cadourilor.")}</em>
          </h2>
          <p className="gift-calendar-intro">
            {storeText(
              "Salvează datele importante și primește un memento înainte de ziua specială.",
            )}
          </p>
          <div
            className="gift-calendar-channels"
            aria-label={storeText("Canale opționale de notificare")}
          >
            <span>
              <BellRing size={14} aria-hidden="true" />
              {storeText(" În cont")}
            </span>
            <span>
              <Mail size={14} aria-hidden="true" />
              {storeText(" Pe e-mail, dacă alegi")}
            </span>
          </div>
          <Link className="magic-button gift-calendar-cta" to="/cont" search={{ mod: "creare" }}>
            {storeText("Creează contul Magic ")}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        <div
          className="gift-calendar-preview"
          aria-label={storeText("Exemplu de memento din calendar")}
        >
          <div className="gift-calendar-preview-heading">
            <span>
              <CalendarHeart size={16} aria-hidden="true" />
              {storeText(" Un moment care se apropie")}
            </span>
          </div>
          <div className="gift-calendar-reminder">
            <div className="gift-calendar-reminder-icon">
              <Gift size={17} aria-hidden="true" />
            </div>
            <div>
              <small>{storeText("Aniversare · Maria")}</small>
              <p>{storeText("Mai sunt 12 zile până la aniversare.")}</p>
              <strong>{storeText("Ai timp să alegi un dar cu poveste.")}</strong>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
