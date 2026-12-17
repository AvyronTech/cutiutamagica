import { describe, expect, it } from "vitest";
import { parseSamedayTracking } from "./sameday";

function history(statusLabel: string, changes: Record<string, unknown> = {}) {
  return {
    expeditionSummary: {
      awbNumber: "AWB123",
      delivered: false,
      canceled: false,
      cashOnDelivery: 200.99,
      ...changes,
    },
    expeditionStatus: { statusId: 1, statusLabel, statusDate: "2026-12-17T17:00:00+0200" },
    expeditionHistory: [],
  };
}

describe("SAMEDAY official status history", () => {
  it("keeps shipping-fee payment and declared COD separate from delivery", () => {
    expect(
      parseSamedayTracking(history("Am înregistrat plata pentru serviciul de livrare."), "AWB123"),
    ).toMatchObject({ status: "label_created", expectedCodBani: 20099, deliveredAt: null });
  });
  it("records explicit refusal, expired locker pickup and physical return separately", () => {
    expect(
      parseSamedayTracking(history("Coletul a fost refuzat la livrare."), "AWB123"),
    ).toMatchObject({ status: "exception", failureReason: "refused" });
    expect(
      parseSamedayTracking(
        history("Termenul de păstrare a coletului în punctul de ridicare a expirat."),
        "AWB123",
      ),
    ).toMatchObject({ status: "exception", failureReason: "uncollected" });
    expect(
      parseSamedayTracking(history("Ți-am returnat coletul cu succes."), "AWB123"),
    ).toMatchObject({ status: "returned" });
  });
  it("requires matching AWB, explicit delivered flag and real timestamp", () => {
    expect(() => parseSamedayTracking(history("AWB Emis"), "WRONG-AWB")).toThrow();
    expect(() =>
      parseSamedayTracking(
        history("Coletul a fost livrat cu succes.", { delivered: true }),
        "AWB123",
      ),
    ).toThrow();
    expect(() =>
      parseSamedayTracking(
        history("Rambursul a fost plătit, dar livrarea nu a fost finalizată."),
        "AWB123",
      ),
    ).toThrow(/nerecunoscut/);
    expect(
      parseSamedayTracking(
        history("Coletul a fost livrat cu succes.", {
          delivered: true,
          deliveredAt: "2026-12-17T18:00:00+0200",
        }),
        "AWB123",
      ),
    ).toMatchObject({ status: "delivered", deliveredAt: "2026-12-17T16:00:00.000Z" });
  });
});
