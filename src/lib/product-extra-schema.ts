import type { ExtraMagicOption } from "./magic-cart";
/** Optional services stay outside the base Product Offer and never become fake variants. */
export function productExtraProperties(
  productId: string,
  available: boolean,
  fragrance: boolean,
  extras: ExtraMagicOption[],
) {
  if (!available) return [];
  return [
    ...(fragrance ? [{ name: "Parfum de Atelier", price: 1500 }] : []),
    ...extras.filter(
      (o) =>
        o.available &&
        (!o.bodies?.length || o.bodies.includes(productId)) &&
        (!o.physical || (o.stock[productId] ?? 0) > 0),
    ),
  ].map((o) => ({
    "@type": "PropertyValue",
    name: o.name,
    value: `${o.price / 100} RON`,
    description: "Opțiune suplimentară, selectată separat de produs.",
  }));
}
