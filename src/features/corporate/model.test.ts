import { describe, expect, it } from "vitest";
import { corporateQuote, corporateRequestSchema } from "./model";
import { languagePair } from "@/lib/store-languages";
import { storefrontMenuKeys } from "@/lib/storefront-navigation";
import { sitemapEntries } from "@/lib/seo-sitemap";
export const exampleRequest = () =>
  ({
    id: crypto.randomUUID(),
    model: "corporate",
    finish: "beige",
    melody: "sunshine",
    quantity: 20,
    frame: { x: 0, y: 0, scale: 1 },
    names: {
      "1": { name: "Ana", lines: ["Mulțumim"] },
      "20": { name: "Mihai", lines: ["Felicitări"] },
    },
    authorizedArtwork: true,
    company: "Compania Demo",
    taxId: "RO123456",
    contact: "Ana Popescu",
    email: "ana@example.test",
    phone: "0740123456",
    town: "Iași",
    county: "Iași",
    address: "Strada Exemplu 10",
    date: "",
    notes: "",
    lang: "ro",
  }) as const;
describe("corporate quote", () => {
  it.each([
    [1, 14900, 0, false],
    [9, 134100, 0, false],
    [10, 149000, 0, true],
    [19, 283100, 0, true],
    [20, 268200, 29800, true],
    [21, 281610, 31290, true],
  ])("uses quantity tiers: %i", (quantity, merchandise, discount, freeShipping) =>
    expect(corporateQuote(quantity)).toMatchObject({ merchandise, discount, freeShipping }),
  );
  it("bounds employee lines and quantity, rejecting out-of-range personalization", () => {
    const valid = exampleRequest();
    expect(corporateRequestSchema.safeParse(valid).success).toBe(true);
    expect(corporateRequestSchema.safeParse({ ...valid, quantity: 19 }).success).toBe(false);
    expect(
      corporateRequestSchema.safeParse({
        ...valid,
        names: { "1": { name: "Ana", lines: Array(6).fill("X") } },
      }).success,
    ).toBe(false);
    expect(corporateRequestSchema.safeParse({ ...valid, quantity: 251 }).success).toBe(false);
  });
  it("lists only canonical bilingual pages and leaves Corporate out of User Menu", () => {
    expect(languagePair("/cadouri-corporate")).toEqual({
      ro: "/cadouri-corporate",
      en: "/en/corporate-gifts",
    });
    expect(storefrontMenuKeys("/")).not.toContain("corporate");
    expect(
      sitemapEntries([])
        .filter((e) => e.path.includes("corporate"))
        .map((e) => e.path),
    ).toEqual(["/cadouri-corporate", "/en/corporate-gifts"]);
  });
});
