import { afterEach, expect, it, vi } from "vitest";
import { journalCtaCopy, journalCtaHref, journalCtaProblem } from "./cta";
import * as languages from "@/lib/store-languages";
import { journalDraftSchema } from "./editorial-contracts";

// A real translation can become unavailable independently of the stored service ID.
afterEach(() => vi.restoreAllMocks());

it("uses existing bilingual service routes and refuses an absent English translation", () => {
  const cta = { kind: "service", serviceId: "corporate" } as const;
  expect(journalCtaHref(cta, "ro", [])).toBe("/cadouri-corporate");
  expect(journalCtaHref(cta, "en", [])).toBe("/en/corporate-gifts");
  expect(journalCtaProblem(cta, [])).toBeNull();
  expect(journalCtaHref({ kind: "workshop" }, "en", [])).toBe("/en/personalised-music-box");
  expect(journalCtaHref({ kind: "delivery" }, "ro", [])).toBe("/livrare");
  vi.spyOn(languages, "languagePair").mockReturnValue(null);
  expect(journalCtaHref(cta, "ro", [])).toBe("/cadouri-corporate");
  expect(journalCtaHref(cta, "en", [])).toBeNull();
  expect(journalCtaProblem(cta, [])).toMatch(/engleză/);
});

it("retains neutral bilingual CTA copy for a temporarily unavailable product", () => {
  const copy = { eyebrow: "Now", title: "Buy now", text: "Immediately available", label: "Buy" };
  expect(journalCtaCopy(copy, "ro", false)).toBe(copy);
  expect(journalCtaCopy(copy, "ro", true).label).toBe("Vezi modelul");
  expect(journalCtaCopy(copy, "en", true).label).toBe("View the model");
  expect(journalCtaProblem({ kind: "product", productId: "" }, [])).toBeTruthy();
  expect(journalCtaProblem({ kind: "service", serviceId: "/admin" }, [])).toBeTruthy();
  const ctaSchema = journalDraftSchema.shape.cta;
  expect(ctaSchema.safeParse({ kind: "product", productId: "" }).success).toBe(true);
  expect(ctaSchema.safeParse({ kind: "service", serviceId: "" }).success).toBe(true);
});
