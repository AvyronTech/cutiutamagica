import { describe, expect, it } from "vitest";
import { productsUnderBudget } from "./guide-budget";
import { products } from "@/data/products.fixture";
import { productEncyclopedia } from "@/data/product-encyclopedia";
const product = products[0];
describe("gift guide budgets", () => {
  it("uses current RON prices, excludes the exact boundary and unavailable models", () => {
    const inputs = [
      { ...product, id: "under", price: 149.99 },
      { ...product, id: "exact", price: 150 },
      { ...product, id: "above", price: 170 },
      { ...product, id: "unavailable", price: 99, availability: "out_of_stock" as const },
    ];
    expect(productsUnderBudget(inputs, 150).map((p) => p.id)).toEqual(["under"]);
    expect(productsUnderBudget(inputs, 200).map((p) => p.id)).toEqual(["under", "exact", "above"]);
    expect(inputs[0].price).toBe(149.99);
  });
  it.each([undefined, NaN, Infinity, -1, 0])(
    "does not invent a missing or invalid price %s",
    (price) => {
      expect(productsUnderBudget([{ ...product, price }], 150)).toEqual([]);
    },
  );
});
describe("product encyclopedia", () => {
  it.each(["hp-keeper", "got-winter", "kitten", "halloween", "sunshine"])(
    "has substantial distinct RO and EN chapters for %s",
    (id) => {
      const p = products.find((p) => p.id === id)!;
      const ro = productEncyclopedia(p, false),
        en = productEncyclopedia(p, true);
      for (const chapter of ["image", "melody", "story"] as const) {
        expect(ro[chapter].split(/\s+/).length).toBeGreaterThanOrEqual(40);
        expect(en[chapter].split(/\s+/).length).toBeGreaterThanOrEqual(40);
        expect(ro[chapter]).not.toBe(en[chapter]);
      }
    },
  );
  it("keeps new model fallbacks grounded in catalog copy", () => {
    expect(
      productEncyclopedia({ ...product, id: "new-model", story: "Actual catalog story" }, false)
        .story,
    ).toBe("Actual catalog story");
  });
});
