import { describe, it, expect } from "vitest";
import { productExtraProperties } from "./product-extra-schema";
import { recoverySelectionKey, type ExtraMagicOption } from "./magic-cart";
const extras: ExtraMagicOption[] = [
  {
    id: "studio-wrap",
    name: "Ambalaj Cutie Premium",
    price: 2000,
    available: true,
    physical: false,
    stock: {},
  },
  {
    id: "extra-body",
    name: "Cutiuță din lemn fără mecanism",
    price: 4500,
    available: true,
    physical: true,
    stock: { kitten: 0, sunshine: 2 },
  },
  {
    id: "extra-priority",
    name: "Procesare Prioritară în atelier",
    price: 2500,
    available: true,
    physical: false,
    stock: {},
    bodies: ["kitten"],
  },
];
describe("truthful optional product metadata", () => {
  it("publishes only active compatible options with actual physical stock", () => {
    expect(productExtraProperties("kitten", true, true, extras).map((p) => p.value)).toEqual([
      "15 RON",
      "20 RON",
      "25 RON",
    ]);
    expect(productExtraProperties("sunshine", true, false, extras).map((p) => p.value)).toEqual([
      "20 RON",
      "45 RON",
    ]);
    expect(productExtraProperties("kitten", false, true, extras)).toEqual([]);
  });
  it("keeps recovery benefits attached to the exact per-unit choices", () => {
    const simple = [{ productId: "kitten", quantity: 2 }];
    expect(recoverySelectionKey(simple)).toBe(JSON.stringify([["kitten", 2]]));
    const selected = [{ ...simple[0], extras: [{ id: "studio-wrap" as const, units: [1] }] }];
    expect(recoverySelectionKey(selected)).not.toBe(recoverySelectionKey(simple));
    expect(recoverySelectionKey(selected)).not.toBe(
      recoverySelectionKey([{ ...simple[0], extras: [{ id: "studio-wrap", units: [0] }] }]),
    );
  });
});
