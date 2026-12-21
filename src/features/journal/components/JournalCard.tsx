import { ArrowRight } from "lucide-react";
import { journalUi } from "../content";
import { journalReadingMinutes, journalTheme } from "../logic";
import type { JournalArticle, JournalLang } from "../types";
import { JournalArticleLink } from "./JournalLinks";
import { JournalPicture } from "./JournalPicture";

export function JournalCard({
  lang,
  article,
  headingLevel = "h3",
  sizes = "(max-width: 767px) 92vw, (max-width: 1200px) 44vw, 380px",
}: {
  lang: JournalLang;
  article: JournalArticle;
  headingLevel?: "h2" | "h3";
  sizes?: string;
}) {
  const ui = journalUi[lang];
  const copy = article.copy[lang];
  const Heading = headingLevel;
  return (
    <article className="journal-card j-reveal" data-tone={article.tone}>
      <JournalPicture
        image={article.hero}
        alt={copy.heroAlt}
        sizes={sizes}
        aspect="5 / 4"
        className="journal-card__image"
      />
      <div className="journal-card__body">
        <p className="journal-kicker">{journalTheme(article.theme).copy[lang].name}</p>
        <Heading className="journal-card__title">
          <JournalArticleLink lang={lang} article={article} className="journal-card__link">
            {copy.title}
          </JournalArticleLink>
        </Heading>
        <p className="journal-card__summary">{copy.summary}</p>
        <p className="journal-card__more" aria-hidden>
          <span>{ui.read}</span>
          <span className="journal-card__dot">·</span>
          <span>{ui.minutes(journalReadingMinutes(copy))}</span>
          <ArrowRight size={16} />
        </p>
      </div>
    </article>
  );
}
