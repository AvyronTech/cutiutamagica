import { expect, it } from "vitest";
import { reconcileWorkshopRecovery, formatRecoveryIssue } from "./workshop-recovery";
import { workshopMelodyOptions, type WorkshopCatalog } from "./workshop";
import type { WorkshopDraft } from "./workshop-draft";
const draft: WorkshopDraft = {
  body: "kitten",
  version: 2,
  melody: "kitten",
  inside: "photo",
  outside: null,
  original: null,
  insideCrop: { sourceWidth: 410, sourceHeight: 550, x: 0.75, y: -0.5, zoom: 1, angle: 90 },
  insideBrief: "",
  outsideBrief: "",
  extras: ["studio-wrap"],
  revision: 0,
};
const catalog = {
  bodies: [{ slug: "kitten", version: 3, available: 1 }],
  mechanisms: [{ body: "kitten", slug: "kitten", available: 1, verified: 1 }],
  extras: [{ id: "studio-wrap", status: "active" }],
  designs: [],
  editions: [],
  base: 16900,
} as unknown as WorkshopCatalog;
it("preserves the owned photo, framing, melody, and valid options when profile version changes", () => {
  const result = reconcileWorkshopRecovery({ draft, issues: [] }, catalog);
  expect(result.draft).toMatchObject({ ...draft, version: 3 });
  expect(result.issues).toEqual([
    "Dimensiunile profilului s-au actualizat. Verifică încadrarea fotografiei.",
  ]);
  expect(draft.version).toBe(2);
});
it("explicitly flags an archived extra and unusable melody, without choosing a replacement", () => {
  const result = reconcileWorkshopRecovery(
    { draft, issues: [] },
    { ...catalog, extras: [], mechanisms: [] },
  );
  expect(result.draft).toMatchObject({
    extras: [],
    melody: "",
    inside: draft.inside,
    insideCrop: draft.insideCrop,
  });
  expect(result.issues).toContain("Opțiune indisponibilă: studio-wrap");
  expect(formatRecoveryIssue(result.issues.at(-1)!, true)).toBe(
    "Unavailable option: Premium gift box",
  );
});

it("offers the same tune once, preserving fitted and previously selected components", () => {
  const fitted = {
    slug: "kitten",
    title: "Can’t Help Falling in Love",
    body: "kitten",
    available: 1,
    verified: 1,
  };
  const spare = { ...fitted, slug: "atelier-falling-in-love" };
  const options = [fitted, spare];
  expect(workshopMelodyOptions(options, "kitten")).toEqual([fitted]);
  expect(workshopMelodyOptions(options, "sunshine")).toEqual([spare]);
  expect(workshopMelodyOptions(options, "sunshine", "kitten")).toEqual([fitted]);
  expect(workshopMelodyOptions(options, "kitten", spare.slug)).toEqual([spare]);
  expect(workshopMelodyOptions([fitted, { ...spare, available: 0 }], "sunshine")).toEqual([fitted]);
});
