import { useEffect, useRef, useState } from "react";
import type { LandingMusicTrack } from "@/lib/landing-music";
import { setSoundEnabled } from "@/lib/sound";
import { playStoreAudio, stopStoreAudio } from "@/lib/store-audio";
import { analyticsAllowed, subscribeConsent } from "@/lib/cookie-consent";
import { trackGrowthEvent } from "@/lib/growth-events";

function measureListening(player: HTMLAudioElement, trackId: string, signal: AbortSignal) {
  const landingPath = window.location.pathname === "/en" ? "/en" : "/";
  let started = false,
    startedAt: number | null = null,
    seconds = 0;
  function suspend() {
    if (startedAt !== null) seconds += (performance.now() - startedAt) / 1000;
    startedAt = null;
  }
  function finish() {
    suspend();
    if (started && seconds > 0)
      trackGrowthEvent("landing_music_listen", {
        productSlug: trackId,
        landingPath,
        value: Math.min(3600, seconds),
        beacon: true,
      });
    started = false;
    seconds = 0;
  }
  player.addEventListener(
    "playing",
    () => {
      if (!analyticsAllowed()) return;
      if (!started) {
        started = true;
        trackGrowthEvent("landing_music_start", {
          productSlug: trackId,
          landingPath,
          beacon: true,
        });
      }
      startedAt ??= performance.now();
    },
    { signal },
  );
  player.addEventListener("waiting", suspend, { signal });
  for (const event of ["pause", "ended", "error"])
    player.addEventListener(event, finish, { signal });
  window.addEventListener("pagehide", finish, { signal });
  const unsubscribe = subscribeConsent(() => {
    if (!analyticsAllowed()) finish();
  });
  signal.addEventListener(
    "abort",
    () => {
      finish();
      unsubscribe();
    },
    { once: true },
  );
}

export type LandingMusicControl = {
  title: string;
  playing: boolean;
  showFloating: boolean;
  failed: boolean;
  toggle: () => void;
};

export function useLandingMusic(track: LandingMusicTrack | null): LandingMusicControl | null {
  const trackId = track?.id;
  const audio = useRef<HTMLAudioElement>(null);
  const eventScope = useRef<AbortController>(null);
  const [started, setStarted] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setStarted(null);
    setPlaying(false);
    setFailed(false);
    setScrolled(false);
    return () => {
      eventScope.current?.abort();
      stopStoreAudio(audio.current);
      audio.current = null;
    };
  }, [trackId]);

  useEffect(() => {
    if (!trackId || started !== trackId) return;
    const hero = document.getElementById("inceput");
    if (!hero) return;
    const observer = new IntersectionObserver(([entry]) => setScrolled(!entry.isIntersecting));
    observer.observe(hero);
    const hide = () => {
      if (document.hidden) stopStoreAudio(audio.current);
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", hide);
    };
  }, [trackId, started]);

  if (!track) return null;
  const toggle = () => {
    let player = audio.current;
    if (!player) {
      player = new Audio();
      player.loop = true;
      player.preload = "none";
      const scope = new AbortController();
      eventScope.current = scope;
      const options = { signal: scope.signal };
      player.addEventListener(
        "playing",
        () => {
          setStarted(track.id);
          setPlaying(true);
        },
        options,
      );
      player.addEventListener("pause", () => setPlaying(false), options);
      player.addEventListener(
        "error",
        () => {
          setPlaying(false);
          setFailed(true);
        },
        options,
      );
      player.src = track.url;
      measureListening(player, track.id, scope.signal);
      audio.current = player;
    }
    if (!player.paused) {
      stopStoreAudio(player);
      setSoundEnabled(false);
      return;
    }
    if (player.error) player.load();
    setFailed(false);
    setSoundEnabled(true);
    void playStoreAudio(player).catch((error) => {
      if (
        eventScope.current?.signal.aborted ||
        audio.current !== player ||
        error?.name === "AbortError"
      )
        return;
      setPlaying(false);
      setFailed(true);
    });
  };
  return {
    title: track.title,
    playing: audio.current !== null && playing,
    showFloating: started === track.id && scrolled,
    failed,
    toggle,
  };
}
