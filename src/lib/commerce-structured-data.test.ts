import { describe, expect, it } from "vitest";
import {
  musicBoxProductSchema,
  productOffer,
  storeOrganizationSchema,
} from "./commerce-structured-data";
import type { Product } from "@/data/products";
import { publishedGtin } from "./commerce-seo";
const url = "https://cutiutamagica.eu/produs-cutiuta-muzicala-pisicuta-si-luna";
const product = (availability: Product["availability"], price = 139) =>
  ({
    id: "kitten",
    sku: "CM-KITTEN",
    availability,
    price,
    offerListed: availability !== "coming_soon",
  }) as Product;
const shipping = {
  country: "RO" as const,
  currency: "RON" as const,
  freeOverRon: 300,
  easybox: true,
  lockerPriceBani: 1199,
};
describe("commercial structured data", () => {
  it("keeps unreleased models indexable as informative pages without invented offers or ratings", () => {
    const schema = musicBoxProductSchema({
      product: { ...product("coming_soon"), name: "Model viitor", sku: "CM-FUTURE" },
      url,
      images: ["https://cutiutamagica.eu/icon-512.png"],
      description: "Un model prezentat în avanpremieră.",
      reviews: { reviews: [], total: 0, average: null, hasMore: false },
      extras: [],
      shipping,
    });
    expect(schema).toMatchObject({
      "@type": "WebPage",
      "@id": url,
      url,
      identifier: "CM-FUTURE",
      name: "Model viitor",
    });
    expect(schema).not.toHaveProperty("offers");
    expect(schema).not.toHaveProperty("aggregateRating");
    expect(schema).not.toHaveProperty("review");
  });
  it("preserves the visible single-item price during a temporary stock outage", () => {
    expect(productOffer(product("available"), url, shipping)).toMatchObject({
      price: "139",
      priceCurrency: "RON",
      availability: "https://schema.org/InStock",
    });
    const out = productOffer(product("out_of_stock"), url, shipping);
    expect(out?.availability).toBe("https://schema.org/OutOfStock");
    expect(out?.price).toBe("139");
    expect(
      productOffer({ ...product("out_of_stock"), offerListed: false }, url, shipping),
    ).toBeUndefined();
    expect(productOffer(product("coming_soon"), url, shipping)).toBeUndefined();
  });
  it("references the global shipping services without inventing a courier quote", () => {
    const details = productOffer(product("available"), url, shipping)?.shippingDetails;
    expect(details).toEqual([
      {
        "@type": "OfferShippingDetails",
        hasShippingService: { "@id": "https://cutiutamagica.eu/livrare#ro-curier" },
      },
      {
        "@type": "OfferShippingDetails",
        hasShippingService: { "@id": "https://cutiutamagica.eu/livrare#ro-easybox" },
      },
    ]);
    expect(productOffer(product("available", 300), url, shipping)?.shippingDetails).toEqual(
      details,
    );
    expect(productOffer(product("available", 300), url, null)?.shippingDetails).toBeUndefined();
    const policies = storeOrganizationSchema(shipping).hasShippingService;
    expect(
      details?.every((detail) =>
        policies?.some((policy) => policy["@id"] === detail.hasShippingService["@id"]),
      ),
    ).toBe(true);
    expect(policies?.[1].shippingConditions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          orderValue: expect.objectContaining({ maxValue: 299.99 }),
          shippingRate: expect.objectContaining({ value: 11.99 }),
        }),
        expect.objectContaining({
          orderValue: expect.objectContaining({ minValue: 300 }),
          shippingRate: expect.objectContaining({ value: 0 }),
        }),
      ]),
    );
  });
  it("does not refer to an unavailable locker service or an unconfigured policy", () => {
    const details = productOffer(product("available"), url, {
      ...shipping,
      easybox: false,
    })?.shippingDetails;
    expect(details).toHaveLength(1);
    expect(details?.[0].hasShippingService["@id"]).toBe(
      "https://cutiutamagica.eu/livrare#ro-curier",
    );
    expect(
      productOffer(product("available"), url, { ...shipping, easybox: false, freeOverRon: null })
        ?.shippingDetails,
    ).toBeUndefined();
  });
  it("omits invalid GTINs and preserves store policy identity", () => {
    expect(publishedGtin("4006381333932")).toBeUndefined();
    expect(publishedGtin("4006381333931")).toBe("4006381333931");
    const graph = storeOrganizationSchema(shipping);
    expect(graph["@id"]).toBe("https://cutiutamagica.eu/#organization");
    expect(graph.hasShippingService).toHaveLength(2);
  });
});
