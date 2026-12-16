import { SITE_ORIGIN } from "./seo-head";

export type PublicShippingPolicy = {
  country: "RO";
  currency: "RON";
  freeOverRon: number | null;
  easybox: boolean;
  standardEstimateBani?: number | null;
  lockerPriceBani?: number | null;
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
  if (!policy) return [];
  const { country, currency, freeOverRon, lockerPriceBani } = policy;
  const lockerThreshold = freeOverRon === null ? null : Math.round(freeOverRon * 100);
  const destination = { "@type": "DefinedRegion", addressCountry: country };
  const amount = (range: { value: number } | { minValue: number } | { maxValue: number }) => ({
    "@type": "MonetaryAmount",
    ...range,
    currency,
  });
  const free =
    freeOverRon === null
      ? []
      : [
          {
            "@type": "ShippingConditions",
            shippingDestination: destination,
            orderValue: amount({ minValue: freeOverRon }),
            shippingRate: amount({ value: 0 }),
          },
        ];
  const paidLocker =
    lockerPriceBani == null || lockerThreshold === 0
      ? []
      : [
          {
            "@type": "ShippingConditions",
            shippingDestination: destination,
            ...(lockerThreshold === null
              ? {}
              : {
                  orderValue: amount({ maxValue: (lockerThreshold - 1) / 100 }),
                }),
            shippingRate: amount({ value: lockerPriceBani / 100 }),
          },
        ];
  const methods = [
    {
      id: "ro-curier",
      name: "Curier la adresă",
      fulfillment: "FulfillmentTypeDelivery",
      conditions: free,
    },
    ...(policy.easybox
      ? [
          {
            id: "ro-easybox",
            name: "SAMEDAY easybox",
            fulfillment: "FulfillmentTypeCollectionPoint",
            conditions: [...paidLocker, ...free],
          },
        ]
      : []),
  ];
  return methods
    .filter((method) => method.conditions.length > 0)
    .map((method) => ({
      "@type": "ShippingService",
      "@id": `${SITE_ORIGIN}/livrare#${method.id}`,
      name: method.name,
      fulfillmentType: `https://schema.org/${method.fulfillment}`,
      shippingConditions: method.conditions,
    }));
}
