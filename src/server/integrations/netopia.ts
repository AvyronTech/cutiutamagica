import { importSPKI, importX509, jwtVerify } from "jose";
import { z } from "zod";
import { checkoutSettingsSchema } from "@/lib/checkout-settings";
import { credential, readSetting } from "../services/growth-settings";
import {
  fetchWithTimeout,
  ProviderError,
  readProviderJson,
  requiredSecret,
  type CommerceEnv,
} from "./provider-runtime";
import type { StripeCheckoutInput } from "./stripe";

export const netopiaReference = z.string().regex(/^[A-Za-z0-9_-]{1,120}$/);
const payment = z.object({
  ntpID: netopiaReference,
  status: z.number().int(),
  amount: z.number().positive(),
  currency: z.string().length(3),
});
const order = z.object({ orderID: z.string().uuid(), posSignature: z.string().min(1) });
export const netopiaNotification = z.object({ payment, order });
async function pos(env: CommerceEnv) {
  return (await readSetting(env.DB, "commerce.checkout", checkoutSettingsSchema))
    .netopiaPosSignature;
}
async function post(env: CommerceEnv, path: string, body: unknown) {
  const base =
    env.APP_ENV === "production"
      ? "https://secure.netopia-payments.com/api"
      : "https://secure-sandbox.netopia-payments.com";
  const response = await fetchWithTimeout(base + path, {
    method: "POST",
    redirect: "error",
    headers: {
      authorization: requiredSecret(
        (await credential(env, "netopia")) ?? undefined,
        "NETOPIA_API_KEY",
      ),
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!response.ok)
    throw new ProviderError("NETOPIA nu a confirmat operațiunea.", "NETOPIA_UNAVAILABLE");
  return readProviderJson(response);
}
export async function createNetopiaCheckout(env: CommerceEnv, input: StripeCheckoutInput) {
  const shippingAddress = await env.DB.prepare(
    "SELECT full_name, phone_e164, city, county, postal_code, line1, line2 FROM order_addresses WHERE order_id=?1 AND address_type='shipping'",
  )
    .bind(input.orderId)
    .first<Record<string, string>>();
  const billingAddress =
    (await env.DB.prepare(
      "SELECT full_name, phone_e164, city, county, postal_code, line1, line2 FROM order_addresses WHERE order_id=?1 AND address_type='billing'",
    )
      .bind(input.orderId)
      .first<Record<string, string>>()) ?? shippingAddress;
  if (!shippingAddress || !billingAddress)
    throw new ProviderError("Adresa comenzii lipsește.", "MISSING_ADDRESS", 409);
  const party = (address: Record<string, string>) => {
    const [firstName, ...rest] = address.full_name.trim().split(/\s+/);
    return {
      firstName,
      lastName: rest.join(" ") || firstName,
      email: input.customerEmail,
      phone: address.phone_e164,
      city: address.city,
      state: address.county,
      postalCode: address.postal_code || "",
      details: [address.line1, address.line2].filter(Boolean).join(", "),
      country: 642,
      countryName: "Romania",
    };
  };
  const billing = party(billingAddress),
    shipping = party(shippingAddress);
  const result = await post(env, "/payment/card/start", {
    config: {
      language: "ro",
      notifyUrl: env.PUBLIC_SITE_URL + "/api/v1/webhooks/netopia",
      redirectUrl: env.PUBLIC_SITE_URL + "/comanda?payment=return",
    },
    payment: { instrument: { type: "card" }, options: { installments: 0, bonus: 0 } },
    order: {
      orderID: input.orderId,
      posSignature: await pos(env),
      dateTime: new Date().toISOString(),
      description: input.description,
      amount: input.amountBani / 100,
      currency: input.currency,
      billing,
      shipping,
    },
  });
  const session = z
    .object({
      error: z.object({ code: z.enum(["00", "101"]) }).optional(),
      payment: z.object({ ntpID: netopiaReference, paymentURL: z.string().url() }),
    })
    .parse(result);
  return { id: session.payment.ntpID, url: session.payment.paymentURL };
}
export async function verifyNetopia(
  env: CommerceEnv,
  token: string | null,
  bytes: Uint8Array<ArrayBuffer>,
) {
  if (!token) return false;
  const cert = await credential(env, "netopia_public_key"),
    audience = await pos(env);
  if (!cert || !audience) return false;
  try {
    const algs = ["RS256", "RS384", "RS512"];
    const { payload } = await jwtVerify(
      token,
      async (header) => {
        if (!algs.includes(header.alg)) throw Error("Invalid algorithm");
        return cert.includes("BEGIN CERTIFICATE")
          ? importX509(cert, header.alg)
          : importSPKI(cert, header.alg);
      },
      { issuer: "NETOPIA Payments", audience, algorithms: algs },
    );
    return (
      payload.sub ===
      btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-512", bytes))))
    );
  } catch {
    return false;
  }
}
export async function confirmedNetopiaStatus(
  env: CommerceEnv,
  notice: z.infer<typeof netopiaNotification>,
) {
  const signature = await pos(env);
  if (notice.order.posSignature !== signature)
    throw new ProviderError("POS diferit.", "PAYMENT_MISMATCH", 409);
  const raw = await post(env, "/operation/status", {
    posID: signature,
    ntpID: notice.payment.ntpID,
    orderID: notice.order.orderID,
  });
  const data = netopiaNotification
    .extend({ error: z.object({ code: z.string() }).optional() })
    .parse(raw);
  if (
    ([3, 5].includes(data.payment.status) && data.error && data.error.code !== "00") ||
    data.order.orderID !== notice.order.orderID ||
    data.order.posSignature !== signature ||
    data.payment.ntpID !== notice.payment.ntpID ||
    data.payment.amount !== notice.payment.amount ||
    data.payment.currency !== notice.payment.currency ||
    data.payment.status !== notice.payment.status
  )
    throw new ProviderError("Confirmarea NETOPIA este în verificare.", "PAYMENT_MISMATCH", 409);
  return data.payment;
}
