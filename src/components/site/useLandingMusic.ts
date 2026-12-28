import { useEffect, useRef, useState } from "react";
import type { LandingMusicTrack } from "@/lib/landing-music";
import { setSoundEnabled } from "@/lib/sound";
import { createLandingPlaylist } from "@/lib/landing-playlist";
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

export function useLandingMusic(tracks: LandingMusicTrack[] | null): LandingMusicControl | null {
  const identity = tracks?.map((track) => track.id).join(",") || "";
  const controller = useRef<ReturnType<typeof createLandingPlaylist> | null>(null);
  const [index, setIndex] = useState(0);
  const [started, setStarted] = useState(false);
  const [status, setStatus] = useState<"paused" | "failed" | "playing">("paused");
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    setIndex(0);
    setStarted(false);
    setStatus("paused");
    setScrolled(false);
    const hide = () => {
      if (document.hidden) controller.current?.pause();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      controller.current?.dispose();
      controller.current = null;
    };
  }, [identity]);

  useEffect(() => {
    if (!started) return;
    const hero = document.getElementById("inceput");
    if (!hero) return;
    const observer = new IntersectionObserver(([entry]) => setScrolled(!entry.isIntersecting));
    observer.observe(hero);
    return () => observer.disconnect();
  }, [started, identity]);

  if (!tracks?.length) return null;
  return {
    title: (tracks[index] ?? tracks[0]).title,
    playing: status === "playing",
    showFloating: started && scrolled,
    failed: status === "failed",
    toggle() {
      controller.current ??= createLandingPlaylist(
        new Audio(),
        tracks,
        (next, state) => {
          setIndex(next);
          setStatus(state);
          if (state === "playing") setStarted(true);
        },
        measureListening,
      );
      setSoundEnabled(controller.current.toggle());
    },
  };
}
