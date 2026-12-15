import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import type { StoryScenePublic } from "@/lib/story-scene";
import { playStoreAudio, stopStoreAudio } from "@/lib/store-audio";
import { trackGrowthEvent } from "@/lib/growth-events";

export function useStoryPlayback() {
  const audio = useRef<HTMLAudioElement>(null);
  const visibleStage = useRef<HTMLDivElement>(null);
  const moving = useRef(false);
  const wake = useRef<() => void>(() => {});
  const wanted = useRef(false);
  const generation = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [phase, setPhase] = useState<"idle" | "loading" | "playing">("idle");
  const [error, setError] = useState("");
  const config = useQuery({
    queryKey: ["story-scene"],
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      const response = await fetch("/api/v1/story/scene", { signal });
      if (!response.ok) throw Error("Selecția audio nu este disponibilă.");
      return ((await response.json()) as { data: StoryScenePublic }).data;
    },
  });
  const tracks = config.data?.audio ? [config.data.audio] : (config.data?.playlist ?? []);
  const track = tracks?.[0] ?? null;
  const index = useRef(0);
  const counted = useRef(false);
  const stop = useCallback(() => {
    generation.current++;
    wanted.current = false;
    moving.current = false;
    clearTimeout(timer.current);
    stopStoreAudio(audio.current);
    setPhase("idle");
    wake.current();
  }, []);
  const playing = () => {
    if (!wanted.current) {
      stopStoreAudio(audio.current);
      return;
    }
    clearTimeout(timer.current);
    if (!counted.current) {
      counted.current = true;
      trackGrowthEvent("audio_play");
    }
    moving.current = true;
    setPhase("playing");
    wake.current();
  };
  const failed = () => {
    stop();
    setError("Melodia nu a putut porni. Apasă din nou pentru a reîncerca.");
  };
  const waiting = () => {
    if (!wanted.current) return;
    moving.current = false;
    setPhase("loading");
    clearTimeout(timer.current);
    timer.current = setTimeout(failed, 15_000);
  };
  const toggle = () => {
    if (wanted.current) {
      stop();
      return;
    }
    wanted.current = true;
    counted.current = false;
    const attempt = ++generation.current;
    setError("");
    if (!track || !audio.current) {
      stop();
      return;
    }
    const player = audio.current;
    index.current = 0;
    if (player.getAttribute("src") !== track.url) player.src = track.url;
    else if (player.error) player.load();
    player.currentTime = 0;
    waiting();
    void playStoreAudio(player).catch(() => {
      if (wanted.current && generation.current === attempt) failed();
    });
  };
  const next = () => {
    const player = audio.current;
    const nextTrack = tracks?.[index.current + 1];
    if (!wanted.current || !player || !nextTrack) {
      stop();
      return;
    }
    index.current++;
    const attempt = generation.current;
    player.src = nextTrack.url;
    waiting();
    void playStoreAudio(player).catch(() => {
      if (wanted.current && generation.current === attempt) failed();
    });
  };
  useEffect(() => {
    const player = audio.current;
    const stage = visibleStage.current;
    const hide = () => {
      if (document.hidden) stop();
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) stop();
    });
    if (stage) observer.observe(stage);
    document.addEventListener("visibilitychange", hide);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", hide);
      wanted.current = false;
      moving.current = false;
      clearTimeout(timer.current);
      stopStoreAudio(player);
    };
  }, [stop]);
  useEffect(() => {
    stop();
    setError("");
  }, [track?.url, stop]);
  return {
    audio,
    visibleStage,
    moving,
    wake,
    track,
    phase,
    error,
    toggle,
    next,
    stop,
    playing,
    waiting,
    failed,
    scene3dEnabled: config.data?.scene3dEnabled !== false,
    sceneSettingsLoading: config.isPending && config.fetchStatus === "fetching",
  };
}
