import {
  AtSign,
  Check,
  Copy,
  Download,
  ExternalLink,
  Facebook,
  Instagram,
  Linkedin,
  Music2,
  Share2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { canShareProduct, nativeProductShare } from "@/lib/native-product-share";
import { journalUi } from "../content";
import { journalSocialShareLinks } from "../logic";
import type { JournalLang } from "../types";

type MediaPlatform = "Instagram" | "TikTok";

export function JournalShare({
  lang,
  title,
  text,
  url,
  image,
}: {
  lang: JournalLang;
  title: string;
  text: string;
  url: string;
  image: string;
}) {
  const ui = journalUi[lang];
  const en = lang === "en";
  const links = journalSocialShareLinks(url, text);
  const [nativeAvailable, setNativeAvailable] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState("");
  const [platform, setPlatform] = useState<MediaPlatform | null>(null);
  const [media, setMedia] = useState<File | null>(null);
  const [copyFallback, setCopyFallback] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    setNativeAvailable(canShareProduct({ title, text, url }));
    return () => window.clearTimeout(timer.current);
  }, [title, text, url]);

  useEffect(() => {
    if (!platform || !navigator.share || !navigator.canShare) return;
    const controller = new AbortController();
    // Only prepare a file once the visitor opens the media sharing options.
    fetch(image, { signal: controller.signal, credentials: "same-origin" })
      .then(async (response) => {
        if (!response.ok) return;
        const blob = await response.blob();
        if (
          controller.signal.aborted ||
          !["image/jpeg", "image/png", "image/webp"].includes(blob.type)
        )
          return;
        const file = new File([blob], image.split("/").pop() || "journal.jpg", { type: blob.type });
        if (navigator.canShare({ files: [file] })) setMedia(file);
      })
      .catch(() => {
        /* The download and copy actions remain available. */
      });
    return () => controller.abort();
  }, [platform, image]);

  function announce(message: string, done = false) {
    window.clearTimeout(timer.current);
    setStatus(message);
    setCopied(done);
    timer.current = window.setTimeout(() => {
      setStatus("");
      setCopied(false);
    }, 4000);
  }

  async function share(withMedia = false) {
    if (sharing) return;
    setSharing(true);
    const result = await nativeProductShare(
      withMedia && media
        ? { title, text: `${text}\n${url}`, files: [media] }
        : { title, text, url },
    );
    setSharing(false);
    if (result === "shared")
      announce(
        en
          ? "The share request was handed to your device."
          : "Cererea de distribuire a fost transmisă dispozitivului.",
      );
    else if (result !== "cancelled") announce(ui.shareFailed);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopyFallback(false);
      announce(ui.copied, true);
    } catch {
      setCopyFallback(true);
      announce(en ? "Select and copy the link below." : "Selectează și copiază linkul de mai jos.");
    }
  }

  function togglePlatform(next: MediaPlatform) {
    setMedia(null);
    setPlatform((current) => (current === next ? null : next));
  }

  return (
    <section className="journal-share" aria-labelledby="journal-share-title">
      <h2 id="journal-share-title">{ui.shareTitle}</h2>
      <div className="journal-share__networks">
        <a
          href={links.facebook}
          target="_blank"
          rel="noopener noreferrer"
          className="journal-share__network"
        >
          <Facebook size={18} aria-hidden />
          Facebook
        </a>
        <button
          type="button"
          className="journal-share__network"
          aria-expanded={platform === "Instagram"}
          aria-controls="journal-share-media"
          onClick={() => togglePlatform("Instagram")}
        >
          <Instagram size={18} aria-hidden />
          Instagram
        </button>
        <a
          href={links.threads}
          target="_blank"
          rel="noopener noreferrer"
          className="journal-share__network"
        >
          <AtSign size={18} aria-hidden />
          Threads
        </a>
        <a
          href={links.linkedin}
          target="_blank"
          rel="noopener noreferrer"
          className="journal-share__network"
        >
          <Linkedin size={18} aria-hidden />
          LinkedIn
        </a>
        <button
          type="button"
          className="journal-share__network"
          aria-expanded={platform === "TikTok"}
          aria-controls="journal-share-media"
          onClick={() => togglePlatform("TikTok")}
        >
          <Music2 size={18} aria-hidden />
          TikTok
        </button>
      </div>
      <div id="journal-share-media" className="journal-share__media" hidden={!platform}>
        {platform && (
          <>
            <h3>{en ? `Share on ${platform}` : `Distribuie pe ${platform}`}</h3>
            <p>
              {en
                ? "Save the article image and copy its link, then open the app to create your post or send it in a message."
                : "Salvează imaginea articolului și copiază linkul, apoi deschide aplicația pentru a crea o postare sau a trimite un mesaj."}
            </p>
            <div className="journal-share__actions">
              <a href={image} download className="journal-share__network">
                <Download size={17} aria-hidden />
                {en ? "Save image" : "Salvează imaginea"}
              </a>
              {media && (
                <button
                  type="button"
                  className="journal-share__network"
                  disabled={sharing}
                  onClick={() => share(true)}
                >
                  <Share2 size={17} aria-hidden />
                  {en ? "Share image via device" : "Distribuie imaginea din dispozitiv"}
                </button>
              )}
              <a
                href={
                  platform === "Instagram"
                    ? "https://www.instagram.com/"
                    : "https://www.tiktok.com/"
                }
                target="_blank"
                rel="noopener noreferrer"
                className="journal-share__network"
              >
                <ExternalLink size={17} aria-hidden />
                {en ? `Open ${platform}` : `Deschide ${platform}`}
              </a>
            </div>
          </>
        )}
      </div>
      <div className="journal-share__actions">
        {nativeAvailable && (
          <button
            type="button"
            onClick={() => share()}
            disabled={sharing}
            className="journal-button"
          >
            <Share2 size={17} aria-hidden />
            <span>{ui.share}</span>
          </button>
        )}
        <button
          type="button"
          onClick={copy}
          className="journal-share__network"
          data-copied={copied}
        >
          {copied ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />}
          <span>{ui.copy}</span>
        </button>
      </div>
      {copyFallback && (
        <input
          className="journal-share__url"
          aria-label={en ? "Article link" : "Linkul articolului"}
          value={url}
          readOnly
          onFocus={(event) => event.target.select()}
        />
      )}
      <p className="journal-share__status" role="status" aria-live="polite">
        {status}
      </p>
    </section>
  );
}
