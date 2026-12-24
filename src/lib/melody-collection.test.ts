import { expect, it } from "vitest";
import { products } from "@/data/products.fixture";
import { melodyGroups, sameMelodyModels } from "./melody-collection";

it("lists the Kitten and Moon chorus separately from the Sunshine model's passage", () => {
  const kitten = products.find((p) => p.id === "kitten")!;
  const sunshine = products.find((p) => p.id === "sunshine")!;
  const catalog = [kitten, sunshine];
  expect(
    melodyGroups(catalog).map(({ title, products }) => [title, products.map((p) => p.id)]),
  ).toEqual([
    ["You Are My Sunshine - Refren", ["kitten"]],
    ["You Are My Sunshine", ["sunshine"]],
  ]);
  expect(sameMelodyModels(kitten, catalog)).toEqual([]);
  expect(sameMelodyModels(sunshine, catalog)).toEqual([]);
});
