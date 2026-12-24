import { storeText } from "@/i18n/storefront";
import { trackGrowthEvent } from "@/lib/growth-events";
import { useEffect, useRef, useState } from "react";
import { Music2, Play, Pause, Square } from "lucide-react";
import { useProductExperience, type ProductExperience } from "@/lib/use-product-experience";
import { playStoreAudio, stopStoreAudio } from "@/lib/store-audio";

export function MelodySample({
  slug,
  melody,
  onPlayingChange,
  placement = "inline",
  showTitle = true,
  verifiedAudio,
  modelName,
  trackCatalogPlay = true,
}: {
  slug: string;
  melody: string;
  placement?: "inline" | "card-action" | "photo";
  showTitle?: boolean;
  verifiedAudio?: ProductExperience["audio"];
  modelName?: string;
  trackCatalogPlay?: boolean;
  onPlayingChange?: (playing: boolean) => void;
}) {
  const title = melody;
  const box = useRef<HTMLSpanElement>(null);
  const player = useRef<HTMLAudioElement>(null);
  const [near, setNear] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!box.current || !("IntersectionObserver" in window)) {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
        } else {
          stopStoreAudio(player.current);
        }
      },
      { rootMargin: "160px" },
    );
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  const fetchedAudio = useProductExperience(slug, near && verifiedAudio === undefined).data?.audio;
  const audio = verifiedAudio === undefined ? fetchedAudio : verifiedAudio;
  useEffect(() => {
    const el = player.current;
    const hide = () => {
      if (document.hidden) stopStoreAudio(el);
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      if (el && !el.paused) {
        stopStoreAudio(el);
        onPlayingChange?.(false);
      }
    };
  }, [audio?.url, onPlayingChange]);
  const cardAction = placement === "card-action";
  const photo = placement === "photo";
  const label = storeText(playing ? "Pauză melodie" : "Ascultă Piesa");
  return (
    <span
      ref={box}
      className={photo ? "catalog-photo-player" : cardAction ? "spotlight-card__listen" : undefined}
    >
      {audio ? (
        <button
          type="button"
          className={cardAction ? "spotlight-card__link spotlight-card__play" : "melody-sample"}
          aria-label={
            cardAction
              ? `${label} · ${storeText(title)}${modelName ? ` · ${modelName}` : ""}`
              : `${storeText(playing ? (photo ? "Oprește melodia:" : "Pune pe pauză:") : "Ascultă:")} ${storeText(title)}${modelName ? ` · ${modelName}` : ""}`
          }
          aria-pressed={playing}
          disabled={!audio}
          onClick={() => {
            const el = player.current;
            if (!el) return;
            if (!el.paused) {
              stopStoreAudio(el);
              if (photo) el.currentTime = 0;
              return;
            }
            setFailed(false);
            void playStoreAudio(el).catch((error) => {
              if (error?.name !== "AbortError") setFailed(true);
            });
          }}
        >
          {playing ? photo ? <Square aria-hidden /> : <Pause aria-hidden /> : <Play aria-hidden />}
          {cardAction && (
            <span>
              {label}
              {showTitle && <small title={storeText(title)}>{storeText(title)}</small>}
            </span>
          )}
        </button>
      ) : cardAction ? (
        <span className="spotlight-card__link spotlight-card__play spotlight-card__melody-label">
          <Music2 aria-hidden />
          <span>
            {storeText("Melodia")}
            <small title={storeText(title)}>{storeText(title)}</small>
          </span>
        </span>
      ) : photo ? null : (
        <Music2 aria-hidden />
      )}
      {audio && (
        <audio
          ref={player}
          src={audio.url}
          preload="none"
          onPlaying={() => {
            setPlaying(true);
            onPlayingChange?.(true);
            if (trackCatalogPlay) trackGrowthEvent("audio_play", { productSlug: slug });
          }}
          onPause={() => {
            setPlaying(false);
            onPlayingChange?.(false);
          }}
          onEnded={() => {
            setPlaying(false);
            onPlayingChange?.(false);
          }}
        />
      )}
      {!cardAction && !photo && showTitle && storeText(title)}
      {failed && (
        <small role="status" className={photo ? "catalog-photo-player__error" : undefined}>
          {storeText("Audiția nu a pornit. Încearcă din nou.")}
        </small>
      )}
    </span>
  );
}
