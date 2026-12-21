import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { productPublicSlug } from "@/lib/product-url";
import type { JournalArticle, JournalCta, JournalLang } from "../types";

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

/** Destinațiile CTA sunt pagini existente; pe /en routerul magazinului le servește în engleză. */
export function JournalCtaLink({ cta, ...rest }: { cta: JournalCta } & LinkBits) {
  if (cta.kind === "product")
    return (
      <Link
        to="/produs-cutiuta-muzicala-{$slug}"
        params={{ slug: productPublicSlug(cta.productId) }}
        {...rest}
      />
    );
  if (cta.kind === "workshop") return <Link to="/personalizeaza" {...rest} />;
  return <Link to="/livrare" {...rest} />;
}
