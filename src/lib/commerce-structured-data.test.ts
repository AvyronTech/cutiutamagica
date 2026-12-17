import { describe, expect, it } from "vitest";
import { productOffer, storeOrganizationSchema } from "./commerce-structured-data";
import type { Product } from "@/data/products";
import { publishedGtin } from "./commerce-seo";
const url = "https://cutiutamagica.eu/produs-cutiuta-muzicala-pisicuta-si-luna";
const product = (availability: Product["availability"], price = 139) =>
  ({ availability, price }) as Product;
const shipping = {
  country: "RO" as const,
  currency: "RON" as const,
  freeOverRon: 300,
  easybox: true,
  lockerPriceBani: 1199,
};
describe("commercial structured data", () => {
  it("uses the visible single-item price only for a purchasable product", () => {
    expect(productOffer(product("available"), url, shipping)).toMatchObject({
      price: "139",
      priceCurrency: "RON",
      availability: "https://schema.org/InStock",
    });
    const out = productOffer(product("out_of_stock"), url, shipping);
    expect(out?.availability).toBe("https://schema.org/OutOfStock");
    expect(out?.price).toBeUndefined();
    expect(productOffer(product("coming_soon"), url, shipping)).toBeUndefined();
  });
  it("only describes exact free shipping when the verified policy applies to one unit", () => {
    expect(productOffer(product("available"), url, shipping)?.shippingDetails).toBeUndefined();
    expect(
      productOffer(product("available", 300), url, shipping)?.shippingDetails?.shippingRate.value,
    ).toBe(0);
    expect(productOffer(product("available", 300), url, null)?.shippingDetails).toBeUndefined();
  });
  it("omits invalid GTINs and preserves store policy identity", () => {
    expect(publishedGtin("4006381333932")).toBeUndefined();
    expect(publishedGtin("4006381333931")).toBe("4006381333931");
    const graph = storeOrganizationSchema(shipping);
    expect(graph["@id"]).toBe("https://cutiutamagica.eu/#organization");
    expect(graph.hasShippingService).toHaveLength(2);
  });
});
