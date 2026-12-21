import { storeText, isEnglishStore } from "@/i18n/storefront";
import { recommendedDelivery } from "@/lib/delivery-recommendation";
import { storefrontRequest } from "@/lib/storefront-request";
import { useCallback, useEffect, useRef, useState } from "react";
import { canQuoteDelivery, type DeliveryQuoteRequest } from "@/lib/order-contracts";
export type DeliveryOffer = {
  id: string;
  courier: string;
  price: number;
  rate?: number;
  estimate: string | null;
  expiresAt: string;
  fixedFallback?: boolean;
};

const courierBrands: Record<string, string> = {
  "FAN Courier": "fan",
  Cargus: "cargus",
  DPD: "dpd",
  SAMEDAY: "sameday",
};
const ron = new Intl.NumberFormat("ro-RO", { style: "currency", currency: "RON" });

function deliveryDate(estimate: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(estimate)
    ? new Intl.DateTimeFormat(isEnglishStore() ? "en-GB" : "ro-RO", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Europe/Bucharest",
      }).format(new Date(`${estimate}T12:00:00+03:00`))
    : estimate;
}
export function CheckoutDelivery({
  request,
  onSelect,
  selected,
  autoSelectBestOffer = false,
  preferredCourier,
  showIncompleteHint = true,
}: {
  request: DeliveryQuoteRequest;
  preferredCourier?: string;
  onSelect: (offer: DeliveryOffer) => void;
  selected: string | undefined;
  autoSelectBestOffer?: boolean;
  showIncompleteHint?: boolean;
}) {
  const [offers, setOffers] = useState<DeliveryOffer[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const requestKey = JSON.stringify(request);
  const canCalculate = canQuoteDelivery(request);
  const preferred = useRef(preferredCourier);
  preferred.current = preferredCourier;
  const manualRequest = useRef<AbortController | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const calculate = useCallback(
    async (signal: AbortSignal) => {
      setBusy(true);
      setError("");
      setOffers([]);
      try {
        const r = await storefrontRequest("/api/v1/shipping/quotes", {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: requestKey,
          signal,
        });
        const data = (await r.json()) as { data?: DeliveryOffer[]; error?: { message: string } };
        if (!r.ok || !data.data)
          throw new Error(data.error?.message ?? "Nu am putut calcula livrarea.");
        if (!signal.aborted) {
          setOffers(data.data);
          if (autoSelectBestOffer) {
            const bestOffer =
              data.data.find((offer) => offer.courier === preferred.current) ??
              recommendedDelivery(data.data);
            if (bestOffer) onSelectRef.current(bestOffer);
          }
        }
      } catch (e) {
        if (!signal.aborted) setError((e as Error).message);
      } finally {
        if (!signal.aborted) setBusy(false);
      }
    },
    [autoSelectBestOffer, requestKey],
  );
  useEffect(() => {
    const controller = new AbortController();
    setOffers([]);
    setError("");
    if (!canCalculate) {
      setBusy(false);
      return () => controller.abort();
    }
    setBusy(true);
    const timer = setTimeout(() => void calculate(controller.signal), 1_100);
    return () => {
      clearTimeout(timer);
      controller.abort();
      manualRequest.current?.abort();
    };
  }, [calculate, canCalculate]);
  const recommended = recommendedDelivery(offers);
  return (
    <div className="min-w-0 sm:col-span-2">
      <p className="text-sm text-muted-foreground">
        {request.shippingOption === "easybox"
          ? storeText("Vezi prețul pentru punctul Easybox ales înainte de a plasa comanda.")
          : storeText(
              "Compară tarifele și termenele estimate. Costul livrării alese apare în sumarul comenzii.",
            )}
      </p>
      <button
        type="button"
        disabled={busy || !canCalculate}
        onClick={() => {
          manualRequest.current?.abort();
          const controller = new AbortController();
          manualRequest.current = controller;
          void calculate(controller.signal);
        }}
        className="mt-3 min-h-11 rounded-full border border-[color:var(--gold)]/50 px-5 text-sm disabled:opacity-60"
      >
        {busy
          ? storeText("Căutăm livrarea potrivită…")
          : request.shippingOption === "easybox"
            ? storeText("Confirmă tariful Easybox")
            : storeText("Actualizează ofertele de curierat")}
      </button>
      {showIncompleteHint && !canCalculate && (
        <p className="mt-2 text-xs text-muted-foreground">
          {request.shippingOption === "easybox" && request.easyboxLockerId
            ? storeText(
                "Completează datele de contact și adresa pentru calculul tarifului punctului ales.",
              )
            : request.shippingOption === "easybox"
              ? storeText(
                  "Completează datele de contact și adresa, apoi alege punctul Easybox pentru calculul livrării.",
                )
              : storeText("Completează datele de contact și adresa pentru calculul livrării.")}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-amber-700 dark:text-amber-200">
          {storeText(error)}
        </p>
      )}
      {offers.some((offer) => offer.fixedFallback) && (
        <p role="status" className="mt-3 text-sm text-amber-700 dark:text-amber-200">
          {storeText(
            "Prețul afișat este final pentru această comandă. Îți confirmăm termenul de livrare la expediere.",
          )}
        </p>
      )}
      {offers.length > 0 && (
        <p className="checkout-courier-heading">
          {request.shippingOption === "easybox"
            ? storeText("Confirmă livrarea la Easybox:")
            : offers.every((offer) => offer.fixedFallback)
              ? storeText("Confirmă livrarea la adresă:")
              : storeText("Alege curierul potrivit:")}
        </p>
      )}
      <div className="mt-2 grid gap-2.5">
        {offers.map((offer) => {
          const isSelected = selected === offer.id;
          const included = isSelected && offer.price === 0;
          const rate = offer.rate ?? offer.price;
          return (
            <label
              key={offer.id}
              className="checkout-courier-card"
              data-brand={
                request.shippingOption === "easybox"
                  ? "sameday"
                  : (courierBrands[offer.courier] ?? "standard")
              }
              data-selected={isSelected}
            >
              <input
                type="radio"
                name="shipping-offer"
                checked={isSelected}
                onChange={() => onSelect(offer)}
                disabled={Date.parse(offer.expiresAt) <= Date.now()}
                className="checkout-courier-card__radio"
              />
              <span className="checkout-courier-card__body">
                <strong className="checkout-courier-card__name">
                  {request.shippingOption === "easybox" ? "SAMEDAY Easybox" : offer.courier}
                  {recommended?.id === offer.id && (
                    <small className="mt-1 block text-xs font-normal">
                      {storeText("Recomandat")}
                    </small>
                  )}
                </strong>
                {offer.estimate && (
                  <span className="checkout-courier-card__estimate">
                    <span>{storeText("Transport estimat după predare:")}</span>
                    <span>{deliveryDate(offer.estimate)}</span>
                  </span>
                )}
                {offer.fixedFallback && (
                  <span className="checkout-courier-card__fallback">
                    {storeText("Preț final · termenul se confirmă la expediere")}
                  </span>
                )}
              </span>
              <span className="checkout-courier-card__price">
                {included && rate > 0 && <del>{ron.format(rate)}</del>}
                {included ? storeText("Transport inclus") : ron.format(rate)}
              </span>
            </label>
          );
        })}
      </div>
      {offers.length > 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          {storeText(
            "Ofertele sunt valabile 10 minute. Pregătirea modelelor realizate la comandă poate adăuga timp înainte de predarea către curier.",
          )}
        </p>
      )}
    </div>
  );
}
