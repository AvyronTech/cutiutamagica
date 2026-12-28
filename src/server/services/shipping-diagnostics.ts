import type { AdminShippingMethod } from "@/lib/admin-contracts";

export function deliveryCountries(value: unknown): string[] {
  try {
    const countries: unknown = JSON.parse(String(value));
    if (
      Array.isArray(countries) &&
      countries.length &&
      countries.every((v) => typeof v === "string" && /^[A-Z]{2}$/.test(v))
    )
      return countries;
  } catch {
    /* Missing or invalid settings default to domestic shipping. */
  }
  return ["RO"];
}

export function checkoutDelivery(policy: Record<string, unknown>, smartship: boolean) {
  const verified = smartship && policy.validation_status === "verified";
  return {
    liveQuotesEnabled: verified && Number(policy.use_live_quotes) === 1,
    easyboxEnabled:
      verified && Number(policy.easybox_enabled) === 1 && policy.locker_price_bani != null,
  };
}

// A stored configuration is not a health check. Only real SmartShip quotes
// and issued labels after the most recent credential replacement count.
export async function shippingDiagnostics(db: D1Database, workerKey: boolean) {
  const row =
    (await db
      .prepare(
        `SELECT p.validation_status,p.allowed_countries_json,p.easybox_enabled,p.locker_price_bani,p.use_live_quotes,
    c.status,c.last_healthcheck_at,k.updated_at AS key_updated,k.check_status,
    (SELECT MAX(created_at) FROM shipping_quotes WHERE provider='smartship' AND courier_id>0) AS quote_at,
    (SELECT MAX(created_at) FROM shipments WHERE provider='smartship' AND length(trim(awb))>0) AS awb_at
    FROM (SELECT 1) base
    LEFT JOIN shipping_policy_configs p ON p.code='RO_STANDARD'
    LEFT JOIN provider_configurations c ON c.provider='smartship' AND c.environment='production' AND c.capability='shipping'
    LEFT JOIN integration_credentials k ON k.provider='smartship'`,
      )
      .first<Record<string, string | number | null>>()) ?? {};
  const configured = workerKey || Boolean(row.key_updated);
  const delivery = checkoutDelivery(row, configured);
  const since = row.key_updated ? Date.parse(String(row.key_updated)) : 0;
  const lastActivity =
    [row.quote_at, row.awb_at]
      .filter((value): value is string => typeof value === "string" && Date.parse(value) >= since)
      .sort()
      .at(-1) ?? null;
  const checked = row.last_healthcheck_at && Date.parse(String(row.last_healthcheck_at)) >= since;
  const status =
    row.status === "disabled"
      ? "disabled"
      : !configured
        ? "setup_required"
        : row.status === "degraded" || row.check_status === "failed"
          ? "degraded"
          : row.check_status === "verified" || (row.status === "active" && checked)
            ? "active"
            : lastActivity && Date.parse(lastActivity) >= Date.now() - 30 * 86400000
              ? "operational"
              : delivery.easyboxEnabled || delivery.liveQuotesEnabled
                ? "checkout_enabled"
                : "configured";
  return {
    ...delivery,
    international: deliveryCountries(row.allowed_countries_json).some((code) => code !== "RO"),
    status,
    lastActivity,
    configured,
    verified: row.validation_status === "verified",
    lockerPriceSet: row.locker_price_bani != null,
    checkedAt: checked ? String(row.last_healthcheck_at) : null,
  };
}

export function shippingMethodDiagnostic(
  method: AdminShippingMethod,
  d: Awaited<ReturnType<typeof shippingDiagnostics>>,
) {
  const result = (name: string, status: string, description: string) => ({
    ...method,
    name,
    status,
    description,
  });
  if (method.code === "manual-pickup")
    return result("Ridicare personală", "unavailable", "Nu se oferă în checkout.");
  if (method.code === "smartship-international") {
    if (!d.international)
      return result(
        method.name,
        "inactive",
        "Politica magazinului permite livrări doar în România.",
      );
    return result(
      method.name,
      method.status,
      "Verifică oferta și destinațiile permise de politica de transport.",
    );
  }
  const home = method.code === "sameday-home" || method.code === "smartship-home";
  const locker = method.code === "sameday-easybox" || method.code === "smartship-locker";
  if (!home && !locker)
    return result(method.name, method.status, method.provider + " · " + method.type);
  const name =
    method.code === "sameday-easybox"
      ? "SAMEDAY easybox"
      : method.code === "sameday-home"
        ? "SAMEDAY la adresă"
        : method.code === "smartship-locker"
          ? "Lista easybox prin SmartShip"
          : method.name;
  if (!d.configured || !d.verified)
    return result(
      name,
      "setup_required",
      !d.configured ? "Lipsește cheia SmartShip." : "Politica de livrare nu este validată.",
    );
  if (locker && !d.lockerPriceSet && !d.easyboxEnabled)
    return result(name, "setup_required", "Lipsește tariful de locker.");
  if (!(home ? d.liveQuotesEnabled : d.easyboxEnabled))
    return result(
      name,
      "disabled",
      home ? "Cotațiile live sunt oprite." : "Opțiunea easybox este oprită.",
    );
  if (d.status === "degraded" || d.status === "disabled" || method.status === "inactive")
    return result(name, "degraded", "Verifică starea serviciului și politica de livrare.");
  if (home)
    return result(
      name,
      "on_quote",
      method.code === "sameday-home"
        ? "Prin SmartShip, numai dacă există ofertă pentru adresă. Tarif separat de abonament."
        : "Ofertele depind de adresă și de colet.",
    );
  return result(
    name,
    "checkout_enabled",
    method.code === "sameday-easybox"
      ? "Destinație aleasă în checkout. AWB în portalul SAMEDAY."
      : "SmartShip furnizează lista de lockere pentru checkout.",
  );
}
