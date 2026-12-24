import { useEffect, useRef, useState } from "react";
import { Play, Pause } from "lucide-react";
import { useProductExperience } from "@/lib/use-product-experience";
import { playStoreAudio, stopStoreAudio } from "@/lib/store-audio";
import { trackGrowthEvent } from "@/lib/growth-events";
import { storeText } from "@/i18n/storefront";
export function GiftAudio({ slug, en, melody }: { slug: string; en: boolean; melody?: string }) {
  const { data, isLoading } = useProductExperience(slug);
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false),
    [error, setError] = useState(false);
  const audio = data?.audio;
  useEffect(() => {
    const element = ref.current;
    return () => stopStoreAudio(element);
  }, [audio?.url]);
  return (
    <div className="gift-audio">
      {audio && (
        <audio
          ref={ref}
          src={audio.url}
          preload="none"
          onPlay={() => {
            setPlaying(true);
            setError(false);
            trackGrowthEvent("audio_play", { productSlug: slug });
          }}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onError={() => {
            setPlaying(false);
            setError(true);
          }}
          onTimeUpdate={(event) => {
            if (event.currentTarget.currentTime >= Math.min(audio.duration_seconds ?? 15, 15))
              stopStoreAudio(event.currentTarget);
          }}
        />
      )}
      <button
        type="button"
        disabled={!audio}
        aria-pressed={playing}
        onClick={() => {
          const player = ref.current;
          if (!player) return;
          if (!player.paused) {
            stopStoreAudio(player);
            return;
          }
          if (player.ended || player.currentTime >= Math.min(audio?.duration_seconds ?? 15, 15))
            player.currentTime = 0;
          setError(false);
          void playStoreAudio(player).catch((error: unknown) => {
            if (error instanceof DOMException && error.name === "AbortError") return;
            setError(true);
          });
        }}
      >
        <span>{playing ? <Pause size={15} /> : <Play size={15} />}</span>
        {playing ? (en ? "Pause" : "Pauză") : en ? "Listen" : "Ascultă piesa"}
      </button>
      <small>
        {storeText(audio?.display_name || melody) ||
          (isLoading ? "…" : en ? "Music box melody" : "Melodia cutiuței")}
      </small>
      {error && (
        <small role="alert">
          {en ? "Unable to play. Try again." : "Audiția nu a pornit. Încearcă din nou."}
        </small>
      )}
    </div>
  );
}
