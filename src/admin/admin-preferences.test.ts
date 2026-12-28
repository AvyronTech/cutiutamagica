import { expect, it } from "vitest";
import { parsePreferences } from "./admin-preferences";

it("display preferences recover from invalid storage without retaining other fields", () => {
  const defaults = { days: 30, recent: 6, menu: "standard", notifications: 30, sound: false };
  for (const raw of [null, "{", "null", "[]"])
    expect(parsePreferences(raw, null)).toEqual(defaults);
  expect(
    parsePreferences(
      JSON.stringify({ days: 90, recent: 4, menu: "active", notifications: 0, other: "ignored" }),
      "on",
    ),
  ).toEqual({ ...defaults, days: 90, recent: 4, menu: "active", sound: true });
});
