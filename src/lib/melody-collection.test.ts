import { expect, it } from "vitest";
import { products } from "@/data/products.fixture";
import { melodyGroups, sameMelodyModels } from "./melody-collection";

it("groups the current recordings by melody and keeps the separate Sunshine model", () => {
  const kitten = products.find((p) => p.id === "kitten")!;
  const sunshine = products.find((p) => p.id === "sunshine")!;
  const fallingInLove = { ...kitten, id: "falling-in-love" };
  const catalog = [kitten, fallingInLove, sunshine];
  expect(
    melodyGroups(catalog).map(({ title, products }) => [title, products.map((p) => p.id)]),
  ).toEqual([
    ["Can’t Help Falling in Love", ["kitten", "falling-in-love"]],
    ["You Are My Sunshine", ["sunshine"]],
  ]);
  expect(sameMelodyModels(kitten, catalog)).toEqual([fallingInLove]);
  expect(sameMelodyModels(sunshine, catalog)).toEqual([]);
});
