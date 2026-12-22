import { describe, expect, it } from "vitest";
import { oblioProductIdentity } from "./oblio-product-identity";

describe("Oblio workshop product identity", () => {
  it.each([
    { studio_configuration_id: "revision-1", personalization_json: "{}" },
    { studio_configuration_id: null, personalization_json: '{"source":"admin_manual"}' },
  ])("uses the existing fiscal product for workshop configurations", (configuration) => {
    expect(
      oblioProductIdentity({
        item_type: "product",
        product_name: "Cutiuță muzicală personalizată – Bej · La Vie en Rose",
        sku: "configuration-specific-sku",
        ...configuration,
      }),
    ).toEqual({ name: "Cutiuță muzicală personalizată", sku: "CM-ATELIER-PERS" });
  });

  it.each([
    {
      item_type: "product",
      product_name: "Cutiuță muzicală Pisicuță și Lună",
      sku: "CM-KITTEN",
      personalization_json: '{"magicCart":{}}',
    },
    {
      item_type: "service",
      product_name: "Ambalaj premium",
      sku: "CM-PACK",
      personalization_json: '{"source":"admin_manual"}',
    },
  ])("keeps independent products and services distinct", (line) => {
    expect(oblioProductIdentity(line)).toEqual({ name: line.product_name, sku: line.sku });
  });
});
