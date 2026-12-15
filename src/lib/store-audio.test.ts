import { afterEach, describe, expect, it, vi } from "vitest";
import { playStoreAudio, stopStoreAudio } from "./store-audio";
import { setProductAudioPlaying } from "./sound";

vi.mock("./sound", () => ({ setProductAudioPlaying: vi.fn() }));

function player() {
  const events = new EventTarget();
  return Object.assign(events, {
    paused: true,
    async play() {
      this.paused = false;
    },
    pause() {
      if (this.paused) return;
      this.paused = true;
      queueMicrotask(() => events.dispatchEvent(new Event("pause")));
    },
  });
}

describe("storefront audio", () => {
  const background = player();
  const sample = player();
  const backgroundElement = background as unknown as HTMLMediaElement;
  const sampleElement = sample as unknown as HTMLMediaElement;
  afterEach(() => {
    stopStoreAudio(backgroundElement);
    stopStoreAudio(sampleElement);
    vi.clearAllMocks();
  });

  it("pauses music when a sample starts and keeps it paused after the sample", async () => {
    await playStoreAudio(backgroundElement);
    await playStoreAudio(sampleElement);
    expect(background.paused).toBe(true);
    expect(sample.paused).toBe(false);
    expect(setProductAudioPlaying).toHaveBeenLastCalledWith(true);
    stopStoreAudio(sampleElement);
    expect(background.paused).toBe(true);
    expect(setProductAudioPlaying).toHaveBeenLastCalledWith(false);
  });

  it("does not release the current player when an old play promise rejects", async () => {
    let reject!: (reason: unknown) => void;
    const spy = vi.spyOn(background, "play").mockImplementation(
      () =>
        new Promise((_, no) => {
          background.paused = false;
          reject = no;
        }),
    );
    try {
      const first = playStoreAudio(backgroundElement);
      await playStoreAudio(sampleElement);
      reject(new DOMException("Competing sound", "AbortError"));
      await expect(first).rejects.toHaveProperty("name", "AbortError");
      expect(sample.paused).toBe(false);
      expect(setProductAudioPlaying).toHaveBeenLastCalledWith(true);
    } finally {
      spy.mockRestore();
    }
  });
});
