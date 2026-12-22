import { useDisplayMoney } from "@/store/store-preferences-context";
import { IndicativePriceNote } from "@/components/site/CurrencyPreference";
import { formatDisplayMoney } from "@/lib/display-currency";
import { lazy, Suspense, useState, useRef, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  CreditCard,
  Gift,
  Minus,
  Plus,
  Truck,
  X,
} from "lucide-react";
import { useShop } from "@/store/shop";
import { ProductImage } from "@/components/site/ProductImage";
import { CheckoutDelivery, type DeliveryOffer } from "@/components/site/CheckoutDelivery";
import { EasyboxPicker } from "@/components/site/EasyboxPicker";
import { PaymentRecovery } from "@/components/site/PaymentRecovery";
import {
  giftPendingPaymentKey,
  openSecureCheckout,
  type PendingPayment,
} from "@/lib/checkout-client";
import { googlePurchase } from "@/lib/google-analytics";
import { storefrontRequest } from "@/lib/storefront-request";
import {
  websiteOrderInputSchema,
  canQuoteDelivery,
  type WebsiteOrderInput,
  type WebsiteOrderPublicResult,
  type DeliveryQuoteRequest,
} from "@/lib/order-contracts";
import { emptyGift } from "@/lib/gift-mode";
import {
  GIFT_CARD_PRICE_BANI,
  giftCardTemplates,
  giftCountries,
  type GiftCardSelection,
} from "@/lib/gift-cards";
import { ATELIER_FRAGRANCE_BANI } from "@/lib/magic-cart";
import { isBucharest } from "@/lib/bucharest-sector";
import type { CommercePublicConfig } from "@/lib/commerce-operations-contracts";
import type { EasyboxLocker } from "@/lib/easybox";
import type { WorkshopCatalog } from "@/lib/workshop";
import type { GiftWorkshopSelection } from "@/routes/personalizeaza";
import { trackGrowthEvent } from "@/lib/growth-events";
import {
  giftModels,
  giftModelName,
  giftQuantityLimit,
  giftStandardPrice,
  type GiftModel,
} from "./model";
import { GiftCardDesign } from "./GiftCardDesign";
import { GiftAudio } from "./GiftAudio";

const Workshop = lazy(() =>
  import("@/routes/personalizeaza").then(({ GiftWorkshopConfigurator }) => ({
    default: GiftWorkshopConfigurator,
  })),
);
type Step = "models" | "workshop" | "extras" | "delivery" | "payment";
const initialCustomer = {
  name: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  county: "",
  postalCode: "",
  sector: 0,
  notes: "",
};
function savedPayment() {
  try {
    const stored = JSON.parse(
      sessionStorage.getItem(giftPendingPaymentKey) ?? "null",
    ) as PendingPayment | null;
    return stored?.order?.orderId && stored.order.publicToken ? stored : null;
  } catch {
    return null;
  }
}

export function GiftWizard({ en }: { en: boolean }) {
  const t = (ro: string, english: string) => (en ? english : ro);
  const { products, hydrated, promotion, fragranceAvailable, catalogPending, catalogError } =
    useShop();
  const [step, setStep] = useState<Step>("models");
  const displayMoney = useDisplayMoney();
  const money = (bani: number) =>
    step === "payment" ? formatDisplayMoney(bani, "RON", null, en) : displayMoney(bani);
  const [quantities, setQuantities] = useState<Record<GiftModel, number>>({
    sunshine: 0,
    kitten: 0,
  });
  const [personal, setPersonal] = useState(false),
    [configs, setConfigs] = useState<GiftWorkshopSelection[]>([]),
    [editor, setEditor] = useState(true);
  const [cards, setCards] = useState<GiftCardSelection[]>([]),
    [fragrance, setFragrance] = useState<Record<string, number[]>>({});
  const [customer, setCustomer] = useState(initialCustomer),
    [country, setCountry] = useState("RO");
  const [gift, setGift] = useState(() => ({
    ...emptyGift(),
    enabled: true,
    directDelivery: true,
    language: en ? ("en" as const) : ("ro" as const),
  }));
  const [shippingOption, setShippingOption] =
      useState<WebsiteOrderInput["shippingOption"]>("home_delivery"),
    [locker, setLocker] = useState<EasyboxLocker | null>(null);
  const [quote, setQuote] = useState<{ offer: DeliveryOffer; context: string } | null>(null);
  const [consent, setConsent] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [locked, setLocked] = useState(false);
  const [website, setWebsite] = useState("");
  const [pending, setPending] = useState<PendingPayment | null>(null);
  const attempt = useRef<{ body: WebsiteOrderInput } | null>(null),
    flight = useRef(false),
    heading = useRef<HTMLHeadingElement>(null);
  const [visited, setVisited] = useState(false);
  useEffect(() => {
    const existing = savedPayment();
    if (existing) setPending(existing);
  }, []);
  const countryOptions = useMemo(() => {
    const display = new Intl.DisplayNames([en ? "en" : "ro"], { type: "region" });
    return giftCountries
      .map((code) => ({ code, name: display.of(code) ?? code }))
      .sort((a, b) => a.name.localeCompare(b.name, en ? "en" : "ro"));
  }, [en]);
  const workshopCatalog = useQuery({
    queryKey: ["workshop-catalog"],
    staleTime: 60000,
    retry: 1,
    queryFn: async () => {
      const r = await fetch("/api/v1/workshop");
      if (!r.ok) throw Error();
      return ((await r.json()) as { data: WorkshopCatalog }).data;
    },
  });
  const config = useQuery({
    queryKey: ["commerce-public-config"],
    enabled: visited,
    staleTime: 30000,
    retry: 1,
    queryFn: async () => {
      const response = await storefrontRequest("/api/v1/commerce/config");
      if (!response.ok) throw Error();
      return ((await response.json()) as { data: CommercePublicConfig }).data;
    },
  });
  const models = giftModels
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const standard = models.filter((p) => quantities[p.id as GiftModel] > 0);
  const standardQty = standard.reduce((sum, p) => sum + quantities[p.id as GiftModel], 0);
  const selectedConfigs = personal ? configs : [];
  const qty = standardQty + selectedConfigs.length;
  const lines = [
    ...standard.map((p) => ({
      productId: p.id,
      quantity: quantities[p.id as GiftModel],
      fragranceUnits: fragranceAvailable
        ? (fragrance[p.id] ?? []).filter((n) => n < quantities[p.id as GiftModel])
        : [],
    })),
    ...selectedConfigs.map((c) => ({
      productId: "studio-" + c.id,
      quantity: 1,
      fragranceUnits: fragranceAvailable ? (fragrance["studio-" + c.id] ?? []) : [],
    })),
  ];
  const subtotal =
    standard.reduce(
      (sum, p) =>
        sum +
        giftStandardPrice(p, quantities[p.id as GiftModel], standardQty, promotion) *
          quantities[p.id as GiftModel],
      0,
    ) + selectedConfigs.reduce((sum, c) => sum + c.totalBani, 0);
  const fragranceCount = lines.reduce((sum, line) => sum + line.fragranceUnits.length, 0);
  const serviceTotal =
    cards.length * GIFT_CARD_PRICE_BANI + fragranceCount * ATELIER_FRAGRANCE_BANI;
  const shippingRequest: DeliveryQuoteRequest = {
    purchaseSource: "gift_direct",
    billingCountry: country,
    customer,
    gift: { ...gift, cards },
    items: lines,
    paymentMethod: "card",
    paymentProvider: "stripe",
    shippingOption,
    easyboxLockerId: shippingOption === "easybox" ? locker?.id : undefined,
  };
  const context = JSON.stringify(shippingRequest);
  const activeQuote =
    quote?.context === context && Date.parse(quote.offer.expiresAt) > Date.now()
      ? quote.offer
      : null;
  const shipping = config.data?.shipping;
  const shippingBani = activeQuote
    ? Math.round(activeQuote.price * 100)
    : shipping &&
        shippingOption === "home_delivery" &&
        !shipping.liveQuotesEnabled &&
        !shipping.homeQuoteRequired &&
        !shipping.requiresConfirmation &&
        shipping.standardPrice != null
      ? shipping.freeOver != null && subtotal >= shipping.freeOver * 100
        ? 0
        : Math.round(shipping.standardPrice * 100)
      : null;
  const total = subtotal + serviceTotal + (shippingBani ?? 0);
  const steps: Step[] = personal
    ? ["models", "workshop", "extras", "delivery", "payment"]
    : ["models", "extras", "delivery", "payment"];
  const label: Record<Step, string> = {
    models: t("Cutiuțele", "Music boxes"),
    workshop: t("Personalizare", "Personalise"),
    extras: t("Detaliile cadoului", "Gift details"),
    delivery: t("Destinație", "Delivery"),
    payment: t("Plată", "Payment"),
  };
  const validModels =
    qty > 0 &&
    models.every((p) => quantities[p.id as GiftModel] <= giftQuantityLimit(p)) &&
    Object.entries(quantities).every(([id, count]) => !count || models.some((p) => p.id === id)) &&
    standard.every((p) => quantities[p.id as GiftModel] <= giftQuantityLimit(p)) &&
    (!personal || selectedConfigs.length > 0);
  const stepIndex = steps.indexOf(step);
  function go(next: Step) {
    setVisited(true);
    if (next === "delivery")
      trackGrowthEvent("checkout_start", {
        value: (subtotal + serviceTotal) / 100,
        quantity: qty,
        analyticsItems: lines.map((line) => ({
          item_id: line.productId.startsWith("studio-")
            ? "personalizat"
            : (models.find((p) => p.id === line.productId)?.sku ?? line.productId),
          item_name: line.productId.startsWith("studio-")
            ? "Cutiuță muzicală personalizată"
            : (models.find((p) => p.id === line.productId)?.name ?? line.productId),
          price: line.productId.startsWith("studio-")
            ? (selectedConfigs.find((c) => "studio-" + c.id === line.productId)?.totalBani ?? 0) /
              100
            : giftStandardPrice(
                models.find((p) => p.id === line.productId)!,
                line.quantity,
                standardQty,
                promotion,
              ) / 100,
          quantity: line.quantity,
        })),
        once:
          "gift-direct:" +
          JSON.stringify(
            lines.map((line) => [
              line.productId.startsWith("studio-") ? "personalizat" : line.productId,
              line.quantity,
            ]),
          ),
      });
    setError("");
    setStep(next);
    requestAnimationFrame(() => {
      heading.current?.scrollIntoView({ block: "start", behavior: "instant" });
      heading.current?.focus({ preventScroll: true });
    });
  }
  function changeQuantity(id: GiftModel, value: number) {
    const model = models.find((p) => p.id === id);
    if (!model) return;
    setQuantities((current) => ({
      ...current,
      [id]: Math.min(giftQuantityLimit(model), Math.max(0, value)),
    }));
  }
  function continueFromModels() {
    if (!standardQty && !personal) return;
    go(personal && configs.length === 0 ? "workshop" : "extras");
  }
  function toggleFragrance(id: string, unit: number, checked: boolean) {
    setFragrance((current) => ({
      ...current,
      [id]: checked
        ? [...new Set([...(current[id] ?? []), unit])]
        : (current[id] ?? []).filter((n) => n !== unit),
    }));
  }
  function selectCard(index: number, card: GiftCardSelection) {
    setCards((current) => current.map((item, i) => (i === index ? card : item)));
  }
  function continueDelivery(event: React.FormEvent) {
    event.preventDefault();
    if (!canQuoteDelivery(shippingRequest) || shippingBani === null) {
      setError(
        t("Completează datele și confirmă livrarea.", "Complete the details and confirm delivery."),
      );
      return;
    }
    go("payment");
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (flight.current || pending) return;
    setError("");
    if (
      !config.data?.payments.card.enabled ||
      !config.data?.giftCheckoutEnabled ||
      !consent ||
      shippingBani === null ||
      !validModels
    ) {
      setError(
        t(
          "Verifică opțiunile de plată, livrarea și selecția.",
          "Check payment availability, delivery and your selection.",
        ),
      );
      return;
    }
    if (!attempt.current) {
      const parsed = websiteOrderInputSchema.safeParse({
        ...shippingRequest,
        website,
        idempotencyKey: crypto.randomUUID(),
        shippingQuoteId: activeQuote?.id,
        expectedTotalBani: total,
        checkoutConsentAccepted: true,
        checkoutConsentVersion: config.data.policies.checkoutConsentVersion,
      });
      if (!parsed.success) {
        setError(
          parsed.error.issues[0]?.message ??
            t("Verifică datele comenzii.", "Check the order details."),
        );
        return;
      }
      attempt.current = { body: parsed.data };
    }
    flight.current = true;
    setBusy(true);
    setLocked(true);
    try {
      const response = await storefrontRequest("/api/v1/orders", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(attempt.current.body),
      });
      const result = (await response.json()) as {
        data?: WebsiteOrderPublicResult;
        error?: { message?: string };
      };
      if (!response.ok || !result.data) {
        if (response.status >= 400 && response.status < 500) {
          attempt.current = null;
          setLocked(false);
        }
        throw Error(
          result.error?.message ?? t("Nu am putut salva comanda.", "Unable to save the order."),
        );
      }
      const payment: PendingPayment = {
        order: result.data,
        source: "gift_direct",
        items: lines.map((line) => ({ id: line.productId, qty: line.quantity })),
      };
      setPending(payment);
      try {
        sessionStorage.setItem(giftPendingPaymentKey, JSON.stringify(payment));
      } catch {
        /* optional recovery */
      }
      await openSecureCheckout(result.data);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : t("Verifică starea plății.", "Check the payment status."),
      );
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  const names: Record<string, string> = {
    ...Object.fromEntries(models.map((p) => [p.id, giftModelName(p.id, en)])),
    ...Object.fromEntries(selectedConfigs.map((c) => ["studio-" + c.id, c.title])),
  };
  if (pending)
    return (
      <section className="gift-wizard" id="trimite-cadou">
        <PaymentRecovery
          pending={pending}
          onPaid={(status) => {
            googlePurchase(
              {
                ...pending.order,
                analyticsItems: pending.order.analyticsItems ?? status.analyticsItems,
              },
              pending.items,
            );
            try {
              sessionStorage.removeItem(giftPendingPaymentKey);
            } catch {
              /* optional storage */
            }
          }}
          onDismiss={() => {
            try {
              sessionStorage.removeItem(giftPendingPaymentKey);
            } catch {
              /* optional storage */
            }
            setPending(null);
            attempt.current = null;
            setLocked(false);
            setError("");
          }}
        />
      </section>
    );
  return (
    <section className="gift-wizard" id="trimite-cadou" aria-labelledby="gift-wizard-heading">
      <header className="gift-wizard-heading">
        <span>{t("Un dar, pregătit de tine", "A gift, prepared by you")}</span>
        <h2 id="gift-wizard-heading" ref={heading} tabIndex={-1}>
          {t("Trimite o cutiuță cadou", "Send a music box as a gift")}
        </h2>
        <p>
          {t(
            "Alege, adaugă un gând de suflet și trimite darul direct în România.",
            "Choose a box, add a heartfelt message and send it straight to Romania.",
          )}
        </p>
      </header>
      <ol className="gift-steps">
        {steps.map((s, i) => (
          <li key={s}>
            <button
              type="button"
              aria-current={s === step ? "step" : undefined}
              disabled={i > stepIndex || locked}
              onClick={() => go(s)}
            >
              <span>{i < stepIndex ? <Check size={14} /> : i + 1}</span>
              {label[s]}
            </button>
          </li>
        ))}
      </ol>
      {step === "models" && (
        <div className="gift-step-body">
          <h3>
            {t(
              "Alege melodia care îi amintește de tine",
              "Choose the melody that reminds them of you",
            )}
          </h3>
          {catalogPending && (
            <p role="status">{t("Se încarcă selecția…", "Loading the selection…")}</p>
          )}
          {catalogError && (
            <p role="alert">
              {t(
                "Catalogul nu este disponibil momentan.",
                "The catalogue is temporarily unavailable.",
              )}
            </p>
          )}
          <div className="gift-model-grid">
            {models.map((p) => {
              const id = p.id as GiftModel,
                count = quantities[id],
                limit = giftQuantityLimit(p);
              return (
                <article className="gift-model-card" data-selected={count > 0} key={id}>
                  <ProductImage
                    src={p.image}
                    alt={giftModelName(id, en)}
                    width={640}
                    height={640}
                  />
                  <div className="gift-model-copy">
                    <h4>{giftModelName(id, en)}</h4>
                    <p>
                      {id === "kitten"
                        ? t(
                            "O pisicuță, o lună și un gând bun.",
                            "A kitten, the moon and a kind thought.",
                          )
                        : t(
                            "Pentru omul care îți luminează zilele.",
                            "For the person who brightens your days.",
                          )}
                    </p>
                    <GiftAudio slug={id} melody={p.melody} en={en} />
                    <strong>
                      {p.price == null
                        ? t("Preț indisponibil", "Price unavailable")
                        : money(
                            count
                              ? giftStandardPrice(p, count, standardQty, promotion)
                              : Math.round(p.price * 100),
                          )}
                    </strong>
                    {limit > 0 ? (
                      <div className="gift-qty">
                        <button
                          type="button"
                          aria-label={
                            t("Scade cantitatea", "Decrease quantity") + " " + giftModelName(id, en)
                          }
                          disabled={!hydrated || !count}
                          onClick={() => changeQuantity(id, count - 1)}
                        >
                          <Minus size={17} />
                        </button>
                        <span>
                          {count} {t("buc.", "pcs")}
                        </span>
                        <button
                          type="button"
                          aria-label={
                            t("Adaugă o cutiuță", "Add a music box") + " " + giftModelName(id, en)
                          }
                          disabled={!hydrated || count >= limit}
                          onClick={() => changeQuantity(id, count + 1)}
                        >
                          <Plus size={17} />
                        </button>
                      </div>
                    ) : (
                      <small>{t("Momentan indisponibilă", "Currently unavailable")}</small>
                    )}
                  </div>
                </article>
              );
            })}
            <article className="gift-model-card" data-selected={personal}>
              <ProductImage
                src="/editorial/fotografia-de-suflet-800.webp"
                alt={t(
                  "Cutiuță muzicală cu fotografie personalizată",
                  "Music box with a personalised photograph",
                )}
                width={800}
                height={450}
              />
              <div className="gift-model-copy">
                <h4>{t("Cutiuță personalizată", "Personalised music box")}</h4>
                <p>
                  {t(
                    "Fotografia ta, culoarea și melodia alese în atelier.",
                    "Your own photograph, colour and melody chosen in the atelier.",
                  )}
                </p>
                {workshopCatalog.data && (
                  <strong>
                    {t("De la", "From")} {money(workshopCatalog.data.base)}
                  </strong>
                )}
                <button
                  className="gift-secondary"
                  type="button"
                  aria-pressed={personal}
                  disabled={!hydrated}
                  onClick={() => setPersonal(!personal)}
                >
                  {personal ? <Check size={16} /> : <Plus size={16} />}{" "}
                  {personal
                    ? t("Selectată", "Selected")
                    : t("Alege personalizarea", "Choose personalisation")}
                </button>
                {personal && configs.length > 0 && (
                  <small>
                    {configs.length} {t("configurate", "configured")}
                  </small>
                )}
              </div>
            </article>
          </div>
          <div className="gift-nav">
            <button
              type="button"
              className="gift-primary"
              disabled={!standardQty && !personal}
              onClick={continueFromModels}
            >
              {t("Continuă", "Continue")} <ArrowRight size={17} />
            </button>
          </div>
        </div>
      )}
      {step === "workshop" && (
        <div className="gift-step-body">
          <h3>{t("O cutiuță care spune povestea voastră", "A music box that tells your story")}</h3>
          <p>
            {t(
              "Confirmă fiecare exemplar în atelier. Pentru fotografii și personalizare este necesar un cont.",
              "Confirm each box in the atelier. An account is required for photographs and personalisation.",
            )}
          </p>
          {configs.map((c) => (
            <div className="gift-config-line" key={c.id}>
              <Check size={18} />
              <span>
                {c.title} · {money(c.totalBani)}
              </span>
              <button
                type="button"
                aria-label={t("Elimină personalizarea", "Remove personalisation")}
                onClick={() => {
                  setConfigs((current) => current.filter((item) => item.id !== c.id));
                  setEditor(true);
                }}
              >
                <X size={18} />
              </button>
            </div>
          ))}
          {editor ? (
            <Suspense
              fallback={<p role="status">{t("Se deschide atelierul…", "Opening the atelier…")}</p>}
            >
              <Workshop
                key={configs.length}
                onConfirmed={(c) => {
                  setConfigs((current) => [...current, c]);
                  setEditor(false);
                }}
              />
            </Suspense>
          ) : (
            <button
              type="button"
              className="gift-secondary"
              disabled={configs.length >= 5}
              onClick={() => setEditor(true)}
            >
              <Plus size={17} />
              {t("Configurează încă o cutiuță", "Configure another box")}
            </button>
          )}
          <div className="gift-nav">
            <button type="button" className="gift-secondary" onClick={() => go("models")}>
              <ArrowLeft size={17} />
              {t("Înapoi", "Back")}
            </button>
            <button
              type="button"
              className="gift-primary"
              disabled={!configs.length}
              onClick={() => go("extras")}
            >
              {t("Continuă", "Continue")}
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      )}
      {step === "extras" && (
        <div className="gift-step-body">
          <h3>
            {t("Un gând scris și un parfum discret", "A written thought and a subtle fragrance")}
          </h3>
          <div className="gift-extras">
            <section>
              <h4>
                {t("Felicitare de atelier", "Atelier greeting card")}{" "}
                <small>
                  +{money(GIFT_CARD_PRICE_BANI)} / {t("buc.", "pc")}
                </small>
              </h4>
              <p>
                {t(
                  "Alege modelul și scrie câteva cuvinte; îl tipărim pentru destinatar.",
                  "Choose the design and write a few words; we print it for the recipient.",
                )}
              </p>
              {config.isPending && (
                <p role="status">{t("Verificăm disponibilitatea…", "Checking availability…")}</p>
              )}
              {config.data?.giftCard?.available ? (
                <>
                  <label className="gift-check">
                    <input
                      type="checkbox"
                      checked={cards.length > 0}
                      onChange={(event) =>
                        setCards(
                          event.target.checked
                            ? [{ templateId: "dor", message: "", language: en ? "en" : "ro" }]
                            : [],
                        )
                      }
                    />
                    {t("Adaugă felicitare", "Add a greeting card")}
                  </label>
                  {cards.map((card, index) => (
                    <div className="gift-card-choice" key={index}>
                      <div className="gift-card-choice-head">
                        <strong>
                          {t("Felicitare", "Card")} {index + 1}
                        </strong>
                        <button
                          type="button"
                          className="gift-secondary"
                          onClick={() =>
                            setCards((current) => current.filter((_, i) => i !== index))
                          }
                        >
                          {t("Elimină", "Remove")}
                        </button>
                      </div>
                      <div
                        className="gift-template-grid"
                        role="group"
                        aria-label={t("Modele de felicitare", "Greeting card designs")}
                      >
                        {giftCardTemplates.map((template) => (
                          <button
                            type="button"
                            key={template.id}
                            aria-pressed={card.templateId === template.id}
                            onClick={() => selectCard(index, { ...card, templateId: template.id })}
                          >
                            <GiftCardDesign
                              card={{
                                templateId: template.id,
                                message: "",
                                language: card.language,
                              }}
                            />
                          </button>
                        ))}
                      </div>
                      <label>
                        {t("Limba felicitării", "Card language")}
                        <select
                          value={card.language ?? "ro"}
                          onChange={(event) =>
                            selectCard(index, {
                              ...card,
                              language: event.target.value as "ro" | "en",
                            })
                          }
                        >
                          <option value="ro">Română</option>
                          <option value="en">English</option>
                        </select>
                      </label>
                      <label>
                        {t("Mesaj pe felicitare", "Message on the card")}
                        <textarea
                          value={card.message}
                          maxLength={300}
                          rows={3}
                          onChange={(event) =>
                            selectCard(index, { ...card, message: event.target.value })
                          }
                        />
                      </label>
                    </div>
                  ))}
                  <button
                    className="gift-secondary"
                    type="button"
                    disabled={!cards.length || cards.length >= qty}
                    onClick={() =>
                      setCards((current) => [
                        ...current,
                        { templateId: "dor", message: "", language: en ? "en" : "ro" },
                      ])
                    }
                  >
                    <Plus size={16} />
                    {t("Adaugă o felicitare", "Add a greeting card")}
                  </button>
                </>
              ) : (
                !config.isPending && (
                  <p>
                    {t(
                      "Felicitările sunt momentan indisponibile.",
                      "Greeting cards are currently unavailable.",
                    )}
                  </p>
                )
              )}
            </section>
            <section>
              <h4>
                {t("Parfum de atelier", "Atelier fragrance")}{" "}
                <small>
                  +{money(ATELIER_FRAGRANCE_BANI)} / {t("buc.", "pc")}
                </small>
              </h4>
              <p>
                {t(
                  "O semnătură discretă, pentru deschiderea unui dar memorabil.",
                  "A subtle signature for the opening of a memorable gift.",
                )}
              </p>
              {lines.map((line) => (
                <div key={line.productId} className="gift-fragrance">
                  <strong>{names[line.productId]}</strong>
                  {Array.from({ length: line.quantity }, (_, unit) => (
                    <label className="gift-check" key={unit}>
                      <input
                        type="checkbox"
                        disabled={!fragranceAvailable}
                        checked={line.fragranceUnits.includes(unit)}
                        onChange={(event) =>
                          toggleFragrance(line.productId, unit, event.target.checked)
                        }
                      />
                      {t("Parfum pentru exemplarul", "Fragrance for box")} {unit + 1}
                    </label>
                  ))}
                </div>
              ))}
              {!fragranceAvailable && (
                <small>{t("Momentan indisponibil.", "Currently unavailable.")}</small>
              )}
            </section>
          </div>
          <label>
            {t(
              "Alte detalii pentru atelier (opțional)",
              "Other details for the atelier (optional)",
            )}
            <textarea
              rows={3}
              value={customer.notes}
              maxLength={1000}
              onChange={(e) => setCustomer((current) => ({ ...current, notes: e.target.value }))}
            />
          </label>
          <div className="gift-nav">
            <button
              className="gift-secondary"
              type="button"
              onClick={() => go(personal ? "workshop" : "models")}
            >
              <ArrowLeft size={17} />
              {t("Înapoi", "Back")}
            </button>
            <button
              className="gift-primary"
              type="button"
              disabled={
                !validModels ||
                cards.length > qty ||
                Boolean(cards.length && !config.data?.giftCard?.available)
              }
              onClick={() => go("delivery")}
            >
              {t("Continuă la livrare", "Continue to delivery")}
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      )}
      {step === "delivery" && (
        <form className="gift-step-body" onSubmit={continueDelivery}>
          <h3>{t("Unde ajunge darul?", "Where should the gift go?")}</h3>
          <div className="gift-fields">
            <fieldset>
              <legend>{t("Datele tale · facturare", "Your details · billing")}</legend>
              <label>
                {t("Nume complet", "Full name")}
                <input
                  autoComplete="section-buyer billing name"
                  required
                  maxLength={120}
                  value={customer.name}
                  onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                />
              </label>
              <label>
                {t("E-mail pentru confirmare și factură", "Email for confirmation and invoice")}
                <input
                  autoComplete="section-buyer email"
                  type="email"
                  required
                  maxLength={254}
                  value={customer.email}
                  onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
                />
              </label>
              <label>
                {t("Telefon cu prefix internațional", "Phone with international dialling code")}
                <input
                  autoComplete="section-buyer tel"
                  type="tel"
                  required
                  maxLength={30}
                  value={customer.phone}
                  onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                />
              </label>
              <label>
                {t("Țara de facturare", "Billing country")}
                <select
                  autoComplete="section-buyer billing country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                >
                  {countryOptions.map(({ code, name }) => (
                    <option key={code} value={code}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("Stradă, număr, apartament", "Street, number, apartment")}
                <input
                  autoComplete="section-buyer billing street-address"
                  required
                  maxLength={300}
                  value={customer.address}
                  onChange={(e) => setCustomer({ ...customer, address: e.target.value })}
                />
              </label>
              <div className="gift-field-pair">
                <label>
                  {t("Localitate", "Town / city")}
                  <input
                    autoComplete="section-buyer billing address-level2"
                    required
                    maxLength={120}
                    value={customer.city}
                    onChange={(e) => setCustomer({ ...customer, city: e.target.value })}
                  />
                </label>
                <label>
                  {t("Județ / regiune", "Region / county")}
                  <input
                    autoComplete="section-buyer billing address-level1"
                    maxLength={120}
                    value={customer.county}
                    onChange={(e) => setCustomer({ ...customer, county: e.target.value })}
                  />
                </label>
              </div>
              <label>
                {t("Cod poștal", "Postcode")}
                <input
                  autoComplete="section-buyer billing postal-code"
                  maxLength={20}
                  value={customer.postalCode}
                  onChange={(e) => setCustomer({ ...customer, postalCode: e.target.value })}
                />
              </label>
            </fieldset>
            <fieldset>
              <legend>{t("Destinatarul din România", "Recipient in Romania")}</legend>
              <label>
                {t("Nume complet", "Full name")}
                <input
                  autoComplete="section-recipient shipping name"
                  required
                  maxLength={120}
                  value={gift.recipient.name}
                  onChange={(e) =>
                    setGift({ ...gift, recipient: { ...gift.recipient, name: e.target.value } })
                  }
                />
              </label>
              <label>
                {t("Telefon destinatar (România)", "Recipient phone (Romania)")}
                <input
                  autoComplete="section-recipient shipping tel"
                  type="tel"
                  required
                  maxLength={30}
                  value={gift.recipient.phone}
                  onChange={(e) =>
                    setGift({ ...gift, recipient: { ...gift.recipient, phone: e.target.value } })
                  }
                />
              </label>
              <div className="gift-shipping-choice">
                <label className="gift-check">
                  <input
                    type="radio"
                    name="gift-shipping"
                    checked={shippingOption === "home_delivery"}
                    onChange={() => setShippingOption("home_delivery")}
                  />
                  <Truck size={18} />
                  {t("Curier la adresă", "Courier to address")}
                </label>
                {shipping?.easyboxEnabled && (
                  <label className="gift-check">
                    <input
                      type="radio"
                      name="gift-shipping"
                      checked={shippingOption === "easybox"}
                      onChange={() => setShippingOption("easybox")}
                    />
                    {t("Locker SAMEDAY easybox", "SAMEDAY easybox locker")}
                  </label>
                )}
              </div>
              {(["address", "city", "county", "postalCode"] as const).map((key) => (
                <label key={key}>
                  {
                    {
                      address: t(
                        "Stradă, număr, bloc, scară, etaj, apartament",
                        "Street, number, building, apartment",
                      ),
                      city: t("Localitate", "Town / city"),
                      county: t("Județ", "County"),
                      postalCode: t("Cod poștal", "Postcode"),
                    }[key]
                  }
                  <input
                    autoComplete={`section-recipient shipping ${{ address: "street-address", city: "address-level2", county: "address-level1", postalCode: "postal-code" }[key]}`}
                    required={shippingOption === "home_delivery" && key !== "postalCode"}
                    maxLength={key === "address" ? 300 : key === "postalCode" ? 20 : 120}
                    value={gift.recipient[key]}
                    onChange={(e) =>
                      setGift({ ...gift, recipient: { ...gift.recipient, [key]: e.target.value } })
                    }
                  />
                </label>
              ))}
              {isBucharest(gift.recipient.city, gift.recipient.county) &&
                shippingOption === "home_delivery" && (
                  <label>
                    {t("Sector București", "Bucharest district")}
                    <select
                      required
                      value={gift.recipient.sector || ""}
                      onChange={(e) =>
                        setGift({
                          ...gift,
                          recipient: { ...gift.recipient, sector: Number(e.target.value) },
                        })
                      }
                    >
                      <option value="">—</option>
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                )}
              {shippingOption === "easybox" && (
                <EasyboxPicker
                  selected={locker}
                  searchHint={gift.recipient.city}
                  onSelect={setLocker}
                />
              )}
              <p>
                {t(
                  "Curierul contactează destinatarul. Acesta nu va avea nimic de achitat la primire.",
                  "The carrier contacts the recipient. There will be nothing to pay on delivery.",
                )}
              </p>
            </fieldset>
          </div>
          {config.isError && (
            <p role="alert">
              {t("Nu putem încărca opțiunile de livrare.", "Unable to load delivery options.")}{" "}
              <button type="button" onClick={() => void config.refetch()}>
                {t("Reîncearcă", "Try again")}
              </button>
            </p>
          )}
          {shipping && (shipping.liveQuotesEnabled || (shippingOption === "easybox" && locker)) && (
            <CheckoutDelivery
              request={shippingRequest}
              selected={activeQuote?.id}
              onSelect={(offer) => setQuote({ offer, context })}
              autoSelectBestOffer
            />
          )}
          {shippingBani !== null && (
            <p role="status">
              {t("Livrare confirmată", "Confirmed delivery")} · {money(shippingBani)}{" "}
              {activeQuote?.estimate && `· ${activeQuote.estimate}`}
            </p>
          )}
          <div className="gift-nav">
            <button type="button" className="gift-secondary" onClick={() => go("extras")}>
              <ArrowLeft size={17} />
              {t("Înapoi", "Back")}
            </button>
            <button
              className="gift-primary"
              type="submit"
              disabled={shippingBani === null || !canQuoteDelivery(shippingRequest)}
            >
              {t("Continuă la plată", "Continue to payment")}
              <ArrowRight size={17} />
            </button>
          </div>
        </form>
      )}
      {step === "payment" && (
        <form className="gift-step-body" onSubmit={submit}>
          <h3>{t("Ultimul pas. Cadoul pleacă de la tine.", "One last step. Send your gift.")}</h3>
          <div className="gift-payment-summary">
            <div>
              <CreditCard size={22} />
              <strong>
                {t("Plată securizată cu cardul · Stripe", "Secure card payment · Stripe")}
              </strong>
              <p>
                {t(
                  "Introduci cardul în pagina securizată de plată. După confirmare pregătim darul și îți trimitem e-mailul comenzii.",
                  "Enter your card on the secure payment page. Once confirmed, we prepare the gift and email your order details.",
                )}
              </p>
            </div>
            <dl>
              {lines.map((line) => (
                <div key={line.productId}>
                  <dt>
                    {names[line.productId]} × {line.quantity}
                  </dt>
                  <dd>
                    {money(
                      line.productId.startsWith("studio-")
                        ? selectedConfigs.find((c) => "studio-" + c.id === line.productId)!
                            .totalBani
                        : giftStandardPrice(
                            models.find((p) => p.id === line.productId)!,
                            line.quantity,
                            standardQty,
                            promotion,
                          ) * line.quantity,
                    )}
                  </dd>
                </div>
              ))}
              {cards.length > 0 && (
                <div>
                  <dt>
                    {t("Felicitări", "Greeting cards")} × {cards.length}
                  </dt>
                  <dd>{money(cards.length * GIFT_CARD_PRICE_BANI)}</dd>
                </div>
              )}
              {fragranceCount > 0 && (
                <div>
                  <dt>
                    {t("Parfum de atelier", "Atelier fragrance")} × {fragranceCount}
                  </dt>
                  <dd>{money(fragranceCount * ATELIER_FRAGRANCE_BANI)}</dd>
                </div>
              )}
              <div>
                <dt>{t("Livrare", "Delivery")}</dt>
                <dd>
                  {shippingBani === null ? t("De confirmat", "To confirm") : money(shippingBani)}
                </dd>
              </div>
              <div>
                <dt>{t("Total de plată", "Total payable")}</dt>
                <dd>{money(total)}</dd>
              </div>
            </dl>
          </div>
          <p>
            {t("Destinatar", "Recipient")} · {gift.recipient.name} ·{" "}
            {shippingOption === "easybox"
              ? locker?.name
              : `${gift.recipient.address}, ${gift.recipient.city}`}
          </p>
          <label className="gift-check">
            <input
              type="checkbox"
              required
              checked={consent}
              disabled={locked}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span>
              {t("Am citit și accept", "I have read and accept")}{" "}
              <Link to="/termeni-de-utilizare" target="_blank">
                {t("termenii de utilizare", "the terms of use")}
              </Link>
              ,{" "}
              <Link to="/retur" target="_blank">
                {t("politica de retur", "the returns policy")}
              </Link>{" "}
              {t("și", "and")}{" "}
              <Link to="/politica-de-confidentialitate" target="_blank">
                {t("informarea de confidențialitate", "the privacy notice")}
              </Link>
              .
            </span>
          </label>
          <input
            className="gift-honeypot"
            tabIndex={-1}
            aria-hidden
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
          {(!config.data?.payments.card.enabled || !config.data?.giftCheckoutEnabled) && (
            <p role="status">
              {t(
                "Plata Stripe nu este disponibilă în acest moment. Reîncearcă mai târziu.",
                "Stripe payment is not available at the moment. Please try again later.",
              )}
            </p>
          )}
          <div className="gift-nav">
            <button
              className="gift-secondary"
              type="button"
              disabled={locked}
              onClick={() => go("delivery")}
            >
              <ArrowLeft size={17} />
              {t("Înapoi", "Back")}
            </button>
            <button
              type="submit"
              className="gift-primary"
              disabled={
                busy ||
                !consent ||
                !config.data?.payments.card.enabled ||
                !config.data?.giftCheckoutEnabled ||
                shippingBani === null
              }
            >
              {busy
                ? t("Pregătim plata…", "Preparing payment…")
                : t("Plătește cu cardul", "Pay by card")}
              <ArrowRight size={17} />
            </button>
          </div>
        </form>
      )}
      {error && (
        <p className="gift-error" role="alert">
          {error}
        </p>
      )}
      {step !== "payment" && (
        <footer className="gift-total">
          <span>
            {qty} {t("cutiuțe", "music boxes")} · {t("subtotal cadou", "gift subtotal")}
          </span>
          <strong>{money(subtotal + serviceTotal)}</strong>
          <IndicativePriceNote english={en} />
          <small>
            {t(
              "Transportul se confirmă după destinație.",
              "Delivery is confirmed after the destination is entered.",
            )}
          </small>
        </footer>
      )}
    </section>
  );
}
