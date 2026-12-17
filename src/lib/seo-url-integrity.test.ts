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
  it("leaves unknown, private and legacy policy routes to existing handlers", () => {
    for (const path of ["/DONOTEXIST", "/admin/", "/dar/token/", "/retragere", "/produs/kitten"])
      expect(publicCanonicalRedirect(path)).toBeNull();
  });
  it("distinguishes legitimate attribution from temporary search/configuration URLs", () => {
    const url = (p: string) => new URL(p, "https://cutiutamagica.eu");
    expect(isParameterizedSearchPage(url("/produse?utm_source=bing"))).toBe(false);
    expect(isParameterizedSearchPage(url("/en/music-boxes?q=kitten"))).toBe(true);
    expect(isParameterizedSearchPage(url("/personalizeaza?resume=true"))).toBe(true);
  });
});
