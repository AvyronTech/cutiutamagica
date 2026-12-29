import { describe, it, expect } from "vitest";
import {
  magicBundlePrice,
  extraMagicSelections,
  extraMagicTotal,
  fragranceUnits,
  normalizeMagicItems,
  allocateMerchandiseDiscount,
} from "./magic-cart";
import { DEFAULT_CARD } from "@/features/magic/card-render";
import { MAGIC_CARD_ID } from "./magic-card-order";
import { recoverySelectionKey } from "./magic-cart";
import { cartSessionPatchSchema } from "./cart-session-contracts";
describe("Magic Cart authoritative commercial math", () => {
  it.each([1, 2, 3, 4, 5])(
    "prices %i identical boxes without stacking Duo and Trio",
    (quantity) => {
      const result = magicBundlePrice(11900, quantity);
      expect(result.unitBani).toBe(quantity === 1 ? 11900 : quantity === 2 ? 10710 : 10115);
      expect(result.discountBani).toBe((11900 - result.unitBani) * quantity);
      expect(result.percent).toBe(quantity === 1 ? 0 : quantity === 2 ? 10 : 15);
      expect(result.bundleDiscountBani + result.legacyDiscountBani).toBe(result.discountBani);
    },
  );
  it("keeps a better existing promotion and excludes ineligible configurations", () => {
    expect(magicBundlePrice(11900, 3, 7500)).toMatchObject({
      unitBani: 7500,
      bundle: null,
      legacyDiscountBani: 13200,
      bundleDiscountBani: 0,
    });
    expect(magicBundlePrice(11900, 2, 12000).unitBani).toBe(10710);
    expect(magicBundlePrice(11900, 5, 7500, false)).toMatchObject({
      unitBani: 11900,
      discountBani: 0,
    });
  });
  it("normalizes duplicate lines and keeps per-unit scent association", () => {
    expect(
      normalizeMagicItems([
        { productId: "kitten", quantity: 1, fragranceUnits: [0] },
        { productId: "kitten", quantity: 2, fragranceUnits: [1] },
      ]),
    ).toEqual([{ productId: "kitten", quantity: 3, fragranceUnits: [0, 2] }]);
    expect(fragranceUnits([0, 2, 2, 3, -1, "1"], 3)).toEqual([0, 2]);
    expect(fragranceUnits([0, 2], 2)).toEqual([0]);
  });
  it("allocates coupon bani exactly without negative lines", () => {
    for (const lines of [
      [11900],
      [10710, 10710],
      [10115, 10115, 10115],
      [1, 1, 1, 1, 1],
      [0, 1500, 100],
    ])
      for (const amount of [0, 1, 3, 1500, 5000, 100000]) {
        const applied = allocateMerchandiseDiscount(lines, amount);
        expect(applied.reduce((a, b) => a + b, 0)).toBe(
          Math.min(
            lines.reduce((a, b) => a + b, 0),
            amount,
          ),
        );
        expect(applied.every((n, i) => Number.isInteger(n) && n >= 0 && n <= lines[i])).toBe(true);
      }
  });
  it("allows only bounded checkout fields, no financial or card payload", () => {
    const base = { clientId: crypto.randomUUID(), sequence: 1 };
    expect(
      cartSessionPatchSchema.safeParse({ ...base, checkout: { customer: { email: "partial" } } })
        .success,
    ).toBe(true);
    for (const extra of [
      { price: 1 },
      { checkout: { cardNumber: "1234" } },
      { checkout: { customer: { email: "a".repeat(255) } } },
      { cart: [{ productId: "kitten", quantity: 1, fragranceUnits: [1] }] },
      { cart: [{ productId: "kitten", quantity: 1, fragranceUnits: [0, 0] }] },
      { cart: [{ productId: "kitten", quantity: 6 }] },
    ])
      expect(cartSessionPatchSchema.safeParse({ ...base, ...extra }).success).toBe(false);
  });
});

it("preserves extra unit offsets when merging and trims removed units", () => {
  const merged = normalizeMagicItems([
    { productId: "kitten", quantity: 1, extras: [{ id: "studio-wrap", units: [0] }] },
    {
      productId: "kitten",
      quantity: 2,
      extras: [
        { id: "studio-wrap", units: [1] },
        { id: "extra-body", units: [0] },
      ],
    },
  ]);
  expect(merged[0].extras).toEqual([
    { id: "studio-wrap", units: [0, 2] },
    { id: "extra-body", units: [1] },
  ]);
  expect(extraMagicSelections(merged[0].extras, 2)).toEqual([
    { id: "studio-wrap", units: [0] },
    { id: "extra-body", units: [1] },
  ]);
  expect(
    extraMagicTotal(merged, [
      { id: "studio-wrap", name: "Wrap", price: 2000, physical: false, available: true, stock: {} },
      {
        id: "extra-body",
        name: "Body",
        price: 4500,
        physical: true,
        available: true,
        stock: { kitten: 2 },
      },
    ]),
  ).toBe(8500);
});

it("keeps individual greeting card designs when merging lines and dropping removed units", () => {
  const first = { ...DEFAULT_CARD, format: "a6" as const, title: "For you" };
  const second = { ...first, title: "Thank you" };
  const merged = normalizeMagicItems([
    {
      productId: "kitten",
      quantity: 1,
      extras: [{ id: MAGIC_CARD_ID, units: [0], designs: [{ unit: 0, card: first }] }],
    },
    {
      productId: "kitten",
      quantity: 1,
      extras: [{ id: MAGIC_CARD_ID, units: [0], designs: [{ unit: 0, card: second }] }],
    },
  ]);
  expect(merged[0].extras).toEqual([
    {
      id: MAGIC_CARD_ID,
      units: [0, 1],
      designs: [
        { unit: 0, card: first },
        { unit: 1, card: second },
      ],
    },
  ]);
  expect(extraMagicSelections(merged[0].extras, 1)).toEqual([
    { id: MAGIC_CARD_ID, units: [0], designs: [{ unit: 0, card: first }] },
  ]);
  expect(recoverySelectionKey(merged)).not.toBe(
    recoverySelectionKey([
      {
        ...merged[0],
        extras: [
          {
            id: MAGIC_CARD_ID,
            units: [0, 1],
            designs: [
              { unit: 0, card: second },
              { unit: 1, card: first },
            ],
          },
        ],
      },
    ]),
  );
});
it("checks per-model fixed, exact and percent prices without stacking or free units", async () => {
  const { defaultBundles, bundleRule, bundleState, bucharestDay } = await import("./bundle-offers");
  const rule = bundleRule.parse({
    ...defaultBundles[0],
    id: crypto.randomUUID(),
    product: "kitten",
    type: "unit",
    value: 7000,
    start: "2026-03-29",
    end: "2026-03-30",
  });
  expect(bucharestDay(new Date("2026-03-28T22:30:00Z"))).toBe(rule.start);
  expect(bundleState(rule, "2026-03-30")).toBe("Activă");
  expect(bundleState(rule, "2026-03-31")).toBe("Expirată");
  expect(bundleState(rule, "2026-03-28")).toBe("Programată");
  expect(magicBundlePrice(11900, 3, null, true, [...defaultBundles, rule], "kitten").unitBani).toBe(
    7000,
  );
  expect(
    magicBundlePrice(11900, 3, null, true, [...defaultBundles, rule], "sunshine").unitBani,
  ).toBe(10115);
  expect(magicBundlePrice(11900, 3, null, false, [rule], "kitten").unitBani).toBe(11900);
  expect(
    magicBundlePrice(11900, 3, null, true, [{ ...rule, type: "fixed", value: 11900 }], "kitten")
      .unitBani,
  ).toBe(11900);
  expect(bundleRule.safeParse({ ...rule, type: "percent", value: 100 }).success).toBe(false);
});
