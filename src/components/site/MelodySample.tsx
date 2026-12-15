import { workshopMelodyTitle } from "@/lib/melody-title";
import { storeText } from "@/i18n/storefront";
import { trackGrowthEvent } from "@/lib/growth-events";
import { useEffect, useRef, useState } from "react";
import { Music2, Play, Pause, Square } from "lucide-react";
import { useProductExperience } from "@/lib/use-product-experience";
import { setProductAudioPlaying } from "@/lib/sound";

export function MelodySample({
  slug,
  melody,
  onPlayingChange,
  placement = "inline",
}: {
  slug: string;
  melody: string;
  placement?: "inline" | "card-action" | "photo";
  onPlayingChange?: (playing: boolean) => void;
}) {
  const title = workshopMelodyTitle(slug, melody);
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
          player.current?.pause();
        }
      },
      { rootMargin: "160px" },
    );
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  const audio = useProductExperience(slug, near).data?.audio;
  useEffect(() => {
    const el = player.current;
    const hide = () => {
      if (document.hidden) el?.pause();
    };
    document.addEventListener("visibilitychange", hide);
    const stop = (event: Event) => {
      if ((event as CustomEvent).detail !== el) el?.pause();
    };
    window.addEventListener("cutiuta:sample", stop);
    return () => {
      window.removeEventListener("cutiuta:sample", stop);
      document.removeEventListener("visibilitychange", hide);
      if (el && !el.paused) {
        el.pause();
        setProductAudioPlaying(false);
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
      {audio || cardAction ? (
        <button
          type="button"
          className={cardAction ? "spotlight-card__link spotlight-card__play" : "melody-sample"}
          aria-label={
            cardAction
              ? `${label} · ${storeText(title)}`
              : `${storeText(playing ? (photo ? "Oprește melodia:" : "Pune pe pauză:") : "Ascultă:")} ${storeText(title)}`
          }
          aria-pressed={playing}
          disabled={!audio}
          onClick={() => {
            const el = player.current;
            if (!el) return;
            if (!el.paused) {
              el.pause();
              if (photo) el.currentTime = 0;
              return;
            }
            window.dispatchEvent(new CustomEvent("cutiuta:sample", { detail: el }));
            setFailed(false);
            void el.play().catch(() => setFailed(true));
          }}
        >
          {playing ? photo ? <Square aria-hidden /> : <Pause aria-hidden /> : <Play aria-hidden />}
          {cardAction && (
            <span>
              {label}
              <small title={storeText(title)}>{storeText(title)}</small>
            </span>
          )}
        </button>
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
            trackGrowthEvent("audio_play", { productSlug: slug });
            setProductAudioPlaying(true);
          }}
          onPause={() => {
            setPlaying(false);
            onPlayingChange?.(false);
            setProductAudioPlaying(false);
          }}
          onEnded={() => {
            setPlaying(false);
            onPlayingChange?.(false);
            setProductAudioPlaying(false);
          }}
        />
      )}
      {!cardAction && !photo && storeText(title)}
      {failed && (
        <small role="status" className={photo ? "catalog-photo-player__error" : undefined}>
          {storeText("Audiția nu a pornit. Încearcă din nou.")}
        </small>
      )}
    </span>
  );
}
