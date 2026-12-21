import { GIFT_CARD_PRICE_BANI } from "@/lib/gift-cards";
export async function readGiftCard(db: D1Database) {
  const row = await db
    .prepare(
      `SELECT s.id,s.name,s.tax_rate_bps AS tax,s.status,b.status AS price_status,b.code,b.unit_amount_bani AS price
    FROM service_offerings s JOIN billing_prices b ON b.service_offering_id=s.id AND b.id='gift-greeting-card-ron'
    WHERE s.id='gift-greeting-card' AND b.currency='RON'`,
    )
    .first<{
      id: string;
      name: string;
      tax: number;
      status: string;
      price_status: string;
      code: string;
      price: number;
    }>();
  return row
    ? {
        ...row,
        available:
          row.status === "active" &&
          row.price_status === "active" &&
          row.price === GIFT_CARD_PRICE_BANI,
      }
    : null;
}
