import { Link } from "@tanstack/react-router";
import { BookOpen, Gift, PenLine } from "lucide-react";
import type { ReactNode } from "react";
import cards960 from "@/assets/magic/cards-960.avif";
import cards1920 from "@/assets/magic/cards-1920.avif";
import cards1920Webp from "@/assets/magic/cards-1920.webp";
import cards3840 from "@/assets/magic/cards-3840.avif";
import gifts960 from "@/assets/magic/gifts-960.avif";
import gifts1920 from "@/assets/magic/gifts-1920.avif";
import gifts1920Webp from "@/assets/magic/gifts-1920.webp";
import gifts3840 from "@/assets/magic/gifts-3840.avif";
import library960 from "@/assets/magic/library-960.avif";
import library1920 from "@/assets/magic/library-1920.avif";
import library1920Webp from "@/assets/magic/library-1920.webp";
import library3840 from "@/assets/magic/library-3840.avif";
import { magicCopy } from "../seo";
import type { MagicTool } from "../paths";
import { useMagicLang } from "./useMagicLang";

const art: Record<MagicTool, { sm: string; md: string; lg: string; fallback: string }> = {
  library: { sm: library960, md: library1920, lg: library3840, fallback: library1920Webp },
  gifts: { sm: gifts960, md: gifts1920, lg: gifts3840, fallback: gifts1920Webp },
  cards: { sm: cards960, md: cards1920, lg: cards3840, fallback: cards1920Webp },
};

const tools = [
  { tool: "gifts", to: "/asistent-cadouri", Icon: Gift },
  { tool: "library", to: "/mesaje-si-urari", Icon: BookOpen },
  { tool: "cards", to: "/felicitari-personalizate", Icon: PenLine },
] as const;

export function MagicShell({ tool, children }: { tool: MagicTool; children: ReactNode }) {
  const { lang, tr } = useMagicLang();
  const copy = magicCopy[tool][lang];
  const image = art[tool];
  return (
    <div className={`mgx mgx--${tool}`}>
      <div className="mgx-bg" aria-hidden>
        <picture>
          <source
            type="image/avif"
            srcSet={`${image.sm} 960w, ${image.md} 1920w, ${image.lg} 3840w`}
            sizes="(max-width: 720px) 960px, 100vw"
          />
          <img
            src={image.fallback}
            alt=""
            width={1920}
            height={1080}
            fetchPriority="high"
            decoding="async"
          />
        </picture>
        <div className="mgx-bg__veil" />
      </div>
      <div className="mgx-wrap">
        <nav className="mgx-tools" aria-label="Magic Digital Experiences">
          {tools.map(({ tool: key, to, Icon }) => (
            <Link
              key={key}
              to={to}
              className="mgx-tools__link"
              aria-current={key === tool ? "page" : undefined}
            >
              <Icon aria-hidden />
              <span>{magicCopy[key][lang].nav}</span>
            </Link>
          ))}
        </nav>
        <header className="mgx-hero">
          <p className="mgx-eyebrow">{copy.eyebrow}</p>
          <h1>{copy.h1}</h1>
          <p className="mgx-lead">{copy.lead}</p>
        </header>
        {children}
        <section className="mgx-faq" aria-labelledby={`mgx-faq-${tool}`}>
          <h2 id={`mgx-faq-${tool}`}>{copy.faqTitle}</h2>
          <div className="mgx-faq__list">
            {copy.faq.map(([question, answer]) => (
              <details key={question} className="mgx-glass">
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
          <p className="mgx-privacy">
            {tr(
              "Explorează gratuit, fără cont. Detaliile felicitării sunt transmise magazinului doar dacă o adaugi în coș.",
              "Explore free of charge, without an account. Card details are sent to the shop only when you add a card to your basket.",
            )}
          </p>
        </section>
      </div>
    </div>
  );
}

export function MagicUnavailable() {
  const { tr } = useMagicLang();
  return (
    <section className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="font-display text-3xl">
        {tr("Pagina nu este disponibilă", "This page is not available")}
      </h1>
      <p className="mt-3 text-muted-foreground">
        {tr(
          "Te poți întoarce la colecția de cutiuțe.",
          "You can return to the music box collection.",
        )}
      </p>
      <Link className="magic-button mt-6 inline-flex" to="/produse">
        {tr("Vezi colecția", "See the collection")}
      </Link>
    </section>
  );
}

export function MagicError({ reset }: { reset: () => void }) {
  const { tr } = useMagicLang();
  return (
    <section className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="font-display text-3xl">
        {tr("Ceva nu a mers. Încearcă din nou.", "Something went wrong. Please try again.")}
      </h1>
      <button type="button" className="magic-button mt-6 inline-flex" onClick={reset}>
        {tr("Reîncearcă", "Try again")}
      </button>
    </section>
  );
}
