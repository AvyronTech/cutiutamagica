import { it, expect } from "vitest";
import { visitClock } from "./cart-visit";
import { cartVisitSchema } from "./cart-session-contracts";
it("counts page entries, not renders, and excludes time spent in the background", () => {
  const clock = visitClock();
  expect(clock.snapshot(0)).toBeNull();
  clock.enter(1000, false, true);
  clock.enter(4600, true, true);
  clock.event("audio_play");
  clock.stop(9200);
  clock.stop(10000);
  expect(clock.snapshot(12900)).toEqual({
    views: 2,
    productViews: 1,
    plays: 1,
    adds: 0,
    seconds: 8,
  });
  clock.show(20000);
  clock.event("add_to_cart");
  clock.stop(23000);
  expect(clock.snapshot(30000)).toMatchObject({ seconds: 11, adds: 1 });
  clock.enter(2000000, false, true);
  expect(clock.snapshot(2001000)).toEqual({
    views: 1,
    productViews: 0,
    plays: 0,
    adds: 0,
    seconds: 1,
  });
});
it("rejects paths, impossible counts and private fields", () => {
  const v = { views: 2, productViews: 1, plays: 0, adds: 1, seconds: 45 };
  for (const extra of [
    { path: "/cont" },
    { email: "test@example.test" },
    { seconds: -1 },
    { productViews: 3 },
  ]) {
    expect(cartVisitSchema.safeParse({ ...v, ...extra }).success).toBe(false);
  }
});
