import { describe, it, expect } from "vitest";
import { orderTrackingToken, verifyOrderTrackingToken } from "./services/order-tracking";
describe("scoped guest tracking capabilities", () => {
  const now = Date.now(),
    order = {
      id: crypto.randomUUID(),
      public_token: crypto.randomUUID(),
      placed_at: new Date(now).toISOString(),
    };
  it("is deterministic for delivery retries and verifies only the right order and key", async () => {
    const token = (await orderTrackingToken("test-secret", order))!;
    expect(await orderTrackingToken("test-secret", order)).toBe(token);
    expect(await verifyOrderTrackingToken("test-secret", order, token, now)).toBe(true);
    expect(token).not.toContain(order.public_token);
    expect(await verifyOrderTrackingToken("another-secret", order, token, now)).toBe(false);
    expect(
      await verifyOrderTrackingToken(
        "test-secret",
        { ...order, public_token: crypto.randomUUID() },
        token,
        now,
      ),
    ).toBe(false);
  });
  it("expires and cannot accept a forged payment or recovery capability", async () => {
    const token = (await orderTrackingToken("test-secret", order))!;
    expect(await verifyOrderTrackingToken("test-secret", order, token, now + 180 * 86400000)).toBe(
      false,
    );
    expect(await verifyOrderTrackingToken("test-secret", order, order.public_token, now)).toBe(
      false,
    );
    expect(
      await verifyOrderTrackingToken("test-secret", order, token.slice(0, -1) + "x", now),
    ).toBe(false);
  });
});
