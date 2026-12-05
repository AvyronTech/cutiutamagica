import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import type { StoryScenePublic } from "@/lib/story-scene";
import { setProductAudioPlaying } from "@/lib/sound";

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
      const { data } = (await response.json()) as { data: StoryScenePublic };
      return data.audio ? [data.audio] : (data.playlist ?? []);
    },
  });
  const tracks = config.data;
  const track = tracks?.[0] ?? null;
  const index = useRef(0);
  const stop = useCallback(() => {
    generation.current++;
    wanted.current = false;
    moving.current = false;
    clearTimeout(timer.current);
    audio.current?.pause();
    setProductAudioPlaying(false);
    setPhase("idle");
    wake.current();
  }, []);
  const playing = () => {
    if (!wanted.current) {
      audio.current?.pause();
      return;
    }
    clearTimeout(timer.current);
    moving.current = true;
    setPhase("playing");
    setProductAudioPlaying(true);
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
    void player.play().catch(() => {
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
    void player.play().catch(() => {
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
      player?.pause();
      setProductAudioPlaying(false);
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
  };
}
