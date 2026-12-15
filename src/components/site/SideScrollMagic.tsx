import { LANDING_CHAPTER } from "@/lib/landing-chapters";
import { storeText, storeFormat } from "@/i18n/storefront";
import { useEffect, useRef, useState } from "react";
import { useReducedMotion, useScroll, motion } from "framer-motion";
import { Link, useRouterState } from "@tanstack/react-router";
import { Home, Info, Music2, PackageOpen, Truck } from "lucide-react";
import { playNotify } from "@/lib/sound";
import { BrandMark } from "./BrandMark";

const chapters = [
  { id: "inceput", label: "Început" },
  { id: "povesti", label: "Povești", number: LANDING_CHAPTER.story },
  { id: "emotii", label: "Emoții", number: LANDING_CHAPTER.emotion },
  { id: "dedicate", label: "Cutiuțe dedicate", number: LANDING_CHAPTER.dedicated },
  { id: "in-curand", label: "În curând", number: LANDING_CHAPTER.upcoming },
  { id: "decide-magia", label: "Decide Magia", number: LANDING_CHAPTER.vote },
  { id: "personalizeaza", label: "Personalizează Cutiuța" },
  { id: "ajutor", label: "Ajutor" },
];

const primaryLinks = [
  { to: "/", label: "Acasă", icon: Home },
  { to: "/produse", label: "Cutiuțe muzicale", icon: PackageOpen },
  { to: "/despre-cutiuta", label: "Despre cutiuță", icon: Info },
  { to: "/livrare", label: "Livrare", icon: Truck },
] as const;

export function SideScrollMagic() {
  const { scrollYProgress } = useScroll();
  const reduced = useReducedMotion();
  const path = useRouterState({ select: (state) => state.location.pathname });
  const [active, setActive] = useState("inceput");
  const jumpFrame = useRef<number | null>(null);

  useEffect(() => {
    const cancelJump = () => {
      if (jumpFrame.current !== null) cancelAnimationFrame(jumpFrame.current);
      jumpFrame.current = null;
    };
    window.addEventListener("wheel", cancelJump, { passive: true });
    window.addEventListener("touchstart", cancelJump, { passive: true });
    return () => {
      cancelJump();
      window.removeEventListener("wheel", cancelJump);
      window.removeEventListener("touchstart", cancelJump);
    };
  }, []);

  useEffect(() => {
    if (path !== "/" && path !== "/en") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActive(entry.target.id);
      },
      { rootMargin: "-15% 0px -50% 0px" },
    );
    for (const chapter of chapters) {
      const element = document.getElementById(chapter.id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, [path]);

  function jump(id: string) {
    const target = document.getElementById(id);
    if (!target) return;
    if (jumpFrame.current !== null) cancelAnimationFrame(jumpFrame.current);
    const destination = Math.max(0, target.getBoundingClientRect().top + window.scrollY);
    const start = window.scrollY;
    const distance = destination - start;
    if (reduced || Math.abs(distance) < 80) {
      window.scrollTo(0, destination);
      return;
    }
    const duration = Math.min(520, 260 + Math.abs(distance) * 0.025);
    const started = performance.now();
    const frame = (now: number) => {
      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      window.scrollTo(0, start + distance * eased);
      if (progress < 1) jumpFrame.current = requestAnimationFrame(frame);
      else jumpFrame.current = null;
    };
    jumpFrame.current = requestAnimationFrame(frame);
  }

  return (
    <nav className="magic-scroll-rail" aria-label={storeText("Navigare rapidă")}>
      <Link
        to="/"
        className="magic-rail-emblem"
        aria-label={storeText("Cutiuța Magică — Acasă")}
        onClick={playNotify}
      >
        <span className="magic-rail-aura" aria-hidden />
        <BrandMark className="magic-rail-box" sizes="(max-width: 640px) 42px, 54px" />
        <Music2 className="magic-rail-note magic-rail-note--one" aria-hidden />
        <span className="magic-rail-note magic-rail-note--two" aria-hidden>
          ♪
        </span>
        <span className="magic-rail-spark magic-rail-spark--one" aria-hidden>
          ✦
        </span>
        <span className="magic-rail-spark magic-rail-spark--two" aria-hidden>
          ·
        </span>
      </Link>

      <div className="magic-rail-links" aria-label={storeText("Pagini principale")}>
        {primaryLinks.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            activeOptions={to === "/" ? { exact: true } : undefined}
            aria-label={storeText(label)}
            title={storeText(label)}
            className="magic-rail-link"
          >
            <span className="rail-tooltip">{storeText(label)}</span>
            <Icon aria-hidden />
          </Link>
        ))}
      </div>

      <div className="magic-rail-progress" role="group" aria-label={storeText("Progres în pagină")}>
        <div className="magic-scroll-line" aria-hidden>
          <motion.div style={{ scaleY: scrollYProgress }} />
        </div>
        {path === "/" || path === "/en" ? (
          chapters.map((chapter) => (
            <button
              type="button"
              key={chapter.id}
              onClick={() => jump(chapter.id)}
              aria-label={storeFormat`Mergi la ${chapter.label}`}
              aria-current={active === chapter.id ? "location" : undefined}
              data-category={chapter.number ? true : undefined}
            >
              <span className="rail-tooltip">{storeText(chapter.label)}</span>
              {chapter.number && <span className="rail-number">{storeText(chapter.number)}</span>}
              <span className="rail-dot" />
            </button>
          ))
        ) : (
          <button
            type="button"
            aria-label={storeText("Înapoi sus")}
            onClick={() => window.scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" })}
          >
            <span className="rail-tooltip">{storeText("Înapoi sus")}</span>
            <span className="rail-dot" />
          </button>
        )}
      </div>
    </nav>
  );
}
