import { CART_WITH_ARTWORK_MAX_BYTES } from "@/lib/magic-card-order";
import { readGiftCard } from "../services/gift-card";
import { SAMEDAY_EAWB_PROVIDER } from "@/lib/sameday-eawb";
import { giftShippingCustomer } from "@/lib/gift-mode";
import { websiteOrderInputSchema } from "@/lib/order-contracts";
import { boundedJson } from "./bounded-json";
import { CheckoutError, checkoutSubtotal, checkoutFragranceTotal } from "../db/order.repository";
import { credential } from "../services/growth-settings";
import { shippingFingerprint } from "../services/shipping-fingerprint";
import { digestHex, ProviderError, type CommerceEnv } from "../integrations/provider-runtime";
import {
  listSmartShipEasyboxes,
  quoteSmartShip,
  resolveSmartShipCity,
  smartShipParcelWeightKg,
} from "../integrations/smartship";
import type { EasyboxLocker } from "@/lib/easybox";
import { deliverySector, isBucharest, sectorFromPostalCode } from "@/lib/bucharest-sector";
import { checkoutHomeCourier } from "../services/smartship-couriers";
import { currentReviewer } from "../review-accounts";
const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "cache-control": "no-store" } });

const RECOVERABLE_QUOTE_ERRORS = new Set([
  "SMARTSHIP_QUOTE_FAILED",
  "PROVIDER_TIMEOUT",
  "PROVIDER_NETWORK_ERROR",
  "PROVIDER_INVALID_RESPONSE",
  "LOCATION_UNAVAILABLE",
]);

function searchKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function lockerScore(locker: EasyboxLocker, query: string): number {
  const city = searchKey(locker.city);
  const county = searchKey(locker.county);
  const name = searchKey(locker.name);
  const address = searchKey(locker.address);
  if (city === query) return 0;
  if (city.startsWith(query)) return 1;
  if (name.startsWith(query)) return 2;
  if (`${city} ${county}`.includes(query)) return 3;
  if (`${name} ${address} ${city} ${county}`.includes(query)) return 4;
  return 99;
}

async function handleEasyboxList(request: Request, env: CommerceEnv): Promise<Response> {
  if (request.method !== "GET") return json({ error: { message: "Cerere nepermisă." } }, 405);
  const url = new URL(request.url);
  const query = searchKey(url.searchParams.get("q") ?? "");
  if (query.length < 2)
    return json({ error: { message: "Scrie localitatea sau adresa dorită." } }, 400);
  const policy = await env.DB.prepare(
    "SELECT easybox_enabled, validation_status FROM shipping_policy_configs WHERE code='RO_STANDARD'",
  ).first<Record<string, string | number | null>>();
  if (
    !policy ||
    policy.validation_status !== "verified" ||
    Number(policy.easybox_enabled) !== 1 ||
    !(await credential(env, "smartship"))
  )
    return json({ error: { message: "Livrarea Easybox nu este activă momentan." } }, 409);

  const rateKey = `easybox:rate:${await digestHex("SHA-256", request.headers.get("cf-connecting-ip") ?? "local")}:${new Date().toISOString().slice(0, 16)}`;
  const count = Number((await env.CACHE.get(rateKey)) ?? 0);
  if (count >= 30)
    return json(
      { error: { message: "Te rugăm să aștepți puțin înainte de o nouă căutare." } },
      429,
    );
  await env.CACHE.put(rateKey, String(count + 1), { expirationTtl: 120 });

  const lockers = (await listSmartShipEasyboxes(env))
    .map((locker) => ({ locker, score: lockerScore(locker, query) }))
    .filter(({ score }) => score < 99)
    .sort(
      (left, right) =>
        left.score - right.score ||
        left.locker.city.localeCompare(right.locker.city, "ro") ||
        left.locker.name.localeCompare(right.locker.name, "ro"),
    )
    .slice(0, 80)
    .map(({ locker }) => locker);
  return json({ data: lockers });
}

export async function handleShippingCheckout(
  request: Request,
  env: CommerceEnv,
): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  if (path === "/api/v1/shipping/easyboxes") {
    try {
      return await handleEasyboxList(request, env);
    } catch (error) {
      console.error("shipping.easybox_list_failed", {
        code: error instanceof ProviderError ? error.code : "EASYBOX_LIST_FAILED",
      });
      return json(
        {
          error: {
            message:
              error instanceof ProviderError && error.status < 500
                ? error.message
                : "Harta Easybox nu este disponibilă momentan. Încearcă din nou.",
          },
        },
        error instanceof ProviderError ? error.status : 503,
      );
    }
  }
  if (path !== "/api/v1/shipping/quotes") return null;
  if (request.method !== "POST") return json({ error: { message: "Cerere nepermisă." } }, 405);
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return json({ error: { message: "Cerere nepermisă." } }, 403);
  try {
    const raw = (await boundedJson(request, CART_WITH_ARTWORK_MAX_BYTES)) as Record<
      string,
      unknown
    >;
    const input = websiteOrderInputSchema.safeParse({
      ...raw,
      idempotencyKey: crypto.randomUUID(),
      checkoutConsentAccepted: true,
      checkoutConsentVersion: "quote",
    });
    if (!input.success)
      return json(
        {
          error: {
            message: input.error.issues.some((issue) => issue.path.join(".") === "customer.sector")
              ? "Alege sectorul pentru livrarea în București."
              : "Completează datele de contact și adresa pentru a calcula livrarea.",
          },
        },
        400,
      );
    if (!["home_delivery", "easybox"].includes(input.data.shippingOption))
      return json(
        {
          error: { message: "Completează datele de contact și adresa pentru a calcula livrarea." },
        },
        400,
      );
    const policy = await env.DB.prepare(
      "SELECT * FROM shipping_policy_configs WHERE code='RO_STANDARD'",
    ).first<Record<string, string | number | null>>();
    if (
      !policy ||
      policy.validation_status !== "verified" ||
      (input.data.shippingOption === "home_delivery" && policy.use_live_quotes !== 1) ||
      (input.data.shippingOption === "easybox" &&
        (policy.easybox_enabled !== 1 || policy.locker_price_bani == null)) ||
      !(await credential(env, "smartship"))
    )
      return json({ error: { message: "Estimarea livrării nu este disponibilă momentan." } }, 409);
    const rateKey = `shipping:rate:${await digestHex("SHA-256", request.headers.get("cf-connecting-ip") ?? "local")}:${new Date().toISOString().slice(0, 16)}`;
    const count = Number((await env.CACHE.get(rateKey)) ?? 0);
    if (count >= 6)
      return json(
        { error: { message: "Te rugăm să aștepți un minut înainte de o nouă estimare." } },
        429,
      );
    await env.CACHE.put(rateKey, String(count + 1), { expirationTtl: 120 });
    const account = await currentReviewer(request, env);
    const total = await checkoutSubtotal(env.DB, input.data.items, input.data.promotionCode, {
      ...input.data.customer,
      reviewAccountId: account?.id,
    });
    const cardCount = input.data.gift?.cards?.length ?? 0;
    const giftCard = cardCount ? await readGiftCard(env.DB) : null;
    if (cardCount && !giftCard?.available)
      throw new ProviderError(
        "Felicitările nu sunt disponibile momentan.",
        "GIFT_CARD_UNAVAILABLE",
        409,
      );
    const fragranceTotal =
      (await checkoutFragranceTotal(env.DB, input.data.items, input.data.purchaseSource)) +
      cardCount * (giftCard?.price ?? 0);
    const customer = giftShippingCustomer(input.data.customer, input.data.gift);
    const selectedLocker =
      input.data.shippingOption === "easybox"
        ? (await listSmartShipEasyboxes(env)).find(
            (locker) => locker.id === input.data.easyboxLockerId,
          )
        : null;
    if (input.data.shippingOption === "easybox" && !selectedLocker)
      throw new ProviderError(
        "Easybox-ul ales nu mai este disponibil. Alege un alt punct.",
        "EASYBOX_NOT_AVAILABLE",
        409,
      );
    if (
      selectedLocker?.supportsCashOnDelivery === false &&
      input.data.paymentMethod === "cash_on_delivery"
    )
      throw new ProviderError(
        "Acest easybox nu acceptă plata la ridicare. Alege plata online sau un alt punct.",
        "EASYBOX_COD_UNAVAILABLE",
        409,
      );
    const qty = input.data.items.reduce(
      (sum, item) =>
        sum +
        item.quantity +
        (item.extras ?? [])
          .filter((e) => e.id === "extra-body" || e.id === "extra-mechanism")
          .reduce((n, e) => n + e.units.length, 0),
      0,
    );
    const destination = selectedLocker ?? customer;
    const recipientSector = deliverySector(
      destination.city,
      destination.county,
      selectedLocker && sectorFromPostalCode(selectedLocker.postalCode ?? "") ? 0 : customer.sector,
      selectedLocker?.postalCode ?? customer.postalCode,
    );
    if (isBucharest(destination.city, destination.county) && !recipientSector)
      throw new ProviderError(
        "Alege sectorul de livrare pentru București înainte de calcularea tarifului.",
        "SMARTSHIP_SECTOR_REQUIRED",
        409,
      );
    let quotes: Array<{
      courierId: number;
      courierName: string;
      costRon: number;
      deliveryDate: string | null;
      ownContract: boolean;
    }>;
    let fixedFallback = false;
    if (selectedLocker) {
      // The store's configured Easybox tariff is independent of the merchant's
      // eAWB contract. SmartShip supplies the locker directory for now.
      quotes = [
        {
          courierId: 0,
          courierName: "SAMEDAY Easybox",
          costRon: Number(policy.locker_price_bani) / 100,
          deliveryDate: null,
          ownContract: false,
        },
      ];
    } else {
      if (
        !policy.sender_name ||
        !policy.sender_address ||
        !policy.sender_phone ||
        !policy.sender_city_id ||
        Number(policy.default_weight_g) <= 0 ||
        Number(policy.default_length_cm) <= 0 ||
        Number(policy.default_width_cm) <= 0 ||
        Number(policy.default_height_cm) <= 0
      )
        throw new Error("SENDER_INCOMPLETE");
      try {
        const cityId = await resolveSmartShipCity(env, destination.county, destination.city);
        quotes = await quoteSmartShip(env, {
          sender: {
            name: String(policy.sender_name),
            address: String(policy.sender_address),
            email: String(policy.sender_email || ""),
            phone: String(policy.sender_phone),
            cityId: Number(policy.sender_city_id),
            country: "RO",
            sector: Number(policy.sender_sector || 0),
          },
          recipient: {
            name: customer.name,
            address: customer.address,
            email: customer.email,
            phone: customer.phone,
            cityId,
            country: "RO",
            sector: recipientSector,
          },
          content: {
            packageContent: "Cutiuțe muzicale",
            parcels: 1,
            weightKg: smartShipParcelWeightKg(Number(policy.default_weight_g), qty),
            lengthCm: Number(policy.default_length_cm),
            widthCm: Number(policy.default_width_cm),
            heightCm: Number(policy.default_height_cm) * qty,
            cashOnDeliveryRon:
              input.data.paymentMethod === "cash_on_delivery" ? (total + fragranceTotal) / 100 : 0,
          },
        });
      } catch (error) {
        if (!(error instanceof ProviderError) || !RECOVERABLE_QUOTE_ERRORS.has(error.code))
          throw error;
        const fallbackBani = policy.standard_price_bani;
        if (fallbackBani == null || Number(fallbackBani) < 0) throw error;
        fixedFallback = true;
        console.warn("shipping.quote_fixed_fallback", { code: error.code });
        quotes = [
          {
            courierId: 0,
            courierName: "Curier la adresă",
            costRon: Number(fallbackBani) / 100,
            deliveryDate: null,
            ownContract: false,
          },
        ];
      }
    }
    const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();
    const hash = await shippingFingerprint(input.data, total);
    const free = policy.free_over_bani != null && total >= Number(policy.free_over_bani);
    const isHomeDelivery = input.data.shippingOption === "home_delivery";
    const rankedQuotes = quotes.sort((left, right) => left.costRon - right.costRon);
    const eligibleQuotes =
      isHomeDelivery && !fixedFallback
        ? rankedQuotes
            .flatMap((quote) => {
              const courierName = checkoutHomeCourier(quote.courierId, quote.courierName);
              return courierName ? [{ ...quote, courierName }] : [];
            })
            // Keep the cheapest contract returned for each storefront courier.
            .filter(
              (quote, index, all) =>
                all.findIndex((candidate) => candidate.courierName === quote.courierName) === index,
            )
        : rankedQuotes;
    const offers = eligibleQuotes.map((quote) => {
      const rateBani = Math.round(quote.costRon * 100);
      return {
        id: crypto.randomUUID(),
        courier: quote.courierName,
        rate: rateBani / 100,
        price: free ? 0 : rateBani / 100,
        estimate: quote.deliveryDate,
        expiresAt,
        courierId: quote.courierId,
        ownContract: quote.ownContract,
        fixedFallback,
      };
    });
    if (!offers.length)
      return json(
        {
          error: {
            message:
              input.data.shippingOption === "easybox"
                ? "Nu avem o ofertă Easybox pentru punctul ales. Alege un alt punct sau contactează-ne."
                : "Curierii noștri nu au returnat o ofertă pentru această adresă. Verifică datele sau contactează-ne.",
          },
        },
        409,
      );
    await env.DB.batch(
      offers.map((o) =>
        env.DB.prepare(
          `INSERT INTO shipping_quotes(
             id,provider,method_code,courier_id,courier_name,locker_id,amount_bani,currency,
             own_contract,request_hash,expires_at,delivery_estimate,locker_name,locker_address,
             locker_city,locker_county,locker_postal_code,locker_latitude,locker_longitude,
             recipient_sector
           ) VALUES(
             ?1,?2,?3,?4,?5,?6,?7,'RON',?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19
           )`,
        ).bind(
          o.id,
          selectedLocker ? SAMEDAY_EAWB_PROVIDER : fixedFallback ? "fixed_fallback" : "smartship",
          input.data.shippingOption,
          o.courierId || null,
          o.courier,
          selectedLocker ? String(selectedLocker.id) : null,
          Math.round(o.price * 100),
          o.ownContract ? 1 : 0,
          hash,
          expiresAt,
          o.estimate,
          selectedLocker?.name ?? null,
          selectedLocker?.address ?? null,
          selectedLocker?.city ?? null,
          selectedLocker?.county ?? null,
          selectedLocker?.postalCode ?? null,
          selectedLocker?.latitude ?? null,
          selectedLocker?.longitude ?? null,
          recipientSector,
        ),
      ),
    );
    return json({ data: offers.map(({ courierId: _id, ownContract: _own, ...offer }) => offer) });
  } catch (error) {
    const providerError = error instanceof ProviderError ? error : null;
    const checkoutError = error instanceof CheckoutError ? error : null;
    const safe = Boolean(checkoutError || (providerError && providerError.status < 500));
    if (safe) {
      console.warn("shipping.quote_rejected", {
        code: checkoutError ? "INVALID_CART" : providerError!.code,
      });
    } else {
      console.error("shipping.quote_failed", {
        code: providerError?.code ?? "QUOTE_FAILED",
      });
    }
    return json(
      {
        error: {
          message: safe
            ? (checkoutError ?? providerError)!.message
            : "Nu am putut calcula livrarea acum. Poți încerca din nou sau folosi opțiunea de livrare afișată.",
        },
      },
      checkoutError?.status ?? (safe ? providerError!.status : 503),
    );
  }
}
