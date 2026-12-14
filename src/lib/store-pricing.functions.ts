import { readExtraMagic } from "@/server/services/cart-extra-magic";
import { readCartFragrance } from "@/server/services/cart-fragrance";
import { localMediaPreview } from "@/server/media-policy";
import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { listPublicCatalog } from "@/server/db/catalog.repository";
export const getStorePricing = createServerFn({ method: "GET" }).handler(async () => {
  const [catalog, promotion, fragrance, extras] = await Promise.all([
    listPublicCatalog(env.DB, localMediaPreview(env)),
    env.DB.prepare(
      `SELECT p.value,CAST(pr.value_json AS INTEGER) AS min_quantity FROM promotions p
    JOIN promotion_rules pr ON pr.promotion_id=p.id AND pr.rule_type='min_quantity' AND pr.operator='gte'
    WHERE p.id='promotion_website_volume_2' AND p.status='active'
    AND (p.starts_at IS NULL OR p.starts_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    AND (p.ends_at IS NULL OR p.ends_at>strftime('%Y-%m-%dT%H:%M:%fZ','now'))`,
    ).first<{ value: number; min_quantity: number }>(),
    readCartFragrance(env.DB),
    readExtraMagic(env.DB),
  ]);
  return {
    catalog,
    extras: extras.map(({ id, name, price, physical, available, stock, bodies }) => ({
      id,
      name,
      price,
      physical,
      available,
      bodies,
      stock: Object.fromEntries(Object.entries(stock).map(([id, q]) => [id, Math.min(5, q)])),
    })),
    fragrance: { available: fragrance?.available === true, price: fragrance?.price ?? 1500 },
    promotion: promotion
      ? { unitPrice: promotion.value / 100, minQuantity: promotion.min_quantity }
      : null,
  };
});
