import { Check, Copy, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { canShareProduct, nativeProductShare } from "@/lib/native-product-share";
import { journalUi } from "../content";
import { journalShareUrl } from "../logic";
import type { JournalLang } from "../types";

export function JournalShare({
  lang,
  title,
  text,
}: {
  lang: JournalLang;
  title: string;
  text: string;
}) {
  const ui = journalUi[lang];
  const [nativeAvailable, setNativeAvailable] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState("");
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    setNativeAvailable(canShareProduct({ title, text, url: journalShareUrl(window.location) }));
    return () => window.clearTimeout(timer.current);
  }, [title, text]);

  function announce(message: string, done = false) {
    window.clearTimeout(timer.current);
    setStatus(message);
    setCopied(done);
    timer.current = window.setTimeout(() => {
      setStatus("");
      setCopied(false);
    }, 4000);
  }

  async function share() {
    if (sharing) return;
    setSharing(true);
    // Distribuirea nativă pornește direct din gestul utilizatorului, fără alte cereri.
    const result = await nativeProductShare({
      title,
      text,
      url: journalShareUrl(window.location),
    });
    setSharing(false);
    if (result === "shared") announce(ui.shared);
    else if (result !== "cancelled") announce(ui.shareFailed);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(journalShareUrl(window.location));
      announce(ui.copied, true);
    } catch {
      announce(ui.copyFailed);
    }
  }

  return (
    <section className="journal-share" aria-labelledby="journal-share-title">
      <h2 id="journal-share-title">{ui.shareTitle}</h2>
      <div className="journal-share__actions">
        {nativeAvailable && (
          <button type="button" onClick={share} disabled={sharing} className="journal-button">
            <Share2 size={17} aria-hidden />
            <span>{ui.share}</span>
          </button>
        )}
        <button
          type="button"
          onClick={copy}
          className="journal-button journal-button--quiet"
          data-copied={copied}
        >
          {copied ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />}
          <span>{ui.copy}</span>
        </button>
      </div>
      <p className="journal-share__status" role="status" aria-live="polite">
        {status}
      </p>
    </section>
  );
}
