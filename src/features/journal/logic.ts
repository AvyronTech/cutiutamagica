import { JOURNAL_FEATURED_ID, journalArticles, journalThemes } from "./content";
import type {
  JournalArticle,
  JournalBlock,
  JournalCopy,
  JournalLang,
  JournalTheme,
  JournalThemeId,
} from "./types";

export const JOURNAL_LANGS: readonly JournalLang[] = ["ro", "en"];
export const JOURNAL_INDEX_PATH: Record<JournalLang, string> = {
  ro: "/jurnal",
  en: "/en/journal",
};
export const JOURNAL_WORDS_PER_MINUTE = 200;
export const JOURNAL_MAX_RELATED = 2;

export function otherJournalLang(lang: JournalLang): JournalLang {
  return lang === "ro" ? "en" : "ro";
}

export function journalArticlePath(article: JournalArticle, lang: JournalLang): string {
  return `${JOURNAL_INDEX_PATH[lang]}/${article.copy[lang].slug}`;
}

export function findJournalArticle(
  lang: JournalLang,
  slug: string,
  articles = journalArticles,
): JournalArticle | undefined {
  return articles.find((article) => article.copy[lang].slug === slug);
}

export function journalArticleById(
  id: string,
  articles = journalArticles,
): JournalArticle | undefined {
  return articles.find((article) => article.id === id);
}

/** Cele mai noi întâi; la aceeași dată decide ordinea editorială. */
export function latestJournalArticles(articles = journalArticles): JournalArticle[] {
  return [...articles].sort((a, b) => b.published.localeCompare(a.published) || a.order - b.order);
}

export function featuredJournalArticle(articles = journalArticles): JournalArticle {
  return journalArticleById(JOURNAL_FEATURED_ID, articles) ?? latestJournalArticles(articles)[0];
}

export function journalThemeArticles(
  theme: JournalThemeId,
  articles = journalArticles,
): JournalArticle[] {
  return latestJournalArticles(articles).filter((article) => article.theme === theme);
}

/** O temă fără articole nu se afișează ca activă. */
export function visibleJournalThemes(articles = journalArticles): JournalTheme[] {
  return journalThemes.filter((theme) => journalThemeArticles(theme.id, articles).length > 0);
}

export function journalTheme(id: JournalThemeId): JournalTheme {
  const theme = journalThemes.find((entry) => entry.id === id);
  if (!theme) throw new Error(`Temă necunoscută: ${id}`);
  return theme;
}

/** Poveștile de model, pentru coloana „Explorează după model”. */
export function journalModelStories(): JournalArticle[] {
  return latestJournalArticles().filter(
    (article) => article.theme === "povesti" && article.productId,
  );
}

/** Cel mult două articole înrudite, fără articolul curent și fără duplicate. */
export function relatedJournalArticles(
  article: JournalArticle,
  articles = journalArticles,
): JournalArticle[] {
  const picked: JournalArticle[] = [];
  const add = (candidate: JournalArticle | undefined) => {
    if (!candidate || candidate.id === article.id || picked.includes(candidate)) return;
    if (picked.length < JOURNAL_MAX_RELATED) picked.push(candidate);
  };
  article.related.forEach((id) => add(journalArticleById(id, articles)));
  journalThemeArticles(article.theme, articles).forEach(add);
  if (picked.length < JOURNAL_MAX_RELATED) latestJournalArticles(articles).forEach(add);
  return picked;
}

function blockText(block: JournalBlock): string {
  switch (block.type) {
    case "h2":
    case "p":
    case "note":
      return block.text;
    case "list":
      return block.items.join(" ");
    case "figure":
      return block.caption;
    case "facts":
      return block.items.map((item) => `${item.label} ${item.value}`).join(" ");
    case "size":
      return block.caption;
  }
}

export function journalWordCount(copy: Pick<JournalCopy, "intro" | "body">): number {
  const text = [copy.intro, ...copy.body.map(blockText)].join(" ");
  return text.split(/\s+/).filter(Boolean).length;
}

/** Timpul de lectură se calculează din text, rotunjit în sus, minimum un minut. */
export function journalReadingMinutes(copy: Pick<JournalCopy, "intro" | "body">): number {
  return Math.max(1, Math.ceil(journalWordCount(copy) / JOURNAL_WORDS_PER_MINUTE));
}

export function journalHeadings(copy: JournalCopy): { id: string; text: string }[] {
  return copy.body.flatMap((block) =>
    block.type === "h2" ? [{ id: block.id, text: block.text }] : [],
  );
}

export function formatJournalDate(iso: string, lang: JournalLang): string {
  return new Intl.DateTimeFormat(lang === "ro" ? "ro-RO" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T12:00:00Z`));
}

/** Adresa curentă, fără parametri și fără ancoră: niciun tracking nu pleacă odată cu linkul. */
export function journalShareUrl(location: Pick<Location, "origin" | "pathname">): string {
  return location.origin + location.pathname;
}

/** Share the article's canonical URL; never propagate navigation parameters. */
export function journalSocialShareLinks(url: string, text: string) {
  const canonical = journalShareUrl(new URL(url));
  return {
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(canonical)}`,
    threads: `https://www.threads.com/intent/post?text=${encodeURIComponent(`${text}\n${canonical}`)}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(canonical)}`,
  };
}
