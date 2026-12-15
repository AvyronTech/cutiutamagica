import { storeText } from "@/i18n/storefront";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BellRing,
  CalendarHeart,
  Gift,
  Mail,
  Pause,
  Play,
  Sparkles,
} from "lucide-react";
import { useInView, useReducedMotion } from "framer-motion";
import { useRef, useState, type CSSProperties } from "react";

const occasions = [
  [
    "Aniversare · Maria",
    "Mai sunt 12 zile până la aniversare.",
    "Ai timp să alegi un dar cu poveste.",
  ],
  ["Zi de naștere", "Se apropie ziua ei.", "Alege o melodie pe care o va recunoaște."],
  ["Ziua cuplului", "Se apropie ziua voastră.", "Dăruiește-i o melodie care vă amintește de voi."],
  ["Onomastică", "Pregătește o urare de ziua numelui.", "Adaugă un gând bun lângă melodie."],
  ["Ziua Mamei", "Se apropie o zi pentru mama.", "Spune-i la ce amintire te întorci cu drag."],
  ["Absolvire", "Mai sunt câteva zile până la absolvire.", "Marchează începutul unui capitol nou."],
  ["Crăciun", "Se apropie seara darurilor.", "Alege din timp melodia pentru cineva drag."],
] as const;

export function GiftCalendarSpotlight() {
  const preview = useRef<HTMLDivElement>(null);
  const inView = useInView(preview, { amount: 0.25 });
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);

  return (
    <section className="gift-calendar" data-world="atelier" aria-labelledby="gift-calendar-title">
      <div className="gift-calendar-shell">
        <div className="gift-calendar-copy">
          <p className="gift-calendar-kicker">
            <Sparkles size={14} aria-hidden="true" />
            {storeText("Momentele tale, păstrate cu grijă")}
            <Sparkles size={14} aria-hidden="true" />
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
            aria-label={storeText("Opțiuni pentru mementouri")}
          >
            <span>
              <BellRing size={14} aria-hidden="true" />
              {storeText(" În cont")}
            </span>
            <span>
              <Mail size={14} aria-hidden="true" />
              {storeText(" Pe e-mail, dacă alegi")}
            </span>
            <span>{storeText("Mesaj sugerat")}</span>
            <span>{storeText("Cutiuța recomandată")}</span>
          </div>
          <Link className="magic-button gift-calendar-cta" to="/cont">
            {storeText("Creează-ți contul")}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        <div
          ref={preview}
          className="gift-calendar-preview"
          aria-label={storeText("Exemplu de memento din calendar")}
        >
          <div className="gift-calendar-preview-heading">
            <span>
              <CalendarHeart size={16} aria-hidden="true" />
              {storeText(" Un moment care se apropie")}
            </span>
            <button
              type="button"
              className="gift-calendar-pause"
              aria-label={storeText(paused ? "Reia exemplele" : "Oprește exemplele")}
              onClick={() => setPaused((value) => !value)}
            >
              {paused ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />}
            </button>
          </div>
          <p className="sr-only">{occasions[0].map((line) => storeText(line)).join(" ")}</p>
          <div
            className="gift-calendar-examples"
            data-running={inView && !paused && !reduced}
            aria-hidden="true"
          >
            {occasions.map(([occasion, reminder, note], index) => (
              <div
                key={occasion}
                className="gift-calendar-reminder"
                style={
                  {
                    "--example-delay": `${index === 0 ? 0 : (index - occasions.length) * 5}s`,
                  } as CSSProperties
                }
              >
                <div className="gift-calendar-reminder-icon">
                  <Gift size={17} aria-hidden="true" />
                </div>
                <div>
                  <small>{storeText(occasion)}</small>
                  <p>{storeText(reminder)}</p>
                  <strong>{storeText(note)}</strong>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
