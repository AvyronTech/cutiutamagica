import { describe, it, expect } from "vitest";
import { recommendedDelivery } from "./delivery-recommendation";
describe("real shipping recommendation", () => {
  const now = Date.now(),
    offer = (price: number, extra = {}) => ({
      price,
      expiresAt: new Date(now + 60000).toISOString(),
      ...extra,
    });
  it("selects the cheapest valid quote without changing the source order", () => {
    const offers = [offer(32), offer(19), offer(25)];
    expect(recommendedDelivery(offers, now)?.price).toBe(19);
    expect(offers[0].price).toBe(32);
  });
  it("rejects expired, negative and invalid quotes", () => {
    expect(
      recommendedDelivery(
        [offer(-1), offer(NaN), offer(1, { expiresAt: new Date(now - 1).toISOString() })],
        now,
      ),
    ).toBeNull();
  });
  it("allows actual free shipping and prefers a live quote at equal price", () => {
    const live = offer(0),
      fallback = offer(0, { fixedFallback: true });
    expect(recommendedDelivery([fallback, live], now)).toBe(live);
  });
  it("uses the lower carrier rate when the customer pays zero for both quotes", () => {
    const cheaper = offer(0, { rate: 18, estimate: "2026-12-19" });
    const dearer = offer(0, { rate: 25, estimate: "2026-12-18" });
    expect(recommendedDelivery([dearer, cheaper], now)).toBe(cheaper);
  });
});
