import { describe, expect, it } from "vitest";
import { isAvailable } from "@/data/products";
import { products } from "@/data/products.fixture";
import {
  calculateProductDiscountTotals,
  productSavingsBani,
  productSelectionPrice,
} from "@/lib/product-price";

describe("product discounts", () => {
  it("compares the fallback catalog prices with higher reference prices", () => {
    const available = products.filter(isAvailable);

    expect(available).toHaveLength(5);
    expect(available.map(({ id, price, originalPrice }) => ({ id, price, originalPrice }))).toEqual(
      [
        { id: "hp-keeper", price: 149, originalPrice: 189 },
        { id: "got-winter", price: 149, originalPrice: 189 },
        { id: "kitten", price: 129, originalPrice: 159 },
        { id: "halloween", price: 95, originalPrice: 124 },
        { id: "sunshine", price: 129, originalPrice: 149 },
      ],
    );
    expect(available.map(productSavingsBani)).toEqual([4000, 4000, 3000, 2900, 2000]);
  });

  it("calculates product savings without subtracting them twice from the cart total", () => {
    const hp = products.find((product) => product.id === "hp-keeper")!;
    const winter = products.find((product) => product.id === "got-winter")!;

    expect(
      calculateProductDiscountTotals([
        { product: hp, quantity: 2 },
        { product: winter, quantity: 1 },
      ]),
    ).toEqual({
      currentSubtotalBani: 44_700,
      referenceSubtotalBani: 56_700,
      productDiscountBani: 12_000,
    });
  });

  it("normalizes invalid quantities", () => {
    const product = products.find((candidate) => candidate.id === "sunshine")!;
    expect(calculateProductDiscountTotals([{ product, quantity: -2 }])).toEqual({
      currentSubtotalBani: 0,
      referenceSubtotalBani: 0,
      productDiscountBani: 0,
    });
  });

  it("recalculates a selection and its documented savings in both directions", () => {
    const product = { price: 119, originalPrice: 149 };
    const promotion = { minQuantity: 2, unitPrice: 109 };
    expect(productSelectionPrice(product, 1, promotion)).toMatchObject({
      currentBani: 11900,
      savingsBani: 3000,
      volumeSavingsBani: 0,
    });
    expect(productSelectionPrice(product, 2, promotion)).toMatchObject({
      currentBani: 21420,
      referenceBani: 29800,
      savingsBani: 8380,
      volumeSavingsBani: 2380,
    });
    expect(productSelectionPrice(product, 1, promotion).currentBani).toBe(11900);
    expect(productSelectionPrice(product, 5, null)).toMatchObject({
      currentBani: 50575,
      savingsBani: 23925,
    });
  });

  it("never increases a cheaper catalog price or invents a reference reduction", () => {
    expect(
      productSelectionPrice({ price: 89 }, 2, { minQuantity: 2, unitPrice: 109 }),
    ).toMatchObject({ currentBani: 16020, savingsBani: 1780, volumeSavingsBani: 1780 });
    expect(
      productSelectionPrice({ price: 119 }, 2, { minQuantity: 2, unitPrice: 109 }),
    ).toMatchObject({ currentBani: 21420, savingsBani: 2380 });
    expect(productSelectionPrice({ price: 119 }, NaN)).toMatchObject({
      quantity: 1,
      currentBani: 11900,
    });
    expect(
      productSelectionPrice({ price: 119 }, 2, { minQuantity: 2, unitPrice: -1 }).currentBani,
    ).toBe(21420);
  });
});
