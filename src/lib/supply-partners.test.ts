import { it, expect } from "vitest";
import { newPartner, newOffer, newRoute, partnerSchema } from "./supply-partners";
import { visibleInventoryProducts } from "./inventory-workspace";

it("removes the three excluded models from stock views and prioritises available quantities", () => {
  const product = (slug: string, stock: number | null) => ({
    slug,
    stock,
    inventoryTracked: stock !== null,
  });
  const source = [
    product("empty", 0),
    product("hp-always", 12),
    product("unknown", null),
    product("fairy", 13),
    product("kitten", 3),
    product("starwars-dad", 9),
    product("hp-keeper", 5),
  ];
  expect(visibleInventoryProducts(source).map((p) => p.slug)).toEqual([
    "kitten",
    "hp-keeper",
    "empty",
    "unknown",
  ]);
  expect(source).toHaveLength(7);
});
it("validates quantities, costs and contact data before storing partner records", () => {
  const row = newPartner("supplier");
  row.profile.name = "Test";
  const valid = (profile: Record<string, unknown>) =>
    partnerSchema.safeParse({ ...row, profile: { ...row.profile, ...profile } }).success;
  expect(valid({})).toBe(true);
  expect(valid({ name: "   " })).toBe(false);
  expect(valid({ email: "no-at" })).toBe(false);
  expect(valid({ url: "javascript:alert(1)" })).toBe(false);
  expect(valid({ url: "https://abc:abc@example.test" })).toBe(false);
  expect(valid({ url: "https://profile.example.test" })).toBe(true);
  expect(valid({ offers: [{ ...newOffer(), name: "QA", quantity: "0" }] })).toBe(false);
  expect(valid({ routes: [{ ...newRoute(), cost: "-3" }] })).toBe(false);
  expect(valid({ offers: [{ ...newOffer(), name: "QA", price: "1.2,3" }] })).toBe(false);
  expect(valid({ offers: [{ ...newOffer(), name: "QA", price: "3.89", quantity: "50" }] })).toBe(
    true,
  );
});
