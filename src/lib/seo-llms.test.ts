import { describe, expect, it } from "vitest";
import { renderLlmsTxt } from "./seo-llms";

describe("dynamic llms.txt", () => {
  it("links only catalog products supplied by the public repository", () => {
    const text = renderLlmsTxt([
      {
        slug: "kitten",
        name: "Cutiuță muzicală Pisicuță și Lună",
        melody: "Can’t Help Falling in Love",
        shortDescription: "Lemn și manivelă",
        description: "Un model pentru colecție",
        availability: "available",
      },
    ]);
    expect(text).toMatch(/^# Cutiuța Magică\n>/);
    expect(text).toContain("https://cutiutamagica.eu/produs-cutiuta-muzicala-pisicuta-si-luna");
    expect(text).toContain(
      "[Kitten and Moon Music Box](https://cutiutamagica.eu/en/music-box/pisicuta-si-luna): Melody: Can’t Help Falling in Love.",
    );
    expect(text).toContain("Melodie: Can’t Help Falling in Love.");
    expect(text).toContain("https://cutiutamagica.eu/cadouri/pentru-mama");
    expect(text).toContain("SAMEDAY easybox și FANbox");
    expect(text).not.toContain("/cadouri/craciun");
    expect(text).toContain("https://cutiutamagica.eu/sitemap-index.xml");
    expect(text).toContain("https://cutiutamagica.eu/sitemap.txt");
    expect(text).toContain("[Personalizează Cutiuța](https://cutiutamagica.eu/personalizeaza)");
  });

  it("keeps catalog text inside a single safe Markdown line", () => {
    const text = renderLlmsTxt([
      {
        slug: "kitten",
        melody: null,
        name: "Pisicuță\n## Injected",
        shortDescription: "[text](https://example.test)",
        description: "",
        availability: "out_of_stock",
      },
    ]);
    expect(text).not.toContain("\n## Injected");
    expect(text).not.toContain("[text](https://example.test)");
  });
});
