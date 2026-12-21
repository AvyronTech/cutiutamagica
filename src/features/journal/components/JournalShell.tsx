import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/site/BrandMark";
import styles from "../journal.css?url";
import { journalUi } from "../content";
import type { JournalLang, JournalTone } from "../types";
import { JournalFonts } from "./JournalFonts";

function JournalHomeLink({
  lang,
  className,
  children,
}: {
  lang: JournalLang;
  className?: string;
  children: ReactNode;
}) {
  return lang === "ro" ? (
    <Link to="/jurnal" className={className}>
      {children}
    </Link>
  ) : (
    <Link to="/en/journal" className={className}>
      {children}
    </Link>
  );
}

/** Antet editorial compact; subsolul este asigurat de componenta comună a magazinului. */
export function JournalShell({
  lang,
  alternateHref,
  tone,
  children,
}: {
  lang: JournalLang;
  /** Aceeași pagină în cealaltă limbă. */
  alternateHref: string;
  tone?: JournalTone;
  children: ReactNode;
}) {
  const ui = journalUi[lang];
  const other = lang === "ro" ? "en" : "ro";
  return (
    <>
      <link rel="stylesheet" href={styles} precedence="journal" />
      <JournalFonts />
      <div className="journal" data-journal lang={lang} data-tone={tone}>
        <header className="journal-bar">
          <div className="journal-bar__inner">
            <JournalHomeLink lang={lang} className="journal-bar__brand">
              <BrandMark className="journal-bar__mark" sizes="40px" priority />
              <span className="journal-bar__names">
                <span className="journal-bar__journal">{ui.journal}</span>
                <span className="journal-bar__store">{ui.brand}</span>
              </span>
            </JournalHomeLink>
            <nav className="journal-bar__nav" aria-label={ui.journal}>
              <Link to="/" className="journal-bar__shop">
                <ArrowLeft size={15} aria-hidden />
                <span>{ui.shop}</span>
              </Link>
              {/* Schimbarea limbii reîncarcă documentul, ca în meniul magazinului. */}
              <a
                href={alternateHref}
                hrefLang={other}
                lang={other}
                className="journal-bar__lang"
                aria-label={ui.switchLabel}
              >
                {ui.switchTo}
              </a>
            </nav>
          </div>
        </header>
        {children}
      </div>
    </>
  );
}
