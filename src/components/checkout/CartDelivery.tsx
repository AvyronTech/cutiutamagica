import { lazy, Suspense, useEffect, useState } from "react";
import { ChevronDown, Truck } from "lucide-react";
import { CheckoutDelivery, type DeliveryOffer } from "@/components/site/CheckoutDelivery";
import { canQuoteDelivery, type DeliveryQuoteRequest } from "@/lib/order-contracts";
import type { CommercePublicConfig } from "@/lib/commerce-operations-contracts";
import { emptyGift, giftShippingCustomer } from "@/lib/gift-mode";
import { isBucharest, sectorFromPostalCode } from "@/lib/bucharest-sector";
import type { EasyboxLocker } from "@/lib/easybox";
import { useCheckoutProgress } from "@/lib/use-checkout-progress";

const EasyboxPicker = lazy(() =>
  import("@/components/site/EasyboxPicker").then((module) => ({ default: module.EasyboxPicker })),
);
const fields = [
  { key: "name", ro: "Nume complet", en: "Full name", autoComplete: "name", maxLength: 120 },
  { key: "email", ro: "E-mail", en: "Email", autoComplete: "email", maxLength: 254 },
  { key: "phone", ro: "Telefon", en: "Phone", autoComplete: "tel", maxLength: 30 },
  { key: "county", ro: "Județ", en: "County", autoComplete: "address-level1", maxLength: 120 },
  {
    key: "city",
    ro: "Localitate",
    en: "Town or city",
    autoComplete: "address-level2",
    maxLength: 120,
  },
  {
    key: "address",
    ro: "Stradă și număr",
    en: "Street and number",
    autoComplete: "street-address",
    maxLength: 300,
  },
  {
    key: "postalCode",
    ro: "Cod poștal (opțional)",
    en: "Postcode (optional)",
    autoComplete: "postal-code",
    maxLength: 20,
  },
] as const;

export function CartDelivery({
  config,
  items,
  merchandiseBani,
  promotionCode,
  account,
  english,
  onPrice,
  onEmailChange,
  money,
}: {
  config: CommercePublicConfig | undefined;
  items: DeliveryQuoteRequest["items"];
  merchandiseBani: number;
  promotionCode: string | undefined;
  account: { id: string; email: string; displayName: string } | null | undefined;
  english: boolean;
  onPrice: (bani: number | null) => void;
  onEmailChange: (email: string) => void;
  money: (bani: number) => string;
}) {
  const t = (ro: string, en: string) => (english ? en : ro);
  const [started, setStarted] = useState(false);
  const [customer, setCustomer] = useState({
    name: account?.displayName ?? "",
    email: account?.email ?? "",
    phone: "",
    county: "",
    city: "",
    address: "",
    postalCode: "",
    notes: "",
    sector: 0,
  });
  const [gift, setGift] = useState(emptyGift);
  const [method, setMethod] = useState<"home_delivery" | "easybox">("home_delivery");
  const [paymentMethod, setPaymentMethod] = useState<DeliveryQuoteRequest["paymentMethod"]>();
  const [courier, setCourier] = useState("");
  const [locker, setLocker] = useState<EasyboxLocker | null>(null);
  const [quote, setQuote] = useState<{ offer: DeliveryOffer; context: string } | null>(null);
  const shipping = config?.shipping;
  const shippingOption = shipping?.easyboxEnabled ? method : "home_delivery";
  const progress = useCheckoutProgress(
    {
      customer,
      shippingOption: shipping ? shippingOption : undefined,
      shippingCourier: courier,
      easyboxLocker: locker,
    },
    (draft) => {
      if (draft.customer) {
        setCustomer((current) => ({ ...current, ...draft.customer }));
        if (draft.customer.email) onEmailChange(draft.customer.email);
      }
      if (draft.gift) setGift(draft.gift);
      if (draft.shippingOption) setMethod(draft.shippingOption);
      if (draft.shippingCourier) setCourier(draft.shippingCourier);
      if (draft.paymentMethod && draft.paymentMethod !== "bank_transfer")
        setPaymentMethod(draft.paymentMethod);
      if (draft.easyboxLocker)
        setLocker({ ...draft.easyboxLocker, postalCode: draft.easyboxLocker.postalCode ?? null });
    },
    account?.id,
    started,
  );
  const request: DeliveryQuoteRequest = {
    customer,
    gift,
    items,
    paymentMethod: paymentMethod ?? (config?.payments.options.length ? "card" : "cash_on_delivery"),
    shippingOption,
    easyboxLockerId: shippingOption === "easybox" ? locker?.id : undefined,
    promotionCode,
  };
  const address = giftShippingCustomer(customer, gift);
  const destination = shippingOption === "easybox" && locker ? locker : address;
  const showSector =
    !(gift.enabled && gift.directDelivery) &&
    isBucharest(destination.city, destination.county) &&
    !sectorFromPostalCode(
      shippingOption === "easybox" ? (locker?.postalCode ?? "") : customer.postalCode,
    );
  const valid = progress.ready && Boolean(shipping) && canQuoteDelivery(request);
  const live = shipping?.liveQuotesEnabled || shippingOption === "easybox";
  const context = JSON.stringify([request, merchandiseBani]);
  const activeOffer =
    quote?.context === context && Date.parse(quote.offer.expiresAt) > Date.now()
      ? quote.offer
      : null;
  const confirmedRate =
    !valid || !shipping
      ? null
      : live
        ? activeOffer
          ? Math.round(activeOffer.price * 100)
          : null
        : shipping.requiresConfirmation || shipping.standardPrice == null
          ? null
          : shipping.freeOver != null && merchandiseBani >= Math.round(shipping.freeOver * 100)
            ? 0
            : Math.round(shipping.standardPrice * 100);
  useEffect(() => onPrice(confirmedRate), [confirmedRate, onPrice]);
  useEffect(() => {
    if (!quote) return;
    const timeout = setTimeout(
      () => setQuote(null),
      Math.max(0, Date.parse(quote.offer.expiresAt) - Date.now()),
    );
    return () => clearTimeout(timeout);
  }, [quote]);

  return (
    <details
      className="magic-cart-delivery-panel"
      onToggle={(event) => {
        if (event.currentTarget.open) setStarted(true);
      }}
    >
      <summary>
        <span className="magic-cart-delivery-icon">
          <Truck size={20} aria-hidden />
        </span>
        <span>
          <strong>{t("Livrare", "Delivery")}</strong>
          <small>{t("Adresa și tariful de expediere", "Address and delivery cost")}</small>
        </span>
        <ChevronDown size={18} aria-hidden className="magic-cart-delivery-chevron" />
      </summary>
      {!progress.ready ? (
        <p className="magic-cart-delivery-body" role="status">
          {t("Încărcăm datele de livrare…", "Loading delivery details…")}
        </p>
      ) : (
        <div className="magic-cart-delivery-body">
          <div className="magic-cart-delivery-fields">
            {fields.map(({ key, ro, en, autoComplete, maxLength }) => (
              <label key={key} className={key === "address" ? "magic-cart-address" : undefined}>
                {t(ro, en)}
                <input
                  name={key}
                  type={key === "email" ? "email" : key === "phone" ? "tel" : "text"}
                  autoComplete={`section-buyer ${autoComplete}`}
                  maxLength={maxLength}
                  value={customer[key]}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    setCustomer((before) => ({
                      ...before,
                      [key]: value,
                      ...(key === "postalCode" && sectorFromPostalCode(value) ? { sector: 0 } : {}),
                    }));
                    if (key === "email")
                      onEmailChange(event.currentTarget.validity.valid ? value : "");
                  }}
                />
              </label>
            ))}
            {showSector && (
              <label>
                {t("Sector", "District")}
                <select
                  name="sector"
                  value={customer.sector}
                  onChange={(event) => {
                    const sector = Number(event.currentTarget.value);
                    setCustomer((before) => ({ ...before, sector }));
                  }}
                >
                  <option value={0}>{t("Alege sectorul", "Select district")}</option>
                  {[1, 2, 3, 4, 5, 6].map((sector) => (
                    <option key={sector}>{sector}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {gift.enabled && gift.directDelivery && (
            <p>
              {t(
                "Livrarea folosește adresa destinatarului aleasă la finalizarea comenzii.",
                "Delivery uses the recipient address selected at checkout.",
              )}
            </p>
          )}
          {shipping?.easyboxEnabled && (
            <fieldset className="magic-cart-delivery-method">
              <legend>{t("Metodă de livrare", "Delivery method")}</legend>
              <label>
                <input
                  type="radio"
                  name="cart-delivery-method"
                  checked={shippingOption === "home_delivery"}
                  onChange={() => {
                    setMethod("home_delivery");
                    setCourier("");
                  }}
                />
                {t("Curier la adresă", "Courier to your address")}
              </label>
              <label>
                <input
                  type="radio"
                  name="cart-delivery-method"
                  checked={shippingOption === "easybox"}
                  onChange={() => {
                    setMethod("easybox");
                    setCourier("");
                  }}
                />
                SAMEDAY Easybox
              </label>
            </fieldset>
          )}
          {shippingOption === "easybox" && (
            <Suspense
              fallback={
                <p role="status">{t("Încărcăm punctele Easybox…", "Loading locker locations…")}</p>
              }
            >
              <EasyboxPicker
                selected={locker}
                searchHint={address.city.trim() || address.county.trim()}
                onSelect={(selected) => setLocker(selected)}
              />
            </Suspense>
          )}
          {live && (shippingOption !== "easybox" || locker) && (
            <CheckoutDelivery
              key={context}
              request={request}
              selected={activeOffer?.id}
              preferredCourier={courier}
              onSelect={(offer) => {
                setCourier(offer.courier);
                setQuote({ offer, context });
              }}
              autoSelectBestOffer
              showIncompleteHint={false}
            />
          )}
          <p className="magic-cart-delivery-status" role="status">
            {confirmedRate != null
              ? confirmedRate === 0
                ? t(
                    "Livrare gratuită. Totalul a fost actualizat.",
                    "Free delivery. Your total is up to date.",
                  )
                : t(
                    `Livrare ${money(confirmedRate)}. Totalul a fost actualizat.`,
                    `Delivery ${money(confirmedRate)}. Your total is up to date.`,
                  )
              : !valid
                ? t(
                    "Completează datele pentru a vedea totalul cu livrare.",
                    "Enter your details to see the total with delivery.",
                  )
                : !live
                  ? t(
                      "Tariful de livrare se confirmă la finalizarea comenzii.",
                      "The delivery cost will be confirmed at checkout.",
                    )
                  : ""}
          </p>
        </div>
      )}
    </details>
  );
}
