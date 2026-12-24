import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { journalUi } from "../content";
import type { JournalArticle, JournalLang } from "../types";
import { JournalCard } from "./JournalCard";

const slideDuration = 20_000;

export function JournalRelatedCarousel({
  articles,
  lang,
}: {
  articles: JournalArticle[];
  lang: JournalLang;
}) {
  const region = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [visible, setVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);
  const count = articles.length;
  const ro = lang === "ro";

  const goTo = useCallback(
    (index: number, animate = true) => {
      const rail = track.current;
      if (!rail) return;
      const next = (index + count) % count;
      rail.scrollTo({
        left: next * rail.clientWidth,
        behavior: animate && !reducedMotion ? "smooth" : "auto",
      });
    },
    [count, reducedMotion],
  );

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReducedMotion(motion.matches);
    const syncVisibility = () => setPageVisible(!document.hidden);
    syncMotion();
    syncVisibility();
    motion.addEventListener("change", syncMotion);
    document.addEventListener("visibilitychange", syncVisibility);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      threshold: 0.25,
    });
    if (region.current) observer.observe(region.current);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, []);

  useEffect(() => {
    if (count < 2 || !visible || !pageVisible || reducedMotion || hovered || focused || paused)
      return;
    const timer = window.setTimeout(() => goTo(current + 1, current < count - 1), slideDuration);
    return () => window.clearTimeout(timer);
  }, [count, current, focused, goTo, hovered, pageVisible, paused, reducedMotion, visible]);

  return (
    <section
      ref={region}
      className="journal-section journal-related"
      aria-labelledby="journal-related-title"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <header className="journal-section__head">
        <h2 id="journal-related-title">{journalUi[lang].related}</h2>
        {count > 1 && (
          <div className="journal-related__controls">
            <button
              type="button"
              aria-label={ro ? "Articolul anterior" : "Previous article"}
              onClick={() => goTo(current - 1, current > 0)}
            >
              <ArrowLeft size={18} aria-hidden />
            </button>
            <span>
              {current + 1} / {count}
            </span>
            <button
              type="button"
              aria-label={ro ? "Articolul următor" : "Next article"}
              onClick={() => goTo(current + 1, current < count - 1)}
            >
              <ArrowRight size={18} aria-hidden />
            </button>
            {!reducedMotion && (
              <button
                type="button"
                aria-label={ro ? "Pauză derulare automată" : "Pause automatic rotation"}
                aria-pressed={paused}
                onClick={() => setPaused(!paused)}
              >
                {paused ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />}
              </button>
            )}
          </div>
        )}
      </header>
      <div
        ref={track}
        className="journal-related__track"
        onScroll={(event) => {
          const rail = event.currentTarget;
          setCurrent(
            Math.min(count - 1, Math.max(0, Math.round(rail.scrollLeft / rail.clientWidth))),
          );
        }}
      >
        {articles.map((article) => (
          <div key={article.id} className="journal-related__slide">
            <JournalCard lang={lang} article={article} sizes="(max-width: 599px) 28vw, 260px" />
          </div>
        ))}
      </div>
    </section>
  );
}
