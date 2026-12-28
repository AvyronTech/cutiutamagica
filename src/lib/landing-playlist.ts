import type { LandingMusicTrack } from "./landing-music";
import { playStoreAudio, stopStoreAudio } from "./store-audio";

// Reuse the element unlocked by the visitor's gesture, including on mobile.
export function createLandingPlaylist(
  player: HTMLAudioElement,
  tracks: readonly LandingMusicTrack[],
  report: (index: number, status: "playing" | "paused" | "failed") => void,
  measure: (element: HTMLAudioElement, id: string, signal: AbortSignal) => void,
) {
  let index = 0;
  let scope: AbortController;
  let attempts = 0;
  let requested = false;
  player.loop = false;
  player.preload = "none";
  function start() {
    const current = scope;
    requested = true;
    void playStoreAudio(player).catch((error) => {
      if (current.signal.aborted || error?.name === "AbortError" || !requested) return;
      if (player.error) return; // the media error listener handles a missing recording
      requested = false;
      report(index, "failed");
    });
  }
  function advance() {
    if (!requested || document.hidden) {
      requested = false;
      report(index, "paused");
      return;
    }
    select((index + 1) % tracks.length);
    start();
  }
  function select(next: number) {
    scope?.abort();
    scope = new AbortController();
    index = next;
    const options = { signal: scope.signal };
    measure(player, tracks[index].id, scope.signal);
    player.addEventListener(
      "playing",
      () => {
        attempts = 0;
        report(index, "playing");
      },
      options,
    );
    player.addEventListener(
      "pause",
      () => {
        if (!player.paused || player.ended || player.error) return;
        requested = false;
        report(index, "paused");
      },
      options,
    );
    player.addEventListener("ended", advance, options);
    player.addEventListener(
      "error",
      () => {
        if (!requested) return;
        if (++attempts < tracks.length) {
          advance();
          return;
        }
        requested = false;
        report(index, "failed");
      },
      options,
    );
    player.src = tracks[index].url;
  }
  function pause() {
    requested = false;
    stopStoreAudio(player);
    report(index, "paused");
  }
  select(0);
  return {
    toggle() {
      if (requested && !player.paused) {
        pause();
        return false;
      }
      attempts = 0;
      if (player.error || player.ended) select(player.ended ? (index + 1) % tracks.length : index);
      start();
      return true;
    },
    pause,
    dispose() {
      requested = false;
      scope.abort();
      stopStoreAudio(player);
      player.removeAttribute("src");
      player.load();
    },
  };
}
