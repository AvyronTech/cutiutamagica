import { expect, it } from "vitest";
import { products } from "@/data/products.fixture";
import { melodyGroups, sameMelodyModels } from "./melody-collection";

it("groups verified titles exactly from the public catalog", () => {
  const kitten = products.find((p) => p.id === "kitten")!;
  const sunshine = products.find((p) => p.id === "sunshine")!;
  const groups = melodyGroups([kitten, sunshine]);
  expect(groups).toHaveLength(1);
  expect(groups[0].title).toBe("You Are My Sunshine");
  expect(groups[0].products.map((p) => p.id)).toEqual(["kitten", "sunshine"]);
  expect(sameMelodyModels(kitten, [kitten, sunshine]).map((p) => p.id)).toEqual(["sunshine"]);
  expect(
    melodyGroups([kitten, { ...sunshine, melody: "You Are My Sunshine (different arrangement)" }]),
  ).toHaveLength(2);
});
