import { storeText } from "@/i18n/storefront";
import { Link } from "@tanstack/react-router";
import { Check, ChevronDown, ShieldCheck, SlidersHorizontal, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  CONSENT_OPEN_EVENT,
  readConsent,
  saveConsent,
  subscribeConsent,
  type ConsentChoice,
} from "@/lib/cookie-consent";

export function CookieConsent({ english = false }: { english?: boolean }) {
  const [visible, setVisible] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [experience, setExperience] = useState(false);
  const returnFocus = useRef<HTMLElement | null>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    setVisible(!readConsent());
    const open = () => {
      const choice = readConsent();
      returnFocus.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setExperience(choice?.experience ?? false);
      setSettingsOpen(true);
      setVisible(true);
    };
    window.addEventListener(CONSENT_OPEN_EVENT, open);
    const unsubscribe = subscribeConsent(() => setVisible(!readConsent()));
    return () => {
      window.removeEventListener(CONSENT_OPEN_EVENT, open);
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (visible && settingsOpen && returnFocus.current) title.current?.focus();
  }, [visible, settingsOpen]);

  function closeSettings() {
    setSettingsOpen(false);
    setVisible(!readConsent());
    returnFocus.current?.focus();
    returnFocus.current = null;
  }

  if (!visible) return null;

  const choose = (choice: Omit<ConsentChoice, "savedAt">) => {
    saveConsent(choice);
    closeSettings();
  };

  return (
    <aside
      className="cookie-story"
      aria-labelledby="cookie-story-title"
      onKeyDown={(event) => {
        if (event.key === "Escape" && settingsOpen) {
          event.stopPropagation();
          closeSettings();
        }
      }}
    >
      <div className="cookie-story__mark" aria-hidden>
        <Sparkles />
      </div>
      <div className="cookie-story__copy">
        <p>{storeText(english ? "Your choice" : "Alegerea ta")}</p>
        <h2 id="cookie-story-title" ref={title} tabIndex={-1}>
          {storeText(english ? "Your cookie preferences" : "Cookie-uri, pe scurt.")}
        </h2>
        <span>
          {storeText(
            english
              ? "We use essential storage for the cart, sign-in and your choice. Optional statistics include a summary of page views, interactions and visible time linked to your cart. You can change your choice from the footer."
              : "Stocarea necesară păstrează coșul, conectarea și alegerea ta. Statisticile opționale includ un rezumat al paginilor vizualizate, interacțiunilor și timpului cu fila vizibilă, asociat coșului. Poți reveni oricând la setări din subsol.",
          )}
        </span>

        {settingsOpen && (
          <div className="cookie-story__settings" id="cookie-story-settings">
            <div>
              <span>
                <ShieldCheck aria-hidden /> {storeText(english ? "Essential" : "Esențiale")}
              </span>
              <small>{storeText(english ? "Always on" : "Mereu active")}</small>
            </div>
            <label>
              <span>
                {storeText(
                  english ? "Usage statistics (optional)" : "Statistici de utilizare (opțional)",
                )}
              </span>
              <input
                type="checkbox"
                checked={experience}
                onChange={(event) => setExperience(event.target.checked)}
              />
            </label>
          </div>
        )}

        <div className="cookie-story__actions">
          <button
            type="button"
            className="cookie-story__accept"
            onClick={() => choose({ necessary: true, experience: true, marketing: false })}
          >
            <Check aria-hidden /> {storeText(english ? "Accept all" : "Acceptă toate")}
          </button>
          <button
            type="button"
            className="cookie-story__necessary"
            onClick={() => choose({ necessary: true, experience: false, marketing: false })}
          >
            {storeText(english ? "Essential only" : "Doar necesare")}
          </button>
          <button
            type="button"
            className="cookie-story__preferences"
            aria-expanded={settingsOpen}
            aria-controls={settingsOpen ? "cookie-story-settings" : undefined}
            onClick={(event) => {
              if (settingsOpen) {
                closeSettings();
              } else {
                returnFocus.current = event.currentTarget;
                setExperience(readConsent()?.experience ?? false);
                setSettingsOpen(true);
              }
            }}
          >
            <SlidersHorizontal aria-hidden />
            {storeText(
              settingsOpen
                ? english
                  ? "Close settings"
                  : "Închide setările"
                : english
                  ? "Settings"
                  : "Setări",
            )}
            <ChevronDown aria-hidden />
          </button>
          {settingsOpen && (
            <button
              type="button"
              className="cookie-story__save"
              onClick={() => choose({ necessary: true, experience, marketing: false })}
            >
              {storeText(english ? "Save preferences" : "Salvează alegerea")}
            </button>
          )}
        </div>
        <Link to="/politica-de-confidentialitate">
          {storeText(english ? "Read our privacy policy (RO)" : "Cum avem grijă de date")}
        </Link>
      </div>
    </aside>
  );
}
