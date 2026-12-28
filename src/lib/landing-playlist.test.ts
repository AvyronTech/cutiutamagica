import { describe, expect, it, vi, afterEach } from "vitest";
import { createLandingPlaylist } from "./landing-playlist";
import { playStoreAudio, stopStoreAudio } from "./store-audio";

class Player extends EventTarget {
  paused = true;
  ended = false;
  error = false;
  src = "";
  loop = true;
  play = vi.fn(async () => {
    this.paused = false;
    this.ended = false;
    this.dispatchEvent(new Event("playing"));
  });
  pause() {
    if (!this.paused) {
      this.paused = true;
      this.dispatchEvent(new Event("pause"));
    }
  }
  finish() {
    this.ended = true;
    this.pause();
    this.dispatchEvent(new Event("ended"));
  }
  removeAttribute() {
    this.src = "";
  }
  load() {}
  element() {
    return this as unknown as HTMLAudioElement;
  }
}
function setup() {
  vi.stubGlobal("document", { hidden: false });
  const player = new Player();
  const report = vi.fn();
  const measure = vi.fn();
  const playlist = createLandingPlaylist(
    player.element(),
    ["one", "two", "three"].map((id) => ({ id, title: id, url: "/" + id, duration: 20 })),
    report,
    measure,
  );
  return { player, playlist, report, measure };
}
afterEach(() => vi.unstubAllGlobals());
describe("landing music", () => {
  it("only starts on request, advances once per track and rotates listening scopes", () => {
    const { player, playlist, measure, report } = setup();
    expect(player.play).not.toHaveBeenCalled();
    expect(player.loop).toBe(false);
    playlist.toggle();
    for (const id of ["one", "two", "three"]) {
      expect(player.src).toBe("/" + id);
      expect(measure).toHaveBeenLastCalledWith(player, id, expect.any(AbortSignal));
      const signal = measure.mock.lastCall![2];
      player.finish();
      expect(signal.aborted).toBe(true);
    }
    expect(player.src).toBe("/one");
    expect(report).toHaveBeenLastCalledWith(0, "playing");
    expect(player.play).toHaveBeenCalledTimes(4);
    playlist.dispose();
    player.finish();
    expect(player.play).toHaveBeenCalledTimes(4);
  });
  it("respects pauses, hidden tabs and product previews", async () => {
    const { player, playlist } = setup();
    playlist.toggle();
    playlist.toggle();
    expect(player.paused).toBe(true);
    playlist.toggle();
    const product = new Player();
    await playStoreAudio(product.element());
    expect(player.paused).toBe(true);
    player.finish();
    expect(player.play).toHaveBeenCalledTimes(2);
    stopStoreAudio(product.element());
    playlist.toggle();
    vi.stubGlobal("document", { hidden: true });
    player.finish();
    expect(player.play).toHaveBeenCalledTimes(3);
    playlist.dispose();
  });
  it("skips missing tracks but terminates when all are missing", () => {
    const { player, playlist, report } = setup();
    player.play.mockImplementation(async () => {});
    playlist.toggle();
    for (let i = 0; i < 5; i++) player.dispatchEvent(new Event("error"));
    expect(player.play).toHaveBeenCalledTimes(3);
    expect(report).toHaveBeenLastCalledWith(2, "failed");
    playlist.dispose();
  });
});
