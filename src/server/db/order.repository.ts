import { activeBundles } from "../services/bundle-offers";
import { readGiftCard } from "../services/gift-card";
import { SAMEDAY_EAWB_PROVIDER } from "@/lib/sameday-eawb";
import { giftStatement } from "../services/gift-mode";
import type { CommerceEnv } from "../integrations/provider-runtime";
import { giftShippingCustomer } from "@/lib/gift-mode";
import { quoteExtraMagic } from "../services/cart-extra-magic";
import {
  allocateMerchandiseDiscount,
  magicBundlePrice,
  normalizeMagicItems,
} from "@/lib/magic-cart";
import { readCartFragrance } from "../services/cart-fragrance";
import { checkoutHomeCourier } from "../services/smartship-couriers";
import { shippingFingerprint } from "../services/shipping-fingerprint";
import { MAX_CART_QUANTITY, MAX_ITEM_QUANTITY, STORE_CURRENCY } from "@/lib/pricing";
import type {
  CommerceAnalyticsItem,
  WebsiteOrderInput,
  WebsiteOrderPublicResult,
} from "@/lib/order-contracts";
import { evaluateCheckoutCode, PromotionCodeError } from "../services/referrals";
import { deliverySector } from "@/lib/bucharest-sector";

type DbValue = string | number | null;
type DbRow = Record<string, DbValue>;

export interface WebsiteOrderResult extends WebsiteOrderPublicResult {
  replayed: boolean;
  outboxId: string | null;
}

interface WorkshopLine {
  id: string;
  snapshot: string;
  base: number;
  extras: { id: string; code: string; name: string; price: number; tax: number }[];
}
interface CatalogItem {
  workshop?: WorkshopLine;
  productId: string;
  slug: string;
  productName: string;
  variantId: string;
  variantName: string;
  sku: string;
  melodyName: string | null;
  unitPriceBani: number;
  taxRateBps: number;
  currency: string;
}

interface BasketPromotion {
  id: string;
  unitPriceBani: number;
}

interface ShippingPrice {
  amountBani: number;
  pending: boolean;
}

export class CheckoutError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 409 = 400,
    readonly code = "ORDER_REJECTED",
  ) {
    super(message);
    this.name = "CheckoutError";
  }
}

function stringValue(value: DbValue | undefined): string {
  return value == null ? "" : String(value);
}

function numberValue(value: DbValue | undefined): number {
  return typeof value === "number" ? value : Number(value ?? 0);
}

function normalizePhone(phone: string): string {
  const compact = phone.replace(/[\s().-]/g, "");
  if (/^0\d{9}$/.test(compact)) return `+40${compact.slice(1)}`;
  if (/^40\d{9}$/.test(compact)) return `+${compact}`;
  if (/^\+[1-9]\d{7,14}$/.test(compact)) return compact;
  throw new CheckoutError("Numărul de telefon nu este valid.");
}

async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function createOrderNumber(now: Date): string {
  const date = now.toISOString().slice(0, 10).replaceAll("-", "");
  const suffix = crypto.randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase();
  return `CM-${date}-${suffix}`;
}

function appendAnalyticsLine(
  items: CommerceAnalyticsItem[],
  id: string,
  name: string,
  quantity: number,
  totalBani: number,
) {
  // Allocate indivisible cents without changing the authoritative line total.
  const unitBani = Math.floor(totalBani / quantity);
  const remainder = totalBani - unitBani * quantity;
  if (quantity > remainder)
    items.push({
      item_id: id,
      item_name: name,
      price: unitBani / 100,
      quantity: quantity - remainder,
    });
  if (remainder)
    items.push({ item_id: id, item_name: name, price: (unitBani + 1) / 100, quantity: remainder });
}

/** Rebuild public item data for payment sessions created before item tracking was added. */
export async function readOrderAnalytics(
  db: D1Database,
  orderId: string,
): Promise<CommerceAnalyticsItem[]> {
  const { results } = await db
    .prepare(
      `SELECT sku,product_name,quantity,line_total_bani,studio_configuration_id FROM order_items WHERE order_id=?1 ORDER BY created_at,id`,
    )
    .bind(orderId)
    .all<DbRow>();
  const items: CommerceAnalyticsItem[] = [];
  for (const row of results) {
    const personal = Boolean(row.studio_configuration_id);
    appendAnalyticsLine(
      items,
      personal ? "personalizat" : stringValue(row.sku),
      personal ? "Cutiuță muzicală personalizată" : stringValue(row.product_name),
      numberValue(row.quantity),
      numberValue(row.line_total_bani),
    );
  }
  return items;
}

function parseStoredResponse(value: DbValue | undefined): WebsiteOrderPublicResult | null {
  if (typeof value !== "string") return null;
  try {
    const parsed = JSON.parse(value) as WebsiteOrderPublicResult;
    return parsed?.orderId ? parsed : null;
  } catch {
    return null;
  }
}

async function findExistingOrder(
  db: D1Database,
  idempotencyKey: string,
  requestHash: string,
): Promise<WebsiteOrderResult | null> {
  const existing = await db
    .prepare(
      `
    SELECT ik.request_hash, ik.response_json, o.id AS order_id,
      (
        SELECT oe.id
        FROM outbox_events oe
        WHERE oe.aggregate_type = 'order' AND oe.aggregate_id = o.id
          AND oe.event_type = 'order.created' AND oe.destination = 'admin.notification'
        LIMIT 1
      ) AS outbox_id
    FROM idempotency_keys ik
    LEFT JOIN orders o ON o.id = ik.resource_id
    WHERE ik.scope = 'website.checkout' AND ik.idempotency_key = ?1
  `,
    )
    .bind(idempotencyKey)
    .first<DbRow>();

  if (!existing) return null;
  if (stringValue(existing.request_hash) !== requestHash) {
    throw new CheckoutError("Cererea de comandă a fost deja folosită cu alte date.", 409);
  }

  const response = parseStoredResponse(existing.response_json);
  if (!response) throw new Error("Comanda există, dar răspunsul salvat este incomplet.");
  response.analyticsItems ??= await readOrderAnalytics(db, response.orderId);
  return {
    ...response,
    replayed: true,
    outboxId: existing.outbox_id == null ? null : stringValue(existing.outbox_id),
  };
}

async function loadCatalogItems(
  db: D1Database,
  slugs: string[],
  owner?: string | null,
): Promise<CatalogItem[]> {
  const virtual = slugs.filter((s) => s.startsWith("studio-"));
  if (virtual.length) {
    const standard = slugs.filter((s) => !s.startsWith("studio-"));
    const items = standard.length ? await loadCatalogItems(db, standard) : [];
    const rows = await db
      .prepare(
        `SELECT c.id,c.account_id,c.snapshot_json,c.total_bani,p.slug FROM studio_configurations c JOIN products p ON p.id=c.body_id
      WHERE c.id IN (SELECT value FROM json_each(?1))`,
      )
      .bind(JSON.stringify(virtual.map((s) => s.slice(7))))
      .all<{
        id: string;
        account_id: string;
        snapshot_json: string;
        total_bani: number;
        slug: string;
      }>();
    if (owner !== undefined && rows.results.some((r) => r.account_id !== owner))
      throw new CheckoutError(
        "Configurația trebuie comandată din contul în care a fost confirmată.",
        409,
      );
    const parents = rows.results.length
      ? await loadCatalogItems(db, [...new Set(rows.results.map((r) => r.slug))])
      : [];
    for (const row of rows.results) {
      const parent = parents.find((p) => p.slug === row.slug);
      if (!parent) continue;
      const snapshot = JSON.parse(row.snapshot_json);
      items.push({
        ...parent,
        slug: "studio-" + row.id,
        sku: snapshot.sku || parent.sku,
        productName: parent.productName + " · personalizată",
        melodyName: snapshot.melody,
        unitPriceBani: row.total_bani,
        workshop: {
          id: row.id,
          snapshot: row.snapshot_json,
          base: snapshot.base,
          extras: snapshot.extras,
        },
      });
    }
    return items;
  }
  const placeholders = slugs.map((_, index) => `?${index + 1}`).join(", ");
  const result = await db
    .prepare(
      `
    SELECT
      p.id AS product_id,
      p.slug,
      p.name AS product_name,
      p.tax_rate_bps,
      pv.id AS variant_id,
      pv.name AS variant_name,
      pv.sku,
      COALESCE(NULLIF((SELECT display_name FROM product_audio_config WHERE product_id=p.id),''),m.title) AS melody_name,
      pli.price_bani,
      pl.currency
    FROM products p
    JOIN product_variants pv ON pv.id = (
      SELECT candidate.id
      FROM product_variants candidate
      WHERE candidate.product_id = p.id AND candidate.status = 'active'
      ORDER BY candidate.sort_order ASC, candidate.created_at ASC
      LIMIT 1
    )
    JOIN price_list_items pli ON pli.id = (
      SELECT candidate_price.id
      FROM price_list_items candidate_price
      JOIN price_lists candidate_list ON candidate_list.id = candidate_price.price_list_id
      JOIN sales_channels candidate_channel ON candidate_channel.id = candidate_list.channel_id
      WHERE candidate_price.variant_id = pv.id
        AND candidate_price.min_quantity = 1
        AND candidate_list.status = 'active'
        AND candidate_channel.code = 'website'
        AND candidate_channel.status = 'active'
        AND (candidate_list.starts_at IS NULL OR candidate_list.starts_at <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
        AND (candidate_list.ends_at IS NULL OR candidate_list.ends_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      ORDER BY candidate_list.priority DESC, candidate_list.created_at DESC
      LIMIT 1
    )
    JOIN price_lists pl ON pl.id = pli.price_list_id
    JOIN channel_listings cl
      ON cl.channel_id = 'channel_website'
      AND cl.product_id = p.id
      AND cl.variant_id = pv.id
      AND cl.status = 'active'
    LEFT JOIN melodies m ON m.id = pv.melody_id
    WHERE p.slug IN (${placeholders})
      AND p.product_type = 'music_box'
      AND p.status = 'active'
      AND p.published_at IS NOT NULL
      AND p.storefront_state = 'available'
      AND (pv.inventory_policy != 'deny' OR COALESCE((SELECT SUM(MAX(0,on_hand_quantity-reserved_quantity-safety_stock_quantity)) FROM inventory_levels WHERE variant_id=pv.id),0)>0)
  `,
    )
    .bind(...slugs)
    .all<DbRow>();

  return result.results.map((row) => ({
    productId: stringValue(row.product_id),
    slug: stringValue(row.slug),
    productName: stringValue(row.product_name),
    variantId: stringValue(row.variant_id),
    variantName: stringValue(row.variant_name),
    sku: stringValue(row.sku),
    melodyName: row.melody_name == null ? null : stringValue(row.melody_name),
    unitPriceBani: numberValue(row.price_bani),
    taxRateBps: numberValue(row.tax_rate_bps),
    currency: stringValue(row.currency) || STORE_CURRENCY,
  }));
}

async function loadBasketPromotion(
  db: D1Database,
  totalQuantity: number,
): Promise<BasketPromotion | null> {
  const row = await db
    .prepare(
      `
    SELECT p.id, p.value
    FROM promotions p
    JOIN promotion_rules pr ON pr.promotion_id = p.id
      AND pr.rule_type = 'min_quantity'
      AND pr.operator = 'gte'
    JOIN promotion_targets pt ON pt.promotion_id = p.id
      AND pt.target_type = 'channel'
      AND pt.target_id = 'channel_website'
      AND pt.exclusion = 0
    WHERE p.promotion_type = 'tiered'
      AND p.status = 'active'
      AND CAST(json_extract(pr.value_json, '$') AS INTEGER) <= ?1
      AND (p.starts_at IS NULL OR p.starts_at <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      AND (p.ends_at IS NULL OR p.ends_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    ORDER BY p.priority DESC, CAST(json_extract(pr.value_json, '$') AS INTEGER) DESC
    LIMIT 1
  `,
    )
    .bind(totalQuantity)
    .first<DbRow>();

  if (!row) return null;
  return { id: stringValue(row.id), unitPriceBani: numberValue(row.value) };
}

async function loadShippingPrice(
  db: D1Database,
  subtotalAfterDiscountBani: number,
  option: WebsiteOrderInput["shippingOption"],
): Promise<ShippingPrice> {
  if (option === "manual_confirmation") return { amountBani: 0, pending: true };
  const row = await db
    .prepare(
      `SELECT standard_price_bani, locker_price_bani, free_over_bani,
              easybox_enabled, use_live_quotes, validation_status
       FROM shipping_policy_configs WHERE code = 'RO_STANDARD'`,
    )
    .first<DbRow>();
  if (!row || row.validation_status !== "verified") return { amountBani: 0, pending: true };
  if (option === "home_delivery" && numberValue(row.use_live_quotes) === 1)
    return { amountBani: 0, pending: true };
  if (row.free_over_bani != null && subtotalAfterDiscountBani >= numberValue(row.free_over_bani)) {
    return { amountBani: 0, pending: false };
  }
  const amount =
    option === "easybox" && numberValue(row.easybox_enabled) === 1
      ? row.locker_price_bani
      : option === "home_delivery"
        ? row.standard_price_bani
        : null;
  if (amount == null) return { amountBani: 0, pending: true };
  return { amountBani: numberValue(amount), pending: false };
}

function riskAssessmentStatement(
  db: D1Database,
  orderId: string,
  score: number,
  decision: string,
  incidents: Array<{ incident_type: string; severity: number }>,
  nowIso: string,
): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO order_risk_assessments (
        id, order_id, score, decision, factors_json, policy_version, assessed_at
      ) VALUES (?1, ?2, ?3, ?4, ?5, '2026.09', ?6)`,
    )
    .bind(
      crypto.randomUUID(),
      orderId,
      score,
      decision,
      JSON.stringify(
        incidents.map((incident) => ({
          type: incident.incident_type,
          severity: incident.severity,
        })),
      ),
      nowIso,
    );
}

export async function createWebsiteOrder(
  db: D1Database,
  input: WebsiteOrderInput,
  authorize?: () => Promise<void>,
  context: { customerAccountId?: string; giftEnv?: CommerceEnv } = {},
): Promise<WebsiteOrderResult> {
  const normalizedItems = normalizeMagicItems(input.items);
  if (normalizedItems.some((item) => item.quantity < 1 || item.quantity > MAX_ITEM_QUANTITY))
    throw new CheckoutError("Cantitatea unui model nu este validă.");
  const totalQuantity = normalizedItems.reduce((sum, item) => sum + item.quantity, 0);
  if (totalQuantity < 1 || totalQuantity > MAX_CART_QUANTITY) {
    throw new CheckoutError("Cantitatea totală din coș nu este validă.");
  }

  const phoneE164 = normalizePhone(input.customer.phone);
  const destination = giftShippingCustomer(input.customer, input.gift);
  const deliveryPhone = normalizePhone(destination.phone);
  const normalizedRequest = {
    customer: {
      name: input.customer.name.trim(),
      email: input.customer.email.trim().toLowerCase(),
      phone: phoneE164,
      address: input.customer.address.trim(),
      city: input.customer.city.trim(),
      county: input.customer.county.trim(),
      postalCode: input.customer.postalCode.trim(),
      sector: input.customer.sector,
      notes: input.customer.notes.trim(),
    },
    ...(input.gift?.enabled ? { gift: input.gift } : {}),
    ...(input.purchaseSource ? { purchaseSource: input.purchaseSource } : {}),
    ...(input.billingCountry ? { billingCountry: input.billingCountry } : {}),
    paymentMethod: input.paymentMethod,
    paymentProvider: input.paymentProvider ?? null,
    shippingQuoteId: input.shippingQuoteId ?? null,
    easyboxLockerId: input.easyboxLockerId ?? null,
    promotionCode: input.promotionCode ?? null,
    expectedTotalBani: input.expectedTotalBani ?? null,
    shippingOption: input.shippingOption,
    ...(input.declineReviewEmail ? { declineReviewEmail: true } : {}),
    checkoutConsentVersion: input.checkoutConsentVersion,
    items: normalizedItems.map(({ productId, quantity, fragranceUnits, extras }) => ({
      productId,
      quantity,
      ...(fragranceUnits.length ? { fragranceUnits } : {}),
      ...(extras?.length ? { extras } : {}),
    })),
  };
  const requestHash = await sha256(JSON.stringify(normalizedRequest));
  const existing = await findExistingOrder(db, input.idempotencyKey, requestHash);
  if (existing) return existing;
  await authorize?.();

  const catalogItems = await loadCatalogItems(
    db,
    normalizedItems.map((item) => item.productId),
    context.customerAccountId ?? null,
  );
  if (catalogItems.length !== normalizedItems.length) {
    throw new CheckoutError("Unul dintre produsele din coș nu mai este disponibil.", 409);
  }
  if (
    input.purchaseSource === "gift_direct" &&
    catalogItems.some((item) =>
      item.workshop
        ? !["product_kitten", "product_sunshine"].includes(item.productId)
        : !["kitten", "sunshine"].includes(item.slug),
    )
  )
    throw new CheckoutError("Modelul nu face parte din selecția de cadouri.", 409);
  const catalogBySlug = new Map(catalogItems.map((item) => [item.slug, item]));
  if (catalogItems.some((item) => item.currency !== STORE_CURRENCY)) {
    throw new CheckoutError("Produsele din coș nu folosesc aceeași monedă.", 409);
  }

  const rules = await activeBundles(db);
  const basketPromotion = await loadBasketPromotion(
    db,
    normalizedItems
      .filter((i) => !i.productId.startsWith("studio-"))
      .reduce((n, i) => n + i.quantity, 0),
  );
  const fragranceCount = normalizedItems.reduce((sum, item) => sum + item.fragranceUnits.length, 0);
  const fragrance = fragranceCount ? await readCartFragrance(db) : null;
  if (
    fragranceCount &&
    (!fragrance?.available ||
      normalizedItems.some(
        (item) =>
          item.productId.startsWith("studio-") &&
          item.fragranceUnits.length &&
          (input.purchaseSource !== "gift_direct" ||
            catalogBySlug
              .get(item.productId)
              ?.workshop?.extras.some((extra) => extra.id === "studio-fragrance")),
      ))
  )
    throw new CheckoutError(
      "Parfumarea nu este disponibilă pentru această selecție. Verifică opțiunile din coș.",
      409,
    );
  const fragranceTotalBani = fragranceCount * (fragrance?.price ?? 0);
  let extraQuote: Awaited<ReturnType<typeof quoteExtraMagic>>;
  try {
    extraQuote = await quoteExtraMagic(db, normalizedItems);
  } catch (error) {
    throw new CheckoutError((error as Error).message, 409);
  }
  const cardCount = input.gift?.cards?.length ?? 0;
  const giftCard = cardCount ? await readGiftCard(db) : null;
  if (cardCount && !giftCard?.available)
    throw new CheckoutError("Felicitările nu sunt disponibile momentan.", 409);
  const cardTotalBani = cardCount * (giftCard?.price ?? 0);
  const extraTotalBani = extraQuote.total + cardTotalBani;

  const pricedItems = normalizedItems.map((requested) => {
    const catalog = catalogBySlug.get(requested.productId);
    if (!catalog)
      throw new CheckoutError("Unul dintre produsele din coș nu mai este disponibil.", 409);
    const bundlePricing = magicBundlePrice(
      catalog.unitPriceBani,
      requested.quantity,
      basketPromotion?.unitPriceBani,
      !catalog.workshop,
      rules,
      catalog.slug,
    );
    const effectiveUnitBani = bundlePricing.unitBani;
    const unitDiscountBani = catalog.unitPriceBani - effectiveUnitBani;
    return {
      ...catalog,
      quantity: requested.quantity,
      fragranceUnits: requested.fragranceUnits,
      ...(requested.extras?.length ? { extraMagic: requested.extras } : {}),
      bundlePricing,
      effectiveUnitBani,
      unitDiscountBani,
      lineSubtotalBani: catalog.unitPriceBani * requested.quantity,
      lineDiscountBani: unitDiscountBani * requested.quantity,
      lineTotalBani: effectiveUnitBani * requested.quantity,
    };
  });

  const merchandiseSubtotalBani = pricedItems.reduce((sum, item) => sum + item.lineSubtotalBani, 0);
  const subtotalBani = merchandiseSubtotalBani + fragranceTotalBani + extraTotalBani;
  const volumeDiscountBani = pricedItems.reduce((sum, item) => sum + item.lineDiscountBani, 0);
  const productsBeforeCodeBani = merchandiseSubtotalBani - volumeDiscountBani;
  let codeEvaluation: Awaited<ReturnType<typeof evaluateCheckoutCode>> = null;
  try {
    codeEvaluation = await evaluateCheckoutCode(db, input.promotionCode, productsBeforeCodeBani, {
      email: normalizedRequest.customer.email,
      phone: phoneE164,
      cartItems: normalizedItems,
      reviewAccountId: context.customerAccountId,
    });
  } catch (error) {
    if (error instanceof PromotionCodeError) throw new CheckoutError(error.message, 409);
    throw error;
  }
  const codeDiscountBani = codeEvaluation?.discountBani ?? 0;
  const discountBani = volumeDiscountBani + codeDiscountBani;
  const productsTotalBani = merchandiseSubtotalBani - discountBani;
  const codeAllocations = allocateMerchandiseDiscount(
    pricedItems.map((i) => i.lineTotalBani),
    codeDiscountBani,
  );
  pricedItems.forEach((item, index) => {
    item.lineDiscountBani += codeAllocations[index];
    item.lineTotalBani -= codeAllocations[index];
  });
  let shipping = await loadShippingPrice(db, productsTotalBani, input.shippingOption);
  let selectedQuote: {
    amount_bani: number;
    request_hash: string;
    method_code: string;
    locker_id: string | null;
    locker_name: string | null;
    locker_address: string | null;
    locker_city: string | null;
    locker_county: string | null;
    locker_postal_code: string | null;
    recipient_sector: number;
  } | null = null;
  if (input.shippingOption === "easybox" && !input.shippingQuoteId)
    throw new CheckoutError(
      "Selectează un easybox și confirmă costul livrării înainte de comandă.",
      409,
    );
  if (input.shippingOption === "home_delivery" && shipping.pending && !input.shippingQuoteId) {
    const policy = await db
      .prepare(
        "SELECT use_live_quotes, validation_status FROM shipping_policy_configs WHERE code='RO_STANDARD'",
      )
      .first<DbRow>();
    if (policy?.validation_status === "verified" && numberValue(policy.use_live_quotes) === 1)
      throw new CheckoutError(
        "Alege un curier și confirmă oferta de livrare înainte de comandă.",
        409,
      );
  }
  if (input.shippingQuoteId) {
    const quote = await db
      .prepare(
        `SELECT provider,amount_bani,request_hash,method_code,courier_id,courier_name,locker_id,locker_name,
                locker_address,locker_city,locker_county,locker_postal_code,recipient_sector
         FROM shipping_quotes
         WHERE id=?1 AND order_id IS NULL AND expires_at>?2 AND currency='RON'`,
      )
      .bind(input.shippingQuoteId, new Date().toISOString())
      .first<{
        provider: string;
        amount_bani: number;
        request_hash: string;
        method_code: string;
        courier_id: number | null;
        courier_name: string | null;
        locker_id: string | null;
        locker_name: string | null;
        locker_address: string | null;
        locker_city: string | null;
        locker_county: string | null;
        locker_postal_code: string | null;
        recipient_sector: number;
      }>();
    if (
      !quote ||
      quote.method_code !== input.shippingOption ||
      quote.request_hash !== (await shippingFingerprint(input, productsTotalBani)) ||
      (input.shippingOption === "home_delivery" &&
        quote.courier_id != null &&
        !checkoutHomeCourier(quote.courier_id, quote.courier_name ?? "")) ||
      (input.shippingOption === "easybox" &&
        (quote.provider !== SAMEDAY_EAWB_PROVIDER ||
          Number(quote.locker_id) !== input.easyboxLockerId ||
          !quote.locker_name ||
          !quote.locker_address ||
          !quote.locker_city))
    )
      throw new CheckoutError(
        "Oferta de livrare a expirat sau datele s-au schimbat. Recalculează livrarea.",
        409,
      );
    selectedQuote = quote;
    shipping = { amountBani: quote.amount_bani, pending: false };
  }
  if (input.paymentMethod === "card" && shipping.pending)
    throw new CheckoutError("Costul livrării trebuie confirmat înainte de plata online.", 409);
  const totalBani = productsTotalBani + fragranceTotalBani + extraTotalBani + shipping.amountBani;
  if (input.expectedTotalBani != null && input.expectedTotalBani !== totalBani)
    throw new CheckoutError(
      "Prețul sau livrarea s-au actualizat. Reîncarcă pagina și verifică noul total înainte de a comanda.",
      409,
    );
  const now = new Date();
  const nowIso = now.toISOString();
  const orderId = crypto.randomUUID();
  const orderNumber = createOrderNumber(now);
  const publicToken = crypto.randomUUID();
  const customerId = crypto.randomUUID();
  const addressId = crypto.randomUUID();
  const eventId = crypto.randomUUID();
  const outboxId = crypto.randomUUID();
  const idempotencyId = crypto.randomUUID();
  const analyticsItems: CommerceAnalyticsItem[] = [];
  const response: WebsiteOrderPublicResult = {
    orderId,
    orderNumber,
    publicToken,
    subtotal: subtotalBani / 100,
    discount: discountBani / 100,
    shipping: shipping.amountBani / 100,
    total: totalBani / 100,
    currency: STORE_CURRENCY,
    shippingPending: shipping.pending,
    analyticsItems,
  };
  const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
  const hasPersonalization = catalogItems.some((item) => item.workshop);
  const accountCustomer = context.customerAccountId
    ? await db
        .prepare(
          `SELECT cu.id FROM review_accounts a JOIN customers cu
          ON cu.account_subject = a.id OR cu.id = a.customer_id
          WHERE a.id = ?1 AND a.status = 'active' AND cu.status = 'active'
          ORDER BY (cu.account_subject = a.id) DESC, cu.updated_at DESC LIMIT 1`,
        )
        .bind(context.customerAccountId)
        .first<DbRow>()
    : null;
  const existingCustomer =
    accountCustomer ??
    (hasPersonalization
      ? null
      : await db
          .prepare(
            `SELECT id FROM customers WHERE status = 'active'
          AND (email_normalized = ?1 OR lower(email) = ?1)
          ORDER BY updated_at DESC LIMIT 1`,
          )
          .bind(normalizedRequest.customer.email)
          .first<DbRow>());
  if (hasPersonalization && !existingCustomer) {
    throw new CheckoutError(
      "Verifică datele contului în care ai confirmat cutiuța personalizată.",
      409,
    );
  }
  const resolvedCustomerId = existingCustomer ? stringValue(existingCustomer.id) : customerId;

  const statements: D1PreparedStatement[] = [];
  if (existingCustomer) {
    statements.push(
      db
        .prepare(
          `
      UPDATE customers
      SET full_name = ?1,
          email = CASE WHEN ?7 THEN email ELSE ?2 END,
          email_normalized = CASE WHEN ?7 THEN email_normalized ELSE ?2 END,
          last_order_at = CASE WHEN ?6='card' THEN last_order_at ELSE ?3 END,
          first_order_at = CASE WHEN ?6='card' THEN first_order_at ELSE COALESCE(first_order_at, ?3) END,
          order_count = order_count + CASE WHEN ?6='card' THEN 0 ELSE 1 END,
          lifetime_value_bani = lifetime_value_bani + CASE WHEN ?6='card' THEN 0 ELSE ?4 END,
          updated_at = ?3
      WHERE id = ?5
    `,
        )
        .bind(
          normalizedRequest.customer.name,
          normalizedRequest.customer.email,
          nowIso,
          totalBani,
          resolvedCustomerId,
          input.paymentMethod,
          Number(Boolean(accountCustomer)),
        ),
    );
  } else {
    statements.push(
      db
        .prepare(
          `
      INSERT INTO customers (
        id, phone_e164, email, email_normalized, full_name, customer_type, status, first_order_at,
        last_order_at, order_count, lifetime_value_bani, created_at, updated_at
      ) VALUES (?1, ?2, ?3, ?3, ?4, 'guest', 'active',
        CASE WHEN ?7='card' THEN NULL ELSE ?5 END,
        CASE WHEN ?7='card' THEN NULL ELSE ?5 END,
        CASE WHEN ?7='card' THEN 0 ELSE 1 END,
        CASE WHEN ?7='card' THEN 0 ELSE ?6 END, ?5, ?5)
    `,
        )
        .bind(
          customerId,
          phoneE164,
          normalizedRequest.customer.email,
          normalizedRequest.customer.name,
          nowIso,
          totalBani,
          input.paymentMethod,
        ),
    );
  }

  statements.push(
    db
      .prepare(
        `
      INSERT INTO orders (
        id, order_number, public_token, idempotency_key, channel_id, customer_id,
        order_status, payment_status, fulfillment_status, currency,
        subtotal_bani, discount_bani, shipping_bani, tax_bani, total_bani,
        customer_name, customer_email, customer_phone_e164, customer_note, internal_note,
        payment_method_requested, shipping_option_requested, checkout_consent_version,
        placed_at, created_at, updated_at, payment_provider_requested, shipping_quote_id
      ) VALUES (
        ?1, ?2, ?3, ?4, 'channel_website', ?5,
        'pending', 'unpaid', 'unfulfilled', ?6,
        ?7, ?8, ?9, 0, ?10,
        ?11, ?12, ?13, ?14, ?15,
        ?16, ?17, ?18,
        ?19, ?19, ?19, ?20, ?21
      )
    `,
      )
      .bind(
        orderId,
        orderNumber,
        publicToken,
        input.idempotencyKey,
        resolvedCustomerId,
        STORE_CURRENCY,
        subtotalBani,
        discountBani,
        shipping.amountBani,
        totalBani,
        normalizedRequest.customer.name,
        normalizedRequest.customer.email,
        phoneE164,
        normalizedRequest.customer.notes || null,
        shipping.pending
          ? "Costul livrării și totalul final trebuie confirmate înainte de plată."
          : input.shippingOption === "easybox"
            ? `Livrare SAMEDAY Easybox: ${selectedQuote?.locker_name ?? "punct selectat"}.`
            : "Costul livrării a fost calculat conform politicii comerciale active.",
        input.paymentMethod,
        input.shippingOption,
        input.checkoutConsentVersion,
        nowIso,
        input.paymentMethod === "card" ? (input.paymentProvider ?? "stripe") : null,
        input.shippingQuoteId ?? null,
      ),
    db
      .prepare(
        `
      INSERT INTO order_addresses (
        id, order_id, address_type, full_name, phone_e164, line1, city, county,
        postal_code, country_code, pickup_point_provider, pickup_point_id, sector, created_at
      ) VALUES (?1, ?2, 'shipping', ?3, ?4, ?5, ?6, ?7, ?8, 'RO', ?9, ?10, ?11, ?12)
    `,
      )
      .bind(
        addressId,
        orderId,
        destination.name,
        deliveryPhone,
        selectedQuote?.locker_address ?? destination.address,
        selectedQuote?.locker_city ?? destination.city,
        selectedQuote?.locker_county ?? (destination.county || null),
        selectedQuote?.locker_postal_code ?? (destination.postalCode || null),
        input.shippingOption === "easybox" ? "sameday" : null,
        input.shippingOption === "easybox" ? String(input.easyboxLockerId) : null,
        selectedQuote?.recipient_sector ??
          deliverySector(
            destination.city,
            destination.county,
            destination.sector,
            destination.postalCode,
          ),
        nowIso,
      ),
  );

  if (input.gift?.enabled) {
    if (!context.giftEnv?.INTEGRATION_ENCRYPTION_KEY)
      throw new CheckoutError("Modul cadou nu poate fi salvat acum. Încearcă din nou.", 409);
    statements.push(await giftStatement(db, context.giftEnv, orderId, input.gift));
    statements.push(
      db
        .prepare("INSERT INTO order_tags(order_id,tag) VALUES(?1,'gift_no_price_labels')")
        .bind(orderId),
    );
  }

  if (input.purchaseSource === "gift_direct")
    statements.push(
      db
        .prepare("INSERT INTO order_tags(order_id,tag) VALUES(?1,?2)")
        .bind(orderId, input.gift?.language === "en" ? "gift_direct_en" : "gift_direct"),
    );
  if (input.gift?.enabled || input.shippingOption === "easybox") {
    statements.push(
      db
        .prepare(
          `INSERT INTO order_addresses(id,order_id,address_type,full_name,phone_e164,line1,city,county,postal_code,country_code,sector,created_at)
      VALUES(?1,?2,'billing',?3,?4,?5,?6,?7,?8,?9,?10,?11)`,
        )
        .bind(
          crypto.randomUUID(),
          orderId,
          normalizedRequest.customer.name,
          phoneE164,
          normalizedRequest.customer.address,
          normalizedRequest.customer.city,
          normalizedRequest.customer.county,
          normalizedRequest.customer.postalCode,
          input.billingCountry ?? "RO",
          normalizedRequest.customer.sector,
          nowIso,
        ),
    );
  }

  let priorityWritten = false;
  for (const item of pricedItems) {
    const lineId = crypto.randomUUID();
    const base = item.workshop?.base ?? item.unitPriceBani;
    const extrasBani = (item.unitPriceBani - base) * item.quantity;
    appendAnalyticsLine(
      analyticsItems,
      item.workshop ? "personalizat" : item.sku || item.slug,
      item.workshop ? "Cutiuță muzicală personalizată" : item.productName,
      item.quantity,
      item.lineTotalBani - extrasBani,
    );
    statements.push(
      db
        .prepare(
          `
      INSERT INTO order_items (
        id, order_id, product_id, variant_id, sku, product_name, variant_name,
        melody_name, quantity, unit_price_bani, unit_discount_bani, tax_rate_bps,
        line_subtotal_bani, line_discount_bani, line_total_bani, created_at${item.workshop ? ",personalization_json,studio_configuration_id" : ",personalization_json"}
      ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16${item.workshop ? ",?17,?18" : ",?17"})
    `,
        )
        .bind(
          lineId,
          orderId,
          item.productId,
          item.variantId,
          item.sku,
          item.productName,
          item.variantName,
          item.melodyName,
          item.quantity,
          base,
          item.unitDiscountBani,
          item.taxRateBps,
          item.lineSubtotalBani - extrasBani,
          item.lineDiscountBani,
          item.lineTotalBani - extrasBani,
          nowIso,
          ...(item.workshop
            ? [item.workshop.snapshot, item.workshop.id]
            : [
                JSON.stringify({
                  magicCart: {
                    bundle: item.bundlePricing.bundle,
                    bundleName: item.bundlePricing.bundleName,
                    percent: item.bundlePricing.percent,
                    fragranceUnits: item.fragranceUnits,
                    ...(item.extraMagic?.length
                      ? {
                          extraMagic: item.extraMagic.map((e) => ({
                            ...(({ stock: _stock, ...snapshot }) => snapshot)(
                              extraQuote.options.find((o) => o.id === e.id)!,
                            ),
                            units: e.units,
                          })),
                        }
                      : {}),
                    ...(item.fragranceUnits.length && fragrance
                      ? {
                          fragrance: {
                            id: fragrance.id,
                            name: fragrance.name,
                            code: fragrance.code,
                            price: fragrance.price,
                            instruction: fragrance.instruction ?? "",
                          },
                        }
                      : {}),
                  },
                }),
              ]),
        ),
    );
    if (item.fragranceUnits.length && fragrance) {
      appendAnalyticsLine(
        analyticsItems,
        fragrance.code,
        fragrance.name,
        item.fragranceUnits.length,
        fragrance.price * item.fragranceUnits.length,
      );
      statements.push(
        db
          .prepare(
            `INSERT INTO order_items(id,order_id,item_type,service_offering_id,billing_price_id,sku,product_name,quantity,unit_price_bani,tax_rate_bps,line_subtotal_bani,line_total_bani,personalization_json) VALUES(?1,?2,'service',?3,?4,?5,?6,?7,?8,?9,?10,?10,?11)`,
          )
          .bind(
            crypto.randomUUID(),
            orderId,
            fragrance.id,
            fragrance.id + "-ron",
            fragrance.code,
            fragrance.name + " · " + item.productName,
            item.fragranceUnits.length,
            fragrance.price,
            fragrance.tax ?? 0,
            fragrance.price * item.fragranceUnits.length,
            JSON.stringify({
              parentLine: lineId,
              fragranceUnits: item.fragranceUnits,
              ...(item.workshop
                ? {
                    magicCart: {
                      fragranceUnits: item.fragranceUnits,
                      fragrance: {
                        id: fragrance.id,
                        name: fragrance.name,
                        code: fragrance.code,
                        price: fragrance.price,
                        instruction: fragrance.instruction ?? "",
                      },
                    },
                  }
                : {}),
            }),
          ),
      );
    }
    for (const selected of item.extraMagic ?? []) {
      const service = extraQuote.options.find((o) => o.id === selected.id)!;
      if (service.id === "extra-priority" && priorityWritten) continue;
      if (service.id === "extra-priority") priorityWritten = true;
      const count = service.id === "extra-priority" ? 1 : selected.units.length;
      const extraLine = crypto.randomUUID();
      appendAnalyticsLine(
        analyticsItems,
        service.physical ? service.code + "-" + item.sku : service.code,
        service.name,
        count,
        count * service.price,
      );
      statements.push(
        db
          .prepare(
            `INSERT INTO order_items(id,order_id,item_type,service_offering_id,billing_price_id,sku,product_name,quantity,unit_price_bani,tax_rate_bps,line_subtotal_bani,line_total_bani,personalization_json) VALUES(?1,?2,'service',?3,?4,?5,?6,?7,?8,?9,?10,?10,?11)`,
          )
          .bind(
            extraLine,
            orderId,
            service.id,
            service.id + "-ron",
            service.physical ? service.code + "-" + item.sku : service.code,
            service.name + (service.id === "extra-priority" ? "" : " · " + item.productName),
            count,
            service.price,
            service.tax ?? 0,
            count * service.price,
            JSON.stringify({
              parentLine: lineId,
              extraMagic: {
                id: service.id,
                units: selected.units,
                ...(selected.designs ? { designs: selected.designs } : {}),
                physical: service.physical,
                instruction: service.instruction,
              },
            }),
          ),
      );
      if (service.physical)
        statements.push(
          db
            .prepare(
              `INSERT INTO studio_material_reservations(item_id,material_id,units) SELECT ?1,r.material_id,r.units*?2 FROM (SELECT 1) LEFT JOIN studio_recipes r ON r.subject=?3`,
            )
            .bind(extraLine, count, "extra:" + service.id + ":" + item.slug),
        );
    }
    for (const service of item.workshop?.extras ?? []) {
      appendAnalyticsLine(
        analyticsItems,
        service.code,
        service.name,
        item.quantity,
        service.price * item.quantity,
      );
      statements.push(
        db
          .prepare(
            `INSERT INTO order_items(id,order_id,item_type,service_offering_id,billing_price_id,sku,product_name,quantity,unit_price_bani,tax_rate_bps,line_subtotal_bani,line_total_bani,personalization_json)
        VALUES(?1,?2,'service',?3,?4,?5,?6,?7,?8,?9,?10,?10,json_object('parentLine',?11))`,
          )
          .bind(
            crypto.randomUUID(),
            orderId,
            service.id,
            service.id + "-ron",
            service.code,
            service.name,
            item.quantity,
            service.price,
            service.tax ?? 0,
            service.price * item.quantity,
            lineId,
          ),
      );
    }
  }
  if (giftCard && cardCount) {
    appendAnalyticsLine(analyticsItems, giftCard.code, giftCard.name, cardCount, cardTotalBani);
    statements.push(
      db
        .prepare(
          `INSERT INTO order_items(id,order_id,item_type,service_offering_id,billing_price_id,sku,product_name,quantity,unit_price_bani,tax_rate_bps,line_subtotal_bani,line_total_bani,personalization_json) VALUES(?1,?2,'service',?3,?4,?5,?6,?7,?8,?9,?10,?10,?11)`,
        )
        .bind(
          crypto.randomUUID(),
          orderId,
          giftCard.id,
          giftCard.id + "-ron",
          giftCard.code,
          giftCard.name,
          cardCount,
          giftCard.price,
          giftCard.tax,
          cardTotalBani,
          JSON.stringify({ templates: input.gift?.cards?.map((card) => card.templateId) }),
        ),
    );
  }
  if (fragranceCount || extraTotalBani || pricedItems.some((item) => item.workshop?.extras.length))
    statements.push(
      db.prepare("UPDATE orders SET commerce_type='mixed' WHERE id=?1").bind(orderId),
    );

  const legacyDiscountBani = pricedItems.reduce(
    (sum, item) => sum + item.bundlePricing.legacyDiscountBani,
    0,
  );
  if (basketPromotion && legacyDiscountBani > 0) {
    statements.push(
      db
        .prepare(
          `
      INSERT INTO promotion_redemptions (
        id, promotion_id, customer_id, order_id, status, discount_bani, reserved_at
      ) VALUES (?1, ?2, ?3, ?4, 'reserved', ?5, ?6)
    `,
        )
        .bind(
          crypto.randomUUID(),
          basketPromotion.id,
          resolvedCustomerId,
          orderId,
          legacyDiscountBani,
          nowIso,
        ),
    );
  }

  if (codeEvaluation) {
    statements.push(
      db
        .prepare(
          `INSERT INTO promotion_redemptions (
             id,promotion_id,promotion_code_id,customer_id,order_id,status,discount_bani,reserved_at
           ) VALUES (?1,?2,?3,?4,?5,'reserved',?6,?7)`,
        )
        .bind(
          crypto.randomUUID(),
          codeEvaluation.promotionId,
          codeEvaluation.promotionCodeId,
          resolvedCustomerId,
          orderId,
          codeDiscountBani,
          nowIso,
        ),
    );
    if (codeEvaluation.kind === "promotion" && codeEvaluation.promotionCodeId) {
      statements.push(
        db
          .prepare(
            `UPDATE promotion_codes
             SET used_count=used_count+1,
                 status=CASE WHEN usage_limit IS NOT NULL AND used_count+1>=usage_limit
                   THEN 'consumed' ELSE status END
             WHERE id=?1 AND status='active'
               AND (usage_limit IS NULL OR used_count<usage_limit)`,
          )
          .bind(codeEvaluation.promotionCodeId),
      );
    }
    if (codeEvaluation.kind === "referral" && codeEvaluation.referralCodeId) {
      statements.push(
        db
          .prepare(
            `INSERT INTO referral_redemptions (
               id,referral_code_id,referred_customer_id,referred_order_id,
               friend_discount_bani,advocate_reward_bani,status,reserved_at,advocate_reward_kind,advocate_reward_stars
             ) VALUES (?1,?2,?3,?4,?5,?6,'reserved',?7,'stars',
               COALESCE((SELECT stars FROM magic_reward_activities WHERE code='referral_completed'),30))`,
          )
          .bind(
            crypto.randomUUID(),
            codeEvaluation.referralCodeId,
            resolvedCustomerId,
            orderId,
            codeDiscountBani,
            codeEvaluation.advocateRewardBani,
            nowIso,
          ),
        db
          .prepare(
            `UPDATE referral_codes
             SET used_count=used_count+1,
                 status=CASE WHEN used_count+1>=usage_limit THEN 'depleted' ELSE status END,
                 updated_at=?2
             WHERE id=?1 AND status='active' AND used_count<usage_limit`,
          )
          .bind(codeEvaluation.referralCodeId, nowIso),
      );
    }
  }

  const incidentRows = existingCustomer
    ? await db
        .prepare(
          `SELECT incident_type, severity FROM cod_delivery_incidents
           WHERE customer_id = ?1 AND resolved_at IS NULL
           AND created_at >= datetime('now', '-730 days')`,
        )
        .bind(resolvedCustomerId)
        .all<{ incident_type: string; severity: number }>()
    : { results: [] as Array<{ incident_type: string; severity: number }> };
  const riskPoints: Record<string, number> = {
    unclaimed: 35,
    refused: 25,
    invalid_address: 15,
    unreachable: 10,
    fraud_suspected: 60,
  };
  const riskScore = Math.min(
    100,
    incidentRows.results.reduce(
      (score, incident) =>
        score + (riskPoints[incident.incident_type] ?? 0) * Math.max(1, incident.severity),
      0,
    ),
  );
  const riskDecision =
    input.paymentMethod === "card"
      ? "allow"
      : riskScore >= 90
        ? "block"
        : riskScore >= 60
          ? "require_prepaid"
          : riskScore >= 35
            ? "review"
            : "allow";

  statements.push(
    db
      .prepare(
        `
      INSERT INTO order_events (
        id, order_id, event_type, to_status, actor_type, message, metadata_json, created_at
      ) VALUES (?1, ?2, 'order.created', 'pending', 'customer', ?3, ?4, ?5)
    `,
      )
      .bind(
        eventId,
        orderId,
        "Comandă înregistrată pe website; livrarea și plata necesită confirmare.",
        JSON.stringify({ source: "website.checkout", idempotencyKey: input.idempotencyKey }),
        nowIso,
      ),
    ...(input.declineReviewEmail
      ? [
          db
            .prepare(
              "INSERT INTO order_tags(order_id,tag,created_at) VALUES(?1,'review_email_declined',?2)",
            )
            .bind(orderId, nowIso),
        ]
      : []),
    ...(shipping.pending
      ? [
          db
            .prepare(
              `INSERT INTO order_tags (order_id, tag, created_at)
               VALUES (?1, 'shipping_quote_required', ?2)`,
            )
            .bind(orderId, nowIso),
        ]
      : []),
    ...(riskDecision !== "allow"
      ? [
          db
            .prepare(
              `INSERT INTO order_tags (order_id, tag, created_at)
               VALUES (?1, ?2, ?3)`,
            )
            .bind(orderId, `risk_${riskDecision}`, nowIso),
        ]
      : []),
    riskAssessmentStatement(db, orderId, riskScore, riskDecision, incidentRows.results, nowIso),
    db
      .prepare(
        `
      INSERT INTO outbox_events (
        id, aggregate_type, aggregate_id, event_type, destination,
        payload_json, status, available_at, created_at, updated_at
      ) VALUES (?1, 'order', ?2, 'order.created', 'admin.notification', ?3, 'pending', ?4, ?4, ?4)
    `,
      )
      .bind(
        outboxId,
        orderId,
        JSON.stringify({
          type: "order",
          severity: "info",
          title: `Comandă nouă ${orderNumber}`,
          message: `${totalQuantity} produse, ${totalBani / 100} RON; ${shipping.pending ? "livrarea necesită confirmare" : "livrare calculată"}.`,
          actionUrl: "/admin/orders",
        }),
        nowIso,
      ),
    db
      .prepare(
        `
      INSERT INTO idempotency_keys (
        id, scope, idempotency_key, request_hash, response_status, response_json,
        resource_type, resource_id, expires_at, created_at
      ) VALUES (?1, 'website.checkout', ?2, ?3, 201, ?4, 'order', ?5, ?6, ?7)
    `,
      )
      .bind(
        idempotencyId,
        input.idempotencyKey,
        requestHash,
        JSON.stringify(response),
        orderId,
        expiresAt,
        nowIso,
      ),
  );

  try {
    await db.batch(statements);
  } catch (error) {
    const racedOrder = await findExistingOrder(db, input.idempotencyKey, requestHash);
    if (racedOrder) return racedOrder;
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("STUDIO_CONFIGURATION_STALE"))
      throw new CheckoutError("Verifică din nou personalizarea", 409, "STUDIO_CONFIGURATION_STALE");
    if (message.includes("INSUFFICIENT_STOCK") || message.includes("PRODUCT_UNAVAILABLE"))
      throw new CheckoutError(
        "Stocul s-a schimbat. Verifică produsele și cantitățile din coș.",
        409,
      );
    if (message.includes("SHIPPING_QUOTE_EXPIRED"))
      throw new CheckoutError("Oferta de livrare a expirat. Recalculează livrarea.", 409);
    if (message.includes("MAGIC_STAR_REWARD_UNAVAILABLE"))
      throw new CheckoutError("Beneficiul Magic Stars nu mai este disponibil pentru comandă.", 409);
    throw error;
  }

  return { ...response, replayed: false, outboxId };
}

export async function markOrderNotificationQueued(db: D1Database, outboxId: string): Promise<void> {
  await db
    .prepare(
      `
    UPDATE outbox_events
    SET status = 'queued', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = ?1 AND status IN ('pending', 'failed')
  `,
    )
    .bind(outboxId)
    .run();
}

/** Quote pricing uses the same catalog availability and promotion rules as order placement. */
export async function checkoutSubtotal(
  db: D1Database,
  items: WebsiteOrderInput["items"],
  promotionCode?: string,
  customer?: Partial<Pick<WebsiteOrderInput["customer"], "email" | "phone">> & {
    reviewAccountId?: string;
  },
) {
  if (
    items.reduce((sum, item) => sum + item.quantity, 0) > MAX_CART_QUANTITY ||
    normalizeMagicItems(items).some((item) => item.quantity > MAX_ITEM_QUANTITY)
  )
    throw new CheckoutError("Cantitatea selectată depășește limita coșului.");
  const merged = new Map<string, number>();
  for (const item of items)
    merged.set(item.productId, (merged.get(item.productId) ?? 0) + item.quantity);
  const catalog = await loadCatalogItems(db, [...merged.keys()], customer?.reviewAccountId);
  if (catalog.length !== merged.size || catalog.some((p) => p.currency !== STORE_CURRENCY))
    throw new CheckoutError("Un produs nu mai este disponibil.", 409);
  const rules = await activeBundles(db);
  const promotion = await loadBasketPromotion(
    db,
    [...merged.entries()].reduce((n, [id, qty]) => n + (id.startsWith("studio-") ? 0 : qty), 0),
  );
  const subtotal = catalog.reduce(
    (sum, p) =>
      sum +
      magicBundlePrice(
        p.unitPriceBani,
        merged.get(p.slug)!,
        promotion?.unitPriceBani,
        !p.workshop,
        rules,
        p.slug,
      ).unitBani *
        merged.get(p.slug)!,
    0,
  );
  let codeEvaluation: Awaited<ReturnType<typeof evaluateCheckoutCode>> = null;
  try {
    codeEvaluation = await evaluateCheckoutCode(db, promotionCode, subtotal, {
      ...customer,
      cartItems: items,
    });
  } catch (error) {
    if (error instanceof PromotionCodeError) throw new CheckoutError(error.message, 409);
    throw error;
  }
  return subtotal - (codeEvaluation?.discountBani ?? 0);
}

export async function checkoutFragranceTotal(
  db: D1Database,
  items: WebsiteOrderInput["items"],
  source?: WebsiteOrderInput["purchaseSource"],
) {
  const units = normalizeMagicItems(items).reduce(
    (sum, item) => sum + item.fragranceUnits.length,
    0,
  );
  let extraTotal = 0;
  try {
    extraTotal = (await quoteExtraMagic(db, items)).total;
  } catch (error) {
    throw new CheckoutError((error as Error).message, 409);
  }
  if (!units) return extraTotal;
  const service = await readCartFragrance(db);
  if (
    !service?.available ||
    (source !== "gift_direct" &&
      items.some((item) => item.productId.startsWith("studio-") && item.fragranceUnits?.length))
  )
    throw new CheckoutError("Parfumarea nu mai este disponibilă. Verifică opțiunile din coș.", 409);
  return service.price * units + extraTotal;
}
