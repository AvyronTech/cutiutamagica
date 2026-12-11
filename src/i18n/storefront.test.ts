import { describe, expect, it, vi } from "vitest";
const context = vi.hoisted(() => ({ path: null as string | null }));
vi.mock("@tanstack/react-start", () => ({
  createIsomorphicFn: () => ({ server: (fn: unknown) => ({ client: () => fn }) }),
}));
vi.mock("@tanstack/react-start/server", () => ({
  getRequest: () => {
    if (!context.path) throw new Error("Request context not yet available");
    return new Request("https://cutiutamagica.eu" + context.path);
  },
}));
import { loadStoreMessages, storeText, storeHref } from "./storefront";
describe("cold SSR storefront translations", () => {
  it("prepares the dictionary before request context exists and keeps each request's language independent", async () => {
    await loadStoreMessages();
    context.path = "/en";
    expect(storeText("Cutiuțe muzicale.")).toBe("Wooden music boxes.");
    expect(storeHref("/personalizeaza")).toBe("/en/personalised-music-box");
    context.path = "/";
    expect(storeText("Cutiuțe muzicale.")).toBe("Cutiuțe muzicale.");
    expect(storeHref("/personalizeaza")).toBe("/personalizeaza");
    context.path = "/en/delivery";
    expect(storeText("Livrare")).toBe("Delivery");
    expect(storeText("Conexiunea s-a întrerupt. Verifică accesul la internet și reîncearcă.")).toBe(
      "The connection was interrupted. Check your internet connection and try again.",
    );
  });
});
