import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { findEditorialArticle } from "@/data/editorial-articles";
import { JOURNAL_ARCHIVE_STORY_SLUG } from "../paths";
import { ArrowDown, ArrowLeft, ArrowRight, BookOpen, Gift, Ruler, Sparkles } from "lucide-react";
import { PreviousPageLink } from "@/components/site/PreviousPageLink";
import { journalUi, journalArticles } from "../content";
import {
  featuredJournalArticle,
  formatJournalDate,
  journalReadingMinutes,
  journalTheme,
  journalThemeArticles,
  latestJournalArticles,
  visibleJournalThemes,
} from "../logic";
import type { JournalLang, JournalArticle } from "../types";
import { JournalCard } from "./JournalCard";
import { JournalArticleLink } from "./JournalLinks";
import { JournalPicture } from "./JournalPicture";
import { JournalShell } from "./JournalShell";

const themeIcons = { povesti: BookOpen, atelier: Ruler, magazin: Gift, colectii: Sparkles };
const Editor = lazy(() => import("@/admin/pages/JournalEditor"));
export function JournalIndexPage({
  lang,
  articles = journalArticles,
  canEdit = false,
}: {
  lang: JournalLang;
  articles?: JournalArticle[];
  canEdit?: boolean;
}) {
  const ui = journalUi[lang];
  const archiveStory = lang === "ro" ? findEditorialArticle(JOURNAL_ARCHIVE_STORY_SLUG) : undefined;
  const [editor, setEditor] = useState(false);
  const router = useRouter();
  const themes = visibleJournalThemes(articles);
  const themeTrack = useRef<HTMLDivElement>(null);
  const [themeScroll, setThemeScroll] = useState({ before: false, after: themes.length > 1 });
  const updateThemeScroll = useCallback(() => {
    const track = themeTrack.current;
    if (!track) return;
    const before = track.scrollLeft > 2;
    const after = track.scrollLeft + track.clientWidth < track.scrollWidth - 2;
    setThemeScroll((current) =>
      current.before === before && current.after === after ? current : { before, after },
    );
  }, []);
  useEffect(() => {
    updateThemeScroll();
    const track = themeTrack.current;
    if (!track || !window.ResizeObserver) return;
    const observer = new ResizeObserver(updateThemeScroll);
    observer.observe(track);
    return () => observer.disconnect();
  }, [themes.length, updateThemeScroll]);
  function scrollThemes(direction: number) {
    const track = themeTrack.current;
    const card = track?.firstElementChild;
    if (!track || !card) return;
    const gap = Number.parseFloat(window.getComputedStyle(track).columnGap) || 0;
    track.scrollBy({
      left: direction * (card.getBoundingClientRect().width + gap),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }
  const featured = featuredJournalArticle(articles);
  const featuredCopy = featured.copy[lang];
  const latest = latestJournalArticles(articles)
    .filter((article) => article.id !== featured.id)
    .slice(0, 3);
  return (
    <JournalShell lang={lang}>
      <section className="journal-hero" aria-labelledby="journal-hero-title">
        <picture className="journal-hero__photo" aria-hidden="true">
          <source
            media="(max-width: 767px)"
            srcSet="/jurnal/editorial-v2/hero-jurnal-v2-mobile.avif"
            type="image/avif"
          />
          <source
            media="(max-width: 767px)"
            srcSet="/jurnal/editorial-v2/hero-jurnal-v2-mobile.webp"
          />
          <source srcSet="/jurnal/editorial-v2/hero-jurnal-v2.avif" type="image/avif" />
          <img
            src="/jurnal/editorial-v2/hero-jurnal-v2.webp"
            width={1672}
            height={941}
            alt=""
            fetchPriority="high"
            decoding="async"
          />
        </picture>
        <div className="journal-hero__back">
          <PreviousPageLink fallbackTo="/" fallbackLabel="Înapoi acasă" />
        </div>
        <div className="journal-hero__copy">
          <h1 id="journal-hero-title">{ui.journal}</h1>
          <p className="journal-hero__text">{ui.heroText}</p>
          <div className="journal-hero__actions">
            <a href="#poveste-recomandata" className="journal-button">
              <span>{ui.heroPrimary}</span>
              <ArrowDown size={17} aria-hidden />
            </a>
          </div>
        </div>
        <nav className="journal-hero__topics" aria-label={ui.themesTitle}>
          {themes.map((theme) => {
            const Icon = themeIcons[theme.id];
            return (
              <a key={theme.id} href={`#tema-${theme.id}`}>
                <Icon size={17} aria-hidden />
                <span>{theme.copy[lang].name}</span>
              </a>
            );
          })}
        </nav>
      </section>

      <div className="journal-index-content">
        {canEdit && (
          <div className="journal-section">
            <button className="journal-button" onClick={() => setEditor((v) => !v)}>
              {lang === "ro"
                ? "Adaugă articol / Administrează Jurnalul"
                : "Add article / Manage Journal"}
            </button>
            {editor && (
              <Suspense fallback={<p>…</p>}>
                <Editor onSaved={() => void router.invalidate()} />
              </Suspense>
            )}
          </div>
        )}
        <section
          id="poveste-recomandata"
          className="journal-section journal-featured"
          aria-labelledby="journal-featured-heading"
        >
          <header className="journal-section__head journal-featured__heading">
            <h2 id="journal-featured-heading">{ui.featured}</h2>
          </header>
          <article className="journal-featured__card" data-tone={featured.tone}>
            <JournalPicture
              image={featured.wide ?? featured.hero}
              alt={featuredCopy.heroAlt}
              sizes="(max-width: 899px) 92vw, 620px"
              aspect="3 / 2"
              className="journal-featured__image"
            />
            <div className="journal-featured__body">
              <p className="journal-kicker">{journalTheme(featured.theme).copy[lang].name}</p>
              <h3 id="journal-featured-title" className="journal-featured__title">
                <JournalArticleLink lang={lang} article={featured} className="journal-card__link">
                  {featuredCopy.title}
                </JournalArticleLink>
              </h3>
              <p className="journal-featured__summary">{featuredCopy.description}</p>
              <p className="journal-meta">
                <time dateTime={featured.published}>
                  {formatJournalDate(featured.published, lang)}
                </time>
                <span aria-hidden>·</span>
                <span>{ui.minutes(journalReadingMinutes(featuredCopy))}</span>
              </p>
              <p className="journal-featured__read" aria-hidden>
                {ui.read} <ArrowRight size={17} />
              </p>
            </div>
          </article>
        </section>

        <section className="journal-section journal-latest" aria-labelledby="journal-latest-title">
          <header className="journal-section__head">
            <h2 id="journal-latest-title">{ui.latestTitle}</h2>
            <p>{ui.latestText}</p>
          </header>
          <div className="journal-latest__grid">
            {latest.map((article) => (
              <JournalCard
                key={article.id}
                lang={lang}
                article={article}
                sizes="(max-width: 699px) 120px, 360px"
              />
            ))}
          </div>
        </section>

        <section
          id="teme"
          className="journal-section journal-themes"
          aria-labelledby="journal-themes-title"
        >
          <header className="journal-section__head">
            <h2 id="journal-themes-title">{ui.themesTitle}</h2>
            <p>{ui.themesText}</p>
          </header>
          <div className="journal-themes__controls">
            <button
              type="button"
              aria-label={lang === "ro" ? "Tema anterioară" : "Previous theme"}
              disabled={!themeScroll.before}
              onClick={() => scrollThemes(-1)}
            >
              <ArrowLeft size={18} aria-hidden />
            </button>
            <button
              type="button"
              aria-label={lang === "ro" ? "Tema următoare" : "Next theme"}
              disabled={!themeScroll.after}
              onClick={() => scrollThemes(1)}
            >
              <ArrowRight size={18} aria-hidden />
            </button>
          </div>
          <div
            className="journal-themes__grid"
            ref={themeTrack}
            onScroll={updateThemeScroll}
            tabIndex={0}
            role="region"
            aria-label={ui.themesTitle}
          >
            {themes.map((theme) => {
              const copy = theme.copy[lang];
              return (
                <section
                  key={theme.id}
                  id={`tema-${theme.id}`}
                  className="journal-theme"
                  aria-labelledby={`tema-${theme.id}-titlu`}
                >
                  <JournalPicture
                    image={theme.image}
                    alt={copy.imageAlt}
                    sizes="(max-width: 767px) 84vw, 420px"
                    aspect="16 / 9"
                    className="journal-theme__image"
                  />
                  <div className="journal-theme__body">
                    <h3 id={`tema-${theme.id}-titlu`}>{copy.name}</h3>
                    <p>{copy.description}</p>
                    <ul>
                      {journalThemeArticles(theme.id, articles).map((article) => (
                        <li key={article.id}>
                          <JournalArticleLink lang={lang} article={article}>
                            <span>{article.copy[lang].title}</span>
                            <ArrowRight size={15} aria-hidden />
                          </JournalArticleLink>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>
              );
            })}
          </div>
        </section>
        {archiveStory && (
          <section
            className="journal-section journal-archive-reading"
            aria-labelledby="journal-archive-reading-title"
          >
            <h2 id="journal-archive-reading-title">Din arhiva editorială</h2>
            <Link to="/articole/$slug" params={{ slug: archiveStory.slug }}>
              {archiveStory.title} <ArrowRight size={16} aria-hidden />
            </Link>
          </section>
        )}
        <aside
          className="journal-section journal-guide-link"
          aria-label={lang === "ro" ? "Ghiduri de cadouri" : "Gift guides"}
        >
          <div>
            <h2>{lang === "ro" ? "Ghiduri de cadouri" : "Gift guides"}</h2>
            <p>
              {lang === "ro"
                ? "Alege o cutiuță după destinatar, buget și preferințe."
                : "Choose a music box by recipient, budget and preferences."}
            </p>
          </div>
          <Link className="journal-guide-link__action" to="/ghid-cadouri-personalizate">
            {lang === "ro" ? "Consultă ghidurile" : "Browse the guides"}{" "}
            <ArrowRight size={16} aria-hidden />
          </Link>
        </aside>
      </div>
    </JournalShell>
  );
}
