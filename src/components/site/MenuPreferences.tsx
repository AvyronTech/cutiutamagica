import {
  Accessibility,
  Check,
  Contrast,
  Languages,
  Link2,
  Minus,
  Plus,
  RotateCcw,
} from "lucide-react";
import { CurrencyPreference, CurrencyRateNotice } from "./CurrencyPreference";
import { useState } from "react";
import { languagePair } from "@/lib/store-languages";
import { useStorePreferences } from "@/store/store-preferences-context";

export function MenuPreferences({ pathname, ro }: { pathname: string; ro: boolean }) {
  const display = useStorePreferences();
  const [expanded, setExpanded] = useState<"accessibility" | "language" | null>(null);
  if (!display) return null;
  const { preferences: p, update, resetAccessibility } = display;
  const text = ro ? "Mărimea textului" : "Text size";
  return (
    <div className="atelier-menu-settings">
      <div
        className="atelier-menu-preferences"
        role="group"
        aria-label={ro ? "Preferințe de navigare" : "Browsing preferences"}
      >
        <button
          type="button"
          aria-label={ro ? "Accesibilitate" : "Accessibility"}
          aria-expanded={expanded === "accessibility"}
          aria-controls="atelier-menu-options"
          onClick={() => setExpanded(expanded === "accessibility" ? null : "accessibility")}
        >
          <Accessibility size={16} aria-hidden />
          <span>{ro ? "Acces" : "Access"}</span>
        </button>
        <CurrencyPreference english={!ro} />
        <button
          type="button"
          aria-label={ro ? "Limba: română. Schimbă limba" : "Language: English. Change language"}
          aria-expanded={expanded === "language"}
          aria-controls="atelier-menu-options"
          onClick={() => setExpanded(expanded === "language" ? null : "language")}
        >
          <Languages size={15} aria-hidden />
          <span>{ro ? "RO" : "EN"}</span>
        </button>
      </div>
      <CurrencyRateNotice english={!ro} />
      {expanded && (
        <div id="atelier-menu-options" className="atelier-menu-options">
          {expanded === "language" ? (
            <button
              type="button"
              lang={ro ? "en" : "ro"}
              onClick={() => {
                const next = ro ? "en" : "ro";
                try {
                  localStorage.setItem("cutiuta:menu-language", next);
                } catch {
                  /* Optional. */
                }
                const pair = languagePair(pathname);
                const alternate = document.querySelector<HTMLLinkElement>(
                  `link[rel="alternate"][hreflang="${next}"]`,
                );
                const target = alternate ? new URL(alternate.href, location.origin) : null;
                const alternatePath = target?.origin === location.origin ? target.pathname : null;
                location.assign(
                  (pair?.[next] ?? alternatePath ?? (ro ? "/en" : "/")) +
                    location.search +
                    location.hash,
                );
              }}
            >
              {ro ? "EN · English" : "RO · Română"}
            </button>
          ) : (
            <>
              <div className="atelier-menu-text" role="group" aria-label={text}>
                <button
                  type="button"
                  aria-label={ro ? "Micșorează textul" : "Smaller text"}
                  disabled={p.text === 0}
                  onClick={() => update({ text: Math.max(0, p.text - 1) as 0 | 1 | 2 })}
                >
                  <Minus size={13} aria-hidden />A
                </button>
                <span aria-live="polite">{["100%", "112%", "125%"][p.text]}</span>
                <button
                  type="button"
                  aria-label={ro ? "Mărește textul" : "Larger text"}
                  disabled={p.text === 2}
                  onClick={() => update({ text: Math.min(2, p.text + 1) as 0 | 1 | 2 })}
                >
                  A<Plus size={13} aria-hidden />
                </button>
              </div>
              <button
                type="button"
                aria-label={ro ? "Contrast ridicat" : "High contrast"}
                aria-pressed={p.contrast}
                onClick={() => update({ contrast: !p.contrast })}
              >
                <Contrast size={15} aria-hidden />
                {p.contrast && <Check size={11} aria-hidden />}
              </button>
              <button
                type="button"
                aria-label={ro ? "Subliniază linkurile" : "Underline links"}
                aria-pressed={p.links}
                onClick={() => update({ links: !p.links })}
              >
                <Link2 size={15} aria-hidden />
                {p.links && <Check size={11} aria-hidden />}
              </button>
              <button
                type="button"
                aria-label={ro ? "Resetează accesibilitatea" : "Reset accessibility"}
                onClick={resetAccessibility}
              >
                <RotateCcw size={15} aria-hidden />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
