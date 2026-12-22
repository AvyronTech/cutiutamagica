import { describe, expect, it } from "vitest";
import { scenePixelRatio, visualEffectsTier } from "./visual-performance";

describe("adaptive visual effects", () => {
  it("keeps the complete visual experience on capable devices", () => {
    expect(visualEffectsTier({ deviceMemory: 8, hardwareConcurrency: 8 })).toBe("full");
  });

  it("simplifies continuous motion on modest devices", () => {
    expect(visualEffectsTier({ deviceMemory: 4, hardwareConcurrency: 8 })).toBe("balanced");
    expect(visualEffectsTier({ hardwareConcurrency: 4 })).toBe("balanced");
    expect(visualEffectsTier({ compactTouch: true, hardwareConcurrency: 8 })).toBe("balanced");
    expect(visualEffectsTier({ compactTouch: true, deviceMemory: 8, hardwareConcurrency: 8 })).toBe(
      "full",
    );
  });

  it("keeps scenes readable without decorative motion when resources are constrained", () => {
    expect(visualEffectsTier({ hardwareConcurrency: 2 })).toBe("minimal");
    expect(visualEffectsTier({ effectiveType: "3g" })).toBe("balanced");
    expect(visualEffectsTier({ saveData: true })).toBe("minimal");
    expect(visualEffectsTier({ effectiveType: "2g" })).toBe("minimal");
    expect(visualEffectsTier({ deviceMemory: 2 })).toBe("minimal");
    expect(visualEffectsTier({ reducedMotion: true })).toBe("minimal");
  });
});

it("keeps high-resolution render buffers within the selected pixel budget", () => {
  expect(scenePixelRatio(390, 400, 3, 2, 1_800_000)).toBe(2);
  expect(scenePixelRatio(900, 750, 2, 2, 3_000_000)).toBe(2);
  const ratio = scenePixelRatio(2560, 1440, 2, 2.5, 6_000_000);
  expect(ratio * ratio * 2560 * 1440).toBeCloseTo(6_000_000);
});
