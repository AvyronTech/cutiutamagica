import { SITE_ORIGIN } from "./seo-head";

export type PublicShippingPolicy = {
  country: "RO";
  currency: "RON";
  freeOverRon: number | null;
  easybox: boolean;
  standardEstimateBani?: number | null;
};

export function estimatedCourierBani(policy: PublicShippingPolicy | null, merchandiseBani: number) {
  if (policy?.freeOverRon != null && merchandiseBani >= Math.round(policy.freeOverRon * 100))
    return 0;
  return policy?.standardEstimateBani ?? null;
}

export function freeShippingLabel(policy: PublicShippingPolicy | null) {
  if (policy?.freeOverRon == null) return null;
  return policy.freeOverRon === 0
    ? "Transport gratuit în România"
    : `Transport gratuit de la ${policy.freeOverRon.toLocaleString("ro-RO")} RON`;
}

export function shippingServices(policy: PublicShippingPolicy | null) {
  if (policy?.freeOverRon == null) return [];
  const methods = [
    { id: "ro-curier", name: "Curier la adresă", fulfillment: "FulfillmentTypeDelivery" },
    ...(policy.easybox
      ? [
          {
            id: "ro-easybox",
            name: "SAMEDAY easybox",
            fulfillment: "FulfillmentTypeCollectionPoint",
          },
        ]
      : []),
  ];
  return methods.map((method) => ({
    "@type": "ShippingService",
    "@id": `${SITE_ORIGIN}/livrare#${method.id}`,
    name: `${method.name} · ${freeShippingLabel(policy)}`,
    fulfillmentType: `https://schema.org/${method.fulfillment}`,
    shippingConditions: {
      "@type": "ShippingConditions",
      shippingDestination: { "@type": "DefinedRegion", addressCountry: policy.country },
      orderValue: {
        "@type": "MonetaryAmount",
        minValue: policy.freeOverRon,
        currency: policy.currency,
      },
      shippingRate: { "@type": "MonetaryAmount", value: 0, currency: policy.currency },
    },
  }));
}

// Live destination-dependent quotes have no truthful universal product rate.
// Standard threshold rules are published once as OnlineStore.hasShippingService on /livrare.
export function offerShippingDetails(policy: PublicShippingPolicy | null) {
  void policy;
  return undefined;
}
