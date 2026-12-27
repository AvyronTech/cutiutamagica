import { describe, expect, it } from "vitest";
import { publicCanonicalRedirect, isParameterizedSearchPage } from "./seo-url-integrity";
describe("SEO canonical variants", () => {
  it("normalizes known paths and preserves the exact indexed route", () => {
    expect(publicCanonicalRedirect("/PRODUSE/")).toBe("/produse");
    expect(publicCanonicalRedirect("/en/MUSIC-BOXES/")).toBe("/en/music-boxes");
    expect(publicCanonicalRedirect("/produs-cutiuta-muzicala-HP-KEEPER")).toBe(
      "/produs-cutiuta-muzicala-harry-potter-hedwig",
    );
    expect(publicCanonicalRedirect("/produse")).toBeNull();
  });
  it("maps the incomplete English collection path to its existing catalog", () => {
    expect(publicCanonicalRedirect("/en/music-box/")).toBe("/en/music-boxes");
    expect(publicCanonicalRedirect("/en/music-box")).toBe("/en/music-boxes");
    expect(publicCanonicalRedirect("/EN/MUSIC-BOX/")).toBe("/en/music-boxes");
    expect(publicCanonicalRedirect("/en/music-box/pisicuta-si-luna")).toBeNull();
    expect(publicCanonicalRedirect("/en/music-box/nonexistent-model")).toBeNull();
    expect(publicCanonicalRedirect("/produs-cutiuta-muzicala-{$slug}")).toBeNull();
  });
  it("leaves unknown, private and legacy policy routes to existing handlers", () => {
    for (const path of ["/DONOTEXIST", "/admin/", "/dar/token/", "/retragere", "/produs/kitten"])
      expect(publicCanonicalRedirect(path)).toBeNull();
  });
  it("distinguishes legitimate attribution from temporary search/configuration URLs", () => {
    const url = (p: string) => new URL(p, "https://cutiutamagica.eu");
    expect(isParameterizedSearchPage(url("/en/gift-finder?srsltid=source"))).toBe(false);
    expect(isParameterizedSearchPage(url("/asistent-cadouri?srsltid=source&result=private"))).toBe(
      true,
    );
    expect(isParameterizedSearchPage(url("/produse?utm_source=bing"))).toBe(false);
    expect(isParameterizedSearchPage(url("/en/music-boxes?q=kitten"))).toBe(true);
    expect(isParameterizedSearchPage(url("/personalizeaza?resume=true"))).toBe(true);
    expect(isParameterizedSearchPage(url("/en/gift-finder?result=personal"))).toBe(true);
    expect(isParameterizedSearchPage(url("/en/gift-finder?utm_source=bing"))).toBe(false);
  });
});
