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
import { seoHead } from "@/lib/seo-head";
import { storeSchema } from "./store-schema";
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

describe("dynamic product sharing", () => {
  it("keeps the catalog product image on the English product preview", async () => {
    await loadStoreMessages();
    context.path = "/en/music-box/pisicuta-si-luna";
    const seo = seoHead({
      title: "Cutiuță",
      description: "O melodie",
      path: "/produs-cutiuta-muzicala-pisicuta-si-luna",
      type: "product",
      image: "/produse/kitten/current.webp",
    });
    expect(seo.meta).toContainEqual({
      property: "og:image",
      content: "https://cutiutamagica.eu/produse/kitten/current.webp",
    });
    expect(seo.meta).toContainEqual({
      property: "og:image:secure_url",
      content: "https://cutiutamagica.eu/produse/kitten/current.webp",
    });
  });
});

describe("shared merchant policy identity", () => {
  it("keeps the global policy reference stable while translating public links", () => {
    context.path = "/en/music-box/pisicuta-si-luna";
    const result = JSON.parse(
      storeSchema({
        "@type": "OnlineStore",
        url: "https://cutiutamagica.eu/produs-cutiuta-muzicala-pisicuta-si-luna",
        hasMerchantReturnPolicy: { "@id": "https://cutiutamagica.eu/retur" },
        merchantReturnLink: "https://cutiutamagica.eu/retur",
        hasShippingService: { "@id": "https://cutiutamagica.eu/livrare#ro-curier" },
      }),
    );
    expect(result.url).toBe("https://cutiutamagica.eu/en/music-box/pisicuta-si-luna");
    expect(result.hasMerchantReturnPolicy["@id"]).toBe("https://cutiutamagica.eu/retur");
    expect(result.merchantReturnLink).toBe("https://cutiutamagica.eu/en/returns");
    expect(result.hasShippingService["@id"]).toBe("https://cutiutamagica.eu/en/delivery#ro-curier");
  });
});
