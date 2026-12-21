import type { ReactNode } from "react";
import styles from "../journal.css?url";
import type { JournalLang, JournalTone } from "../types";
import { JournalFonts } from "./JournalFonts";

export function JournalShell({
  lang,
  tone,
  children,
}: {
  lang: JournalLang;
  tone?: JournalTone;
  children: ReactNode;
}) {
  return (
    <>
      <link rel="stylesheet" href={styles} precedence="journal" />
      <JournalFonts />
      <div className="journal" data-journal lang={lang} data-tone={tone}>
        {children}
      </div>
    </>
  );
}
