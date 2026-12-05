import {
  checkoutSettingsSchema,
  type CheckoutOption,
  type CheckoutSettings,
  type PaymentProvider,
} from "@/lib/checkout-settings";
import { credential, readSetting } from "./growth-settings";
import { financeSettingsSchema } from "@/lib/growth-contracts";
import type { CommerceEnv } from "../integrations/provider-runtime";
export function paymentEnvironment(env: CommerceEnv) {
  return env.APP_ENV === "production" ? "production" : "sandbox";
}
export const adapterReady: Record<PaymentProvider, boolean> = {
  stripe: true,
  revolut_pay: true,
  netopia: true,
};
export async function checkoutReadiness(env: CommerceEnv, proposed?: CheckoutSettings) {
  const settings =
    proposed ?? (await readSetting(env.DB, "commerce.checkout", checkoutSettingsSchema));
  const environment = paymentEnvironment(env);
  const finance = await readSetting(env.DB, "finance", financeSettingsSchema);
  const [stripe, stripeWebhook, revolut, revolutWebhook, netopia, netopiaKey] = await Promise.all([
    credential(env, "stripe"),
    credential(env, "stripe_webhook"),
    credential(env, "revolut_merchant"),
    credential(env, "revolut_merchant_webhook"),
    credential(env, "netopia"),
    credential(env, "netopia_public_key"),
  ]);
  const configured = {
    stripe: Boolean(
      stripe &&
      stripeWebhook &&
      (environment !== "production" || Boolean(finance.stripeAccount)) &&
      ["sk", "rk"].some((kind) =>
        stripe.startsWith(`${kind}_${environment === "production" ? "live" : "test"}_`),
      ),
    ),
    revolut_pay: Boolean(revolut && revolutWebhook),
    netopia: Boolean(netopia && netopiaKey && settings.netopiaPosSignature),
  };
  const options: CheckoutOption[] = [];
  const definitions: CheckoutOption[] = [
    {
      id: "stripe",
      label: "Plată online cu cardul",
      description: "Card sau portofel digital, într-o pagină de plată securizată",
    },
    {
      id: "revolut_pay",
      label: "Revolut Pay",
      description: "Continuă în pagina securizată Revolut",
    },
    {
      id: "netopia",
      label: "Card prin NETOPIA",
      description: "Plată securizată prin NETOPIA Payments",
    },
  ];
  for (const option of definitions) {
    const config = settings[option.id];
    if (
      adapterReady[option.id] &&
      configured[option.id] &&
      config.enabled &&
      config.environment === environment &&
      config.acceptanceTestReference
    )
      options.push(option);
  }
  return { settings, environment, configured, options, adapterReady };
}
