import { trackGrowthEvent } from "@/lib/growth-events";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { JournalArticle, JournalLang } from "../types";

type LinkBits = { className?: string; children: ReactNode; "aria-label"?: string };

export function JournalIndexLink({ lang, ...rest }: { lang: JournalLang } & LinkBits) {
  return lang === "ro" ? <Link to="/jurnal" {...rest} /> : <Link to="/en/journal" {...rest} />;
}

export function JournalArticleLink({
  lang,
  article,
  ...rest
}: { lang: JournalLang; article: JournalArticle } & LinkBits) {
  const slug = article.copy[lang].slug;
  return lang === "ro" ? (
    <Link to="/jurnal/$slug" params={{ slug }} {...rest} />
  ) : (
    <Link to="/en/journal/$slug" params={{ slug }} {...rest} />
  );
}

/** The resolved href already uses the article language and has been validated. */
export function JournalCtaLink({ href, ...rest }: { href: string } & LinkBits) {
  return <Link to={href} href={href} onClick={() => trackGrowthEvent("journal_cta")} {...rest} />;
}
