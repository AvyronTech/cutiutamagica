import { expect, it } from "vitest";
import { products } from "@/data/products";
import { melodyGroups, sameMelodyModels } from "./melody-collection";

it("groups verified titles exactly and leaves replaced chapter-04 entries out", () => {
  const kitten = products.find((p) => p.id === "kitten")!;
  const sunshine = products.find((p) => p.id === "sunshine")!;
  const old = products.filter((p) => ["lotr-rings", "pirates"].includes(p.id));
  const groups = melodyGroups([kitten, sunshine, ...old]);
  expect(groups).toHaveLength(1);
  expect(groups[0].title).toBe("You Are My Sunshine");
  expect(groups[0].products.map((p) => p.id)).toEqual(["kitten", "sunshine"]);
  expect(sameMelodyModels(kitten, [kitten, sunshine, ...old]).map((p) => p.id)).toEqual([
    "sunshine",
  ]);
  expect(
    melodyGroups([kitten, { ...sunshine, melody: "You Are My Sunshine (different arrangement)" }]),
  ).toHaveLength(2);
});
