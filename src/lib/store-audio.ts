import { setProductAudioPlaying } from "./sound";

let active: { element: HTMLMediaElement; events: AbortController } | undefined;

export function stopStoreAudio(element: HTMLMediaElement | null | undefined) {
  if (!element) return;
  if (active?.element === element) {
    active.events.abort();
    active = undefined;
    setProductAudioPlaying(false);
  }
  element.pause();
}

/** One foreground melody for the storefront. Interrupted tracks stay paused. */
export async function playStoreAudio(element: HTMLMediaElement): Promise<void> {
  if (active?.element !== element) {
    stopStoreAudio(active?.element);
    const events = new AbortController();
    const release = (event: Event) => {
      if (active?.element !== element || (event.type !== "error" && !element.paused)) return;
      events.abort();
      active = undefined;
      setProductAudioPlaying(false);
    };
    for (const event of ["pause", "ended", "error"])
      element.addEventListener(event, release, { signal: events.signal });
    active = { element, events };
    setProductAudioPlaying(true);
  }
  const attempt = active;
  try {
    await element.play();
  } catch (error) {
    if (active === attempt) stopStoreAudio(element);
    throw error;
  }
}
