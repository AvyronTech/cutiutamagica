import { describe, it, expect } from "vitest";
import {
  recoverySettingsSchema,
  affordableRecoveryBenefit,
  RECOVERY_DELAYS,
} from "./cart-recovery-contracts";
describe("Recovery commercial boundaries", () => {
  it("stays off until explicitly approved, caps retention and free-first volumes", () => {
    const s = recoverySettingsSchema.parse({});
    expect(s.enabled).toBe(false);
    expect(s.incentiveBani).toBe(0);
    expect(s.incentiveCostsVerified).toBe(false);
    expect(s.stages[2].enabled).toBe(false);
    expect(RECOVERY_DELAYS).toEqual([3600, 86400, 259200]);
    for (const patch of [
      { enabled: true },
      { retentionDays: 31 },
      { retentionDays: 3 },
      { dailyLimit: 51 },
      { monthlyLimit: 501 },
    ])
      expect(recoverySettingsSchema.safeParse(patch).success).toBe(false);
  });
  it("will not offer unknown, negative or insufficient contribution margins", () => {
    const config = { costReserveBani: 1500, minimumMarginBani: 3000, minimumMarginPercent: 20 };
    expect(affordableRecoveryBenefit(11900, null, 1000, config)).toBe(false);
    expect(affordableRecoveryBenefit(11900, 11000, 1000, config)).toBe(false);
    expect(affordableRecoveryBenefit(11900, 3000, 1000, config)).toBe(true);
    expect(affordableRecoveryBenefit(11900, 3000, 0, config)).toBe(false);
    expect(affordableRecoveryBenefit(11900, 3000, 11900, config)).toBe(false);
  });
  it("rejects unsafe subjects and unknown template variables without executing code", () => {
    const s = recoverySettingsSchema.parse({});
    s.stages[0].subject = "Hello\r\nBcc: other@example.test";
    expect(recoverySettingsSchema.safeParse(s).success).toBe(false);
    s.stages[0].subject = "Hello";
    s.stages[0].body = "{{customer_address}} must never be exposed in a reminder";
    expect(recoverySettingsSchema.safeParse(s).success).toBe(false);
  });
});
