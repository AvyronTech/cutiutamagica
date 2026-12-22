import { customerDeliveryPath, type SavedLocker } from "@/lib/customer-delivery";
import { WorkshopApprovedSummary } from "./WorkshopApprovedSummary";
import type { ApprovedWorkshop } from "@/lib/workshop-approved";
import * as Dialog from "@radix-ui/react-dialog";
import { WorkshopCartPending } from "@/components/workshop/WorkshopCartPending";
import { GiftModeFields } from "@/components/site/GiftMode";
import { emptyGift, giftShippingCustomer } from "@/lib/gift-mode";
import { storeText } from "@/i18n/storefront";
import { CartExtraMagic } from "@/components/site/ProductExtraMagic";
import { RECOVERY_CONSENT_TEXT } from "@/lib/cart-recovery-contracts";
import { useCheckoutProgress } from "@/lib/use-checkout-progress";
import { completeCartProgress, flushCartSession } from "@/lib/cart-session-client";
import { googlePurchase } from "@/lib/google-analytics";
import { subscribeConsent } from "@/lib/cookie-consent";
import { ReturnBenefit } from "@/components/workshop/ReturnBenefit";
import { storefrontRequest } from "@/lib/storefront-request";
import type { PaymentProvider } from "@/lib/checkout-settings";
import { CheckoutDelivery, type DeliveryOffer } from "@/components/site/CheckoutDelivery";
import { isBucharest, sectorFromPostalCode } from "@/lib/bucharest-sector";
import { EasyboxPicker } from "@/components/site/EasyboxPicker";
import { PaymentRecovery } from "@/components/site/PaymentRecovery";
import { pendingPaymentKey, openSecureCheckout, type PendingPayment } from "@/lib/checkout-client";
import { notifyAddedToCart } from "@/lib/notify";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AutoScroll from "embla-carousel-auto-scroll";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Bookmark,
  CreditCard,
  ChevronDown,
  Truck,
  Gift,
  Minus,
  MapPin,
  PackageCheck,
  Plus,
  ShoppingBag,
  ShieldCheck,
  Sparkles,
  TicketPercent,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { isAvailable, MAX_QTY, type Product } from "@/data/products";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import type { CommercePublicConfig } from "@/lib/commerce-operations-contracts";
import type { WebsiteOrderPublicResult } from "@/lib/order-contracts";
import { useShop } from "@/store/shop";
import { ProductImage } from "@/components/site/ProductImage";
import { ProductPrice } from "@/components/site/ProductPrice";
import { BrandMark } from "@/components/site/BrandMark";
import { PreviousPageLink } from "@/components/site/PreviousPageLink";
import { StorefrontHomeLink } from "@/components/site/StorefrontHomeLink";
import type { EasyboxLocker } from "@/lib/easybox";
import { trackGrowthEvent } from "@/lib/growth-events";
import { productLink } from "@/lib/product-url";
import { reviewApi, type Reviewer } from "@/lib/reviews";
import { customerProfilePath, type CustomerProfile } from "@/lib/customer-profile";

type PaymentMethod = "cash_on_delivery" | "card";
type ShippingOption = "home_delivery" | "easybox";
type AppliedPromotion = { code: string; label: string; discount: number; cartSignature: string };
const emptyForm = {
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
const inputClass =
  "mt-1.5 w-full rounded-xl border border-border bg-card/90 px-3 py-2.5 text-base outline-none transition focus:border-[color:var(--gold)] focus:ring-2 focus:ring-[color:var(--gold)]/20 sm:text-sm";

function money(value: number, currency = "RON") {
  return new Intl.NumberFormat("ro-RO", { style: "currency", currency }).format(value);
}

function preferredOnlineProvider(
  options: CommercePublicConfig["payments"]["options"],
): PaymentProvider | null {
  const preferred = options.find((option) => option.id === "stripe" || option.id === "netopia");
  return preferred?.id ?? options[0]?.id ?? null;
}

function usePrefersReducedMotion() {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return reducedMotion;
}

type CheckoutPanel = "delivery" | "payment";
export type WorkshopCheckout = {
  configurationId: string;
  totalBani: number;
  title: string;
  initialPanel: CheckoutPanel;
  open: boolean;
  onClose: () => void;
  onRestoreFocus: () => void;
};

export function CheckoutPage({ workshop }: { workshop?: WorkshopCheckout } = {}) {
  const queryClient = useQueryClient();
  const account = useQuery({
    queryKey: ["reviewer"],
    queryFn: () => reviewApi<Reviewer | null>("/api/v1/reviewer"),
    retry: false,
    staleTime: 30_000,
  });
  const {
    products,
    promotion,
    itemsDetailed,
    analyticsCartItems,
    addToCart,
    setQty,
    removeFromCart,
    giftListDetailed,
    saveForGiftList,
    moveGiftToCart,
    removeFromGiftList,
    totalQty: cartQuantity,
    clearCart,
    totals,
  } = useShop();
  const workshopConfigurationId = workshop?.configurationId;
  const totalQty = workshop ? 1 : cartQuantity;
  const hasItems = totalQty > 0;
  const savedProfile = useQuery({
    queryKey: ["customer-profile", account.data?.id],
    queryFn: () => reviewApi<CustomerProfile>(customerProfilePath),
    enabled: Boolean(account.data?.id && hasItems),
    retry: false,
    staleTime: 30_000,
  });
  const savedLockers = useQuery({
    queryKey: ["customer", account.data?.id, "saved-lockers"],
    queryFn: () => reviewApi<SavedLocker[]>(customerDeliveryPath),
    enabled: Boolean(account.data?.id && hasItems),
    retry: false,
    staleTime: 30000,
  });
  const savedEasybox = savedLockers.data?.find((l) => l.provider === "sameday");
  const hasPersonalization = Boolean(workshop) || itemsDetailed.some((item) => item.workshop);
  const orderLines = workshop
    ? [{ productId: `studio-${workshop.configurationId}`, quantity: 1 }]
    : itemsDetailed.map((item) => ({
        productId: item.id,
        quantity: item.qty,
        fragranceUnits: item.fragranceUnits,
        extras: item.extras,
      }));
  const personalizedLines = orderLines
    .filter((line) => line.productId.startsWith("studio-"))
    .map((line) => ({ id: line.productId.slice(7), quantity: line.quantity }));
  const summaryQuery = useQuery({
    queryKey: ["workshop-approved-summary", account.data?.id, personalizedLines.map((l) => l.id)],
    enabled: hasPersonalization && Boolean(account.data?.id) && personalizedLines.length > 0,
    queryFn: () =>
      Promise.all(
        personalizedLines.map((l) =>
          reviewApi<ApprovedWorkshop>(`/api/v1/workshop/configurations/${l.id}/summary`),
        ),
      ),
    retry: false,
    staleTime: 0,
  });
  const [approvedSummaryKey, setApprovedSummaryKey] = useState("");
  const trackedLines = orderLines.map((item) => ({ id: item.productId, qty: item.quantity }));
  const productsTotal = workshop ? workshop.totalBani / 100 : totals.productsTotal;
  const cartServices = workshop ? 0 : totals.fragrance + totals.extraMagic;
  const checkoutValue = workshop ? productsTotal : totals.total;
  const deliveryPanel = useRef<HTMLDetailsElement>(null);
  const paymentPanel = useRef<HTMLDetailsElement>(null);
  const accountMessage = account.data
    ? "Ești conectat în contul tău."
    : hasPersonalization
      ? "Pentru cutiuța personalizată, folosește contul în care ai confirmat configurația."
      : "Finalizezi ca invitat, fără să creezi cont.";
  const idempotencyKey = useRef<string | null>(null);
  const submissionBody = useRef<string | null>(null);
  const submissionInFlight = useRef(false);
  const inlineSubmitRef = useRef<HTMLButtonElement | null>(null);
  const checkoutFinished = useRef(false);
  const abandonmentState = useRef({
    enabled: false,
    eventKey: "",
    value: 0,
    quantity: 0,
    itemKinds: 0,
  });
  const [config, setConfig] = useState<CommercePublicConfig | null>(null);
  const [confirmation, setConfirmation] = useState<WebsiteOrderPublicResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [stalePersonalization, setStalePersonalization] = useState(false);
  const [website, setWebsite] = useState("");
  const [form, setForm] = useState(emptyForm);
  const previousOwner = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (previousOwner.current && previousOwner.current !== account.data?.id) {
      setForm(emptyForm);
      setPromotionCode("");
      setAppliedPromotion(null);
    }
    previousOwner.current = account.data?.id;
  }, [account.data?.id]);
  useEffect(() => {
    const email = account.data?.email;
    if (email) setForm((current) => (current.email ? current : { ...current, email }));
  }, [account.data]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash_on_delivery");
  const paymentChoiceTouched = useRef(false);
  const [shippingOption, setShippingOption] = useState<ShippingOption>("home_delivery");
  const [shippingCourier, setShippingCourier] = useState("");
  const [easyboxLocker, setEasyboxLocker] = useState<EasyboxLocker | null>(null);
  const [recoveryConsent, setRecoveryConsent] = useState(false);
  const [recoveryLanguage, setRecoveryLanguage] = useState<"ro" | "en">("ro");
  useEffect(() => {
    try {
      const choice = localStorage.getItem("cutiuta:menu-language");
      setRecoveryLanguage(
        choice === "en" || (choice !== "ro" && navigator.language.toLowerCase().startsWith("en"))
          ? "en"
          : "ro",
      );
    } catch {
      /* optional language preference */
    }
  }, []);
  const recoveryConfig = useQuery({
    queryKey: ["cart-recovery-config"],
    queryFn: () =>
      reviewApi<{ enabled: boolean; version: string; text: string }>(
        "/api/v1/cart/recovery/config",
      ),
    enabled: hasItems && !workshop,
    staleTime: 60_000,
    retry: false,
  });
  const [gift, setGift] = useState(emptyGift);
  const [declineReviewEmail, setDeclineReviewEmail] = useState(false);
  const [consent, setConsent] = useState(false);
  const [paymentProvider, setPaymentProvider] = useState<PaymentProvider>("stripe");
  const [pendingPayment, setPendingPayment] = useState<PendingPayment | null>(null);
  const [recovering, setRecovering] = useState(true);
  const [submissionLocked, setSubmissionLocked] = useState(false);
  const [quote, setQuote] = useState<{ offer: DeliveryOffer; context: string } | null>(null);
  const [promotionCode, setPromotionCode] = useState("");
  const [appliedPromotion, setAppliedPromotion] = useState<AppliedPromotion | null>(null);
  const [promotionBusy, setPromotionBusy] = useState(false);
  const [promotionError, setPromotionError] = useState("");
  const [promotionExpanded, setPromotionExpanded] = useState(false);
  const [activeCheckoutStep, setActiveCheckoutStep] = useState(1);
  const [inlineSubmitVisible, setInlineSubmitVisible] = useState(false);
  const cartSignature = JSON.stringify(
    workshop
      ? orderLines
      : itemsDetailed.map((item) => [item.id, item.qty, item.fragranceUnits, item.extras]),
  );
  const activePromotion =
    appliedPromotion?.cartSignature === cartSignature ? appliedPromotion : null;
  const productsAfterCode = Math.max(0, productsTotal - (activePromotion?.discount ?? 0));
  const restoreTouched = useRef(false);
  const restoredPromotion = useRef(false);
  const progress = useCheckoutProgress(
    {
      customer: form,
      gift,
      recoveryConsent,
      language: recoveryLanguage,
      paymentMethod,
      paymentProvider,
      shippingOption,
      shippingCourier,
      easyboxLocker,
      promotionCode,
    },
    (draft) => {
      if (restoreTouched.current) return;
      setRecoveryConsent(draft.recoveryConsent === true);
      if (draft.gift) setGift(draft.gift);
      if (draft.customer)
        setForm((current) => ({
          ...current,
          ...Object.fromEntries(
            Object.entries(draft.customer!).filter(
              ([key]) => !current[key as keyof typeof current],
            ),
          ),
        }));
      if (draft.paymentMethod && draft.paymentMethod !== "bank_transfer") {
        paymentChoiceTouched.current = true;
        setPaymentMethod(draft.paymentMethod);
      }
      if (draft.paymentProvider) setPaymentProvider(draft.paymentProvider);
      if (draft.shippingOption) setShippingOption(draft.shippingOption);
      if (draft.shippingCourier) setShippingCourier(draft.shippingCourier);
      if (draft.easyboxLocker !== undefined)
        setEasyboxLocker(
          draft.easyboxLocker
            ? { ...draft.easyboxLocker, postalCode: draft.easyboxLocker.postalCode ?? null }
            : null,
        );
      if (draft.promotionCode) {
        setPromotionCode(draft.promotionCode);
        restoredPromotion.current = true;
      }
    },
    account.data?.id,
    !workshop &&
      !account.isPending &&
      hasItems &&
      !confirmation &&
      !pendingPayment &&
      !submitting &&
      !submissionLocked,
  );
  const recommendsAdvancePayment =
    Boolean(workshop) ||
    itemsDetailed.some(
      (item) => item.product.prepaymentRecommended || /personalizat/i.test(item.product.category),
    );
  const onlineOptions = config?.payments.options ?? [];
  const deliveryRequest = {
    customer: form,
    gift,
    items: orderLines,
    paymentMethod,
    shippingOption,
    easyboxLockerId: shippingOption === "easybox" ? easyboxLocker?.id : undefined,
    promotionCode: activePromotion?.code,
  };
  const deliveryContext = JSON.stringify({ ...deliveryRequest, total: productsAfterCode });
  const sectorLocation =
    shippingOption === "easybox" && easyboxLocker
      ? easyboxLocker
      : giftShippingCustomer(form, gift);
  const needsSector =
    isBucharest(sectorLocation.city, sectorLocation.county) &&
    !(shippingOption === "easybox" && sectorFromPostalCode(easyboxLocker?.postalCode ?? ""));
  const activeQuote =
    quote?.context === deliveryContext && Date.parse(quote.offer.expiresAt) > Date.now()
      ? quote.offer
      : null;
  useEffect(() => {
    if (workshop) return;
    const button = inlineSubmitRef.current;
    if (!hasItems || recovering || !button) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInlineSubmitVisible(entry.isIntersecting),
      { rootMargin: "0px 0px -88px 0px" },
    );
    observer.observe(button);
    return () => observer.disconnect();
  }, [hasItems, recovering, workshop]);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(pendingPaymentKey);
      if (raw) {
        const saved = JSON.parse(raw) as PendingPayment;
        if (
          saved.order?.orderId &&
          saved.order?.publicToken &&
          saved.items?.every(
            (i) => typeof i.id === "string" && Number.isInteger(i.qty) && i.qty > 0,
          ) &&
          (!workshopConfigurationId ||
            (saved.source === "workshop_direct" &&
              saved.items.some((i) => i.id === `studio-${workshopConfigurationId}`)))
        )
          setPendingPayment(saved);
      }
    } catch {
      /* Checkout remains available when storage is disabled. */
    }
    setRecovering(false);
  }, [workshopConfigurationId]);
  useEffect(() => {
    if (!quote) return;
    const timeout = setTimeout(
      () => setQuote(null),
      Math.max(0, Date.parse(quote.offer.expiresAt) - Date.now()),
    );
    return () => clearTimeout(timeout);
  }, [quote]);
  const cartProductIds = useMemo(
    () => new Set(itemsDetailed.map((item) => item.product.id)),
    [itemsDetailed],
  );
  const recommendations = useMemo(
    () =>
      products
        .filter((product) => isAvailable(product) && !cartProductIds.has(product.id))
        .slice(0, 8),
    [cartProductIds, products],
  );
  const [configFailed, setConfigFailed] = useState(false);
  useEffect(() => {
    if (confirmation || pendingPayment) checkoutFinished.current = true;
  }, [confirmation, pendingPayment]);

  useEffect(() => {
    if (recovering || totalQty < 1 || confirmation || pendingPayment) return;
    const measure = () => {
      const eventKey = `checkout:${cartSignature}`;
      trackGrowthEvent("checkout_start", {
        value: checkoutValue,
        analyticsItems: workshop
          ? [
              {
                item_id: "personalizat",
                item_name: "Cutiuță muzicală personalizată",
                price: workshop.totalBani / 100,
                quantity: 1,
              },
            ]
          : analyticsCartItems,
        quantity: totalQty,
        once: `${eventKey}:start`,
      });
    };
    measure();
    return subscribeConsent(measure);
  }, [
    cartSignature,
    confirmation,
    pendingPayment,
    recovering,
    totalQty,
    checkoutValue,
    workshop,
    analyticsCartItems,
  ]);

  abandonmentState.current = {
    enabled: !recovering && totalQty > 0 && !confirmation && !pendingPayment,
    eventKey: `checkout:${cartSignature}`,
    value: checkoutValue,
    quantity: totalQty,
    itemKinds: orderLines.length,
  };

  useEffect(() => {
    const recordAbandonment = () => {
      const state = abandonmentState.current;
      if (checkoutFinished.current || !state.enabled) return;
      trackGrowthEvent("checkout_abandon", {
        value: state.value,
        quantity: state.quantity,
        properties: { itemKinds: state.itemKinds },
        once: `${state.eventKey}:abandon`,
        beacon: true,
      });
    };
    window.addEventListener("pagehide", recordAbandonment);
    return () => {
      window.removeEventListener("pagehide", recordAbandonment);
      recordAbandonment();
    };
  }, []);

  const loadConfig = useCallback(() => {
    setConfigFailed(false);
    queryClient
      .fetchQuery({
        queryKey: ["commerce-public-config"],
        staleTime: 30_000,
        queryFn: () => reviewApi<CommercePublicConfig>("/api/v1/commerce/config"),
      })
      .then((data) => {
        setConfig(data);
        const preferredProvider = preferredOnlineProvider(data.payments.options);
        if (preferredProvider && !paymentChoiceTouched.current) {
          setPaymentMethod("card");
          setPaymentProvider(preferredProvider);
        }
      })
      .catch(() => {
        setConfigFailed(true);
        // id fix: o singură notificare, chiar dacă efectul se reia.
        toast.error("Opțiunile comerciale nu au putut fi încărcate.", { id: "commerce-config" });
      });
  }, [queryClient]);

  useEffect(() => {
    if (hasItems) loadConfig();
  }, [hasItems, loadConfig]);

  useEffect(() => {
    if (!hasItems) return;
    storefrontRequest("/api/v1/reviewer", { credentials: "same-origin" })
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as {
          data: { displayName: string; email: string } | null;
        };
      })
      .then((payload) => {
        if (!payload?.data) return;
        setForm((current) => ({
          ...current,
          name: current.name || payload.data!.displayName,
          email: current.email || payload.data!.email,
        }));
      })
      .catch(() => undefined);
  }, [hasItems]);

  useEffect(() => {
    if (workshop || !hasItems) return;
    const sections = [1, 2, 3]
      .map((step) => document.getElementById(`checkout-step-${step}`))
      .filter((section): section is HTMLElement => Boolean(section));
    if (!sections.length) return;
    let frame = 0;
    const updateActiveStep = () => {
      frame = 0;
      const readingLine = window.innerHeight * 0.45;
      const current = sections.reduce((active, section, index) => {
        return section.getBoundingClientRect().top <= readingLine ? index + 1 : active;
      }, 1);
      setActiveCheckoutStep(current);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(updateActiveStep);
    };
    updateActiveStep();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [hasItems, recovering, workshop]);

  useEffect(() => {
    if (!config) return;
    const preferredProvider = preferredOnlineProvider(config.payments.options);
    if (shippingOption === "easybox" && !config?.shipping.easyboxEnabled) {
      setShippingOption("home_delivery");
      setEasyboxLocker(null);
    }
    if (
      shippingOption === "easybox" &&
      easyboxLocker?.supportsCashOnDelivery === false &&
      paymentMethod === "cash_on_delivery" &&
      preferredProvider
    ) {
      setPaymentMethod("card");
      setPaymentProvider(preferredProvider);
    }
    if (paymentMethod === "card" && !config?.payments.options.length)
      setPaymentMethod("cash_on_delivery");
    if (preferredProvider && !config?.payments.options.some((o) => o.id === paymentProvider))
      setPaymentProvider(preferredProvider);
  }, [config, easyboxLocker, paymentMethod, shippingOption, paymentProvider]);

  const shippingCost = useMemo(() => {
    if (activeQuote) return activeQuote.price;
    if (shippingOption === "easybox") return null;
    if (!config) return null;
    if (config.shipping.liveQuotesEnabled) return null;
    if (config.shipping.requiresConfirmation) return null;
    if (config.shipping.freeOver != null && productsAfterCode >= config.shipping.freeOver) return 0;
    return config.shipping.standardPrice;
  }, [config, shippingOption, productsAfterCode, activeQuote]);
  const approvedKey = JSON.stringify({
    configurations: personalizedLines,
    subtotal: productsAfterCode + cartServices,
    shippingCost,
    shippingOption,
    quote: activeQuote?.id,
  });
  const summaryApproved = Boolean(
    summaryQuery.data &&
    summaryQuery.data.length === personalizedLines.length &&
    !summaryQuery.isError &&
    approvedSummaryKey === approvedKey,
  );
  const homeDeliveryPreview =
    shippingOption === "home_delivery"
      ? shippingCost
      : !config || config.shipping.requiresConfirmation || config.shipping.liveQuotesEnabled
        ? null
        : config.shipping.freeOver != null && productsAfterCode >= config.shipping.freeOver
          ? 0
          : config.shipping.standardPrice;

  async function applyPromotion() {
    if (promotionCode.trim().length < 4 || promotionBusy) return;
    setPromotionBusy(true);
    setPromotionError("");
    setQuote(null);
    try {
      const response = await storefrontRequest("/api/v1/promotions/validate", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          code: promotionCode,
          email: form.email,
          phone: form.phone,
          items: orderLines,
        }),
      });
      const payload = (await response.json()) as {
        data?: { code: string; label: string; discount: number };
        error?: { message?: string };
      };
      if (!response.ok || !payload.data) {
        throw new Error(payload.error?.message || "Codul nu a putut fi aplicat.");
      }
      setPromotionCode(payload.data.code);
      setAppliedPromotion({ ...payload.data, cartSignature });
      toast.success(`${payload.data.label} a fost aplicat.`);
    } catch (error) {
      setAppliedPromotion(null);
      setPromotionError(error instanceof Error ? error.message : "Codul nu a putut fi aplicat.");
    } finally {
      setPromotionBusy(false);
    }
  }

  useEffect(() => {
    if (
      !progress.ready ||
      !restoredPromotion.current ||
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email) ||
      !hasItems
    )
      return;
    restoredPromotion.current = false;
    void applyPromotion();
    // Revalidate the restored code once identity is available; manual application remains unchanged.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress.ready, form.email, cartSignature, hasItems]);

  const showCheckout = (content: React.ReactNode) =>
    workshop ? (
      <WorkshopCheckoutDialog
        checkout={workshop}
        locked={submitting || (submissionLocked && !pendingPayment && !confirmation)}
      >
        {content}
      </WorkshopCheckoutDialog>
    ) : (
      content
    );
  if (recovering && workshop)
    return showCheckout(<p role="status">{storeText("Pregătim comanda…")}</p>);
  if (recovering)
    return (
      <div className="checkout-page">
        <CheckoutAtmosphere />
        <CheckoutMobileHeader
          totalQty={totalQty}
          title="Coșul tău"
          subtitle="Pregătim produsele alese"
        />
        <div
          role="status"
          className="relative z-[1] mx-auto max-w-xl px-4 py-24 text-center text-muted-foreground"
        >
          Pregătim coșul tău…
        </div>
      </div>
    );
  if (pendingPayment)
    return showCheckout(
      <div className={workshop ? "work-checkout-result" : "checkout-page"}>
        {!workshop && (
          <>
            <CheckoutAtmosphere />
            <CheckoutMobileHeader
              totalQty={totalQty}
              title="Plată securizată"
              subtitle="Verificăm starea comenzii"
            />
          </>
        )}
        <div className="relative z-[1]">
          <PaymentRecovery
            pending={pendingPayment}
            onDismiss={() => {
              try {
                sessionStorage.removeItem(pendingPaymentKey);
              } catch {
                /* Storage can be restricted by the browser. */
              }
              setPendingPayment(null);
              checkoutFinished.current = false;
              setSubmissionLocked(false);
              idempotencyKey.current = null;
              submissionBody.current = null;
            }}
            onPaid={(status) => {
              googlePurchase(
                {
                  ...pendingPayment.order,
                  analyticsItems: pendingPayment.order.analyticsItems ?? status.analyticsItems,
                },
                pendingPayment.items,
              );
              // Consume only purchased quantities; preserve other items added after checkout began.
              for (const purchased of pendingPayment.source ? [] : pendingPayment.items) {
                const current = itemsDetailed.find((i) => i.id === purchased.id);
                if (current) setQty(current.id, Math.max(0, current.qty - purchased.qty));
              }
              try {
                sessionStorage.removeItem(pendingPaymentKey);
              } catch {
                /* Storage may be restricted. */
              }
            }}
          />
        </div>
      </div>,
    );
  if (confirmation) {
    return showCheckout(
      <div
        className={workshop ? "work-checkout-result" : "checkout-page checkout-confirmation-page"}
      >
        {!workshop && (
          <>
            <CheckoutAtmosphere />
            <CheckoutMobileHeader
              totalQty={0}
              title="Comandă înregistrată"
              subtitle="Detaliile sunt mai jos"
            />
          </>
        )}
        <div
          className={`relative z-[1] mx-auto max-w-xl px-4 text-center ${workshop ? "py-8" : "py-20"}`}
        >
          <div className="wood-grain mx-auto flex h-16 w-16 items-center justify-center rounded-full text-[color:var(--gold)]">
            <Check className="h-8 w-8" />
          </div>
          <p className="checkout-confirmation-kicker">Comandă confirmată</p>
          <h1 className="font-display mt-2 text-4xl">Comanda a fost înregistrată</h1>
          <p className="mt-3 text-muted-foreground">
            Numărul comenzii este <strong>{confirmation.orderNumber}</strong>. Vei primi detaliile
            la adresa de e-mail completată.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Ai nevoie de o corectare? Scrie-ne la{" "}
            <a className="underline" href="mailto:comenzi@cutiutamagica.eu">
              comenzi@cutiutamagica.eu
            </a>
            .
          </p>
          <div className="mt-5 rounded-lg border border-border bg-card p-4 text-sm">
            <div className="flex justify-between">
              <span>Livrare</span>
              <span>
                {confirmation.shippingPending
                  ? "Se confirmă separat"
                  : money(confirmation.shipping, confirmation.currency)}
              </span>
            </div>
            <div className="mt-2 flex justify-between font-medium">
              <span>
                {confirmation.shippingPending
                  ? "Produse, fără livrare"
                  : "Total de achitat la livrare"}
              </span>
              <span>{money(confirmation.total, confirmation.currency)}</span>
            </div>
          </div>
          {confirmation.shippingPending && (
            <p className="mt-4 rounded-xl border border-amber-600/20 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-950">
              Comanda este plasată. Îți comunicăm separat costul livrării, iar expedierea începe
              numai după acordul tău asupra totalului final.
            </p>
          )}
          <Link
            to="/produse"
            className="mt-8 inline-block rounded-full bg-primary px-6 py-3 text-sm text-primary-foreground"
          >
            Înapoi la cutiuțe
          </Link>
        </div>
      </div>,
    );
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const fail = (message: string, panel?: React.RefObject<HTMLDetailsElement | null>) => {
      if (panel?.current) {
        panel.current.open = true;
        panel.current.querySelector("summary")?.focus();
      }
      setSubmitError(message);
      toast.error(storeText(message));
    };
    setSubmitError("");
    setStalePersonalization(false);
    if (!config) return fail("Așteaptă încărcarea opțiunilor de plată și livrare.");
    if (!consent) return fail("Confirmă termenii comenzii și politica de retur.");
    if (totalQty === 0 && !submissionLocked) return fail("Coșul este gol.");
    if (!submissionLocked && hasPersonalization && !summaryApproved)
      return fail("Confirmă fișa actuală a personalizării înainte de comandă.");
    if (submissionInFlight.current) return;
    if (shippingOption === "easybox" && (!easyboxLocker || !activeQuote))
      return fail("Alege un easybox și confirmă tariful înainte de comandă.", deliveryPanel);
    if (
      shippingOption === "easybox" &&
      easyboxLocker?.supportsCashOnDelivery === false &&
      paymentMethod === "cash_on_delivery"
    )
      return fail("Acest Easybox nu acceptă ramburs. Alege alt punct sau plata online.");
    if (shippingOption === "home_delivery" && config.shipping.liveQuotesEnabled && !activeQuote)
      return fail(
        "Alege un curier și confirmă oferta de livrare înainte de comandă.",
        deliveryPanel,
      );
    if (!submissionLocked && paymentMethod === "card" && shippingCost == null)
      return fail("Confirmă costul livrării înainte de plata online.", deliveryPanel);
    if (!idempotencyKey.current) idempotencyKey.current = crypto.randomUUID();
    submissionInFlight.current = true;
    setSubmitting(true);
    setSubmissionLocked(true);
    try {
      if (!workshop) await flushCartSession().catch(() => undefined);
      if (!submissionBody.current)
        submissionBody.current = JSON.stringify({
          idempotencyKey: idempotencyKey.current,
          ...(workshop ? { purchaseSource: "workshop_direct" } : {}),
          website,
          customer: form,
          gift,
          paymentMethod,
          shippingOption,
          paymentProvider: paymentMethod === "card" ? paymentProvider : undefined,
          shippingQuoteId: activeQuote?.id,
          easyboxLockerId: shippingOption === "easybox" ? easyboxLocker?.id : undefined,
          promotionCode: activePromotion?.code,
          expectedTotalBani: Math.round(
            (productsAfterCode + cartServices + (shippingCost ?? 0)) * 100,
          ),
          declineReviewEmail,
          checkoutConsentAccepted: true,
          checkoutConsentVersion: config.policies.checkoutConsentVersion,
          items: orderLines,
        });
      const response = await storefrontRequest("/api/v1/orders", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: submissionBody.current,
      });
      const payload = (await response.json()) as {
        data?: WebsiteOrderPublicResult;
        error?: { message?: string; code?: string };
      };
      if (!response.ok || !payload.data) {
        if (response.status === 409 && payload.error?.code === "STUDIO_CONFIGURATION_STALE")
          setStalePersonalization(true);
        if (response.status >= 400 && response.status < 500) {
          setSubmissionLocked(false);
          idempotencyKey.current = null;
          submissionBody.current = null;
        }
        throw new Error(payload.error?.message || "Comanda nu a putut fi înregistrată.");
      }
      const result = payload.data;
      if (!workshop) completeCartProgress();
      if (paymentMethod === "card") {
        const pending: PendingPayment = {
          order: result,
          items: trackedLines,
          ...(workshop ? { source: "workshop_direct" } : {}),
        };
        checkoutFinished.current = true;
        setPendingPayment(pending);
        try {
          sessionStorage.setItem(pendingPaymentKey, JSON.stringify(pending));
        } catch {
          // The payment still opens when private browsing blocks optional recovery storage.
        }
        await openSecureCheckout(result);
        return;
      }
      checkoutFinished.current = true;
      googlePurchase(result, trackedLines);
      setConfirmation(result);
      if (!workshop) clearCart();
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Încearcă din nou.");
      toast.error("Operația nu a putut fi finalizată.", {
        description: error instanceof Error ? error.message : "Încearcă din nou.",
      });
    } finally {
      submissionInFlight.current = false;
      setSubmitting(false);
    }
  }

  const orderForm = (
    <form
      id="checkout-form"
      onSubmit={submit}
      onInvalidCapture={(event) => {
        if (workshop && event.target instanceof HTMLElement) {
          let region = event.target.closest("details");
          while (region) {
            region.open = true;
            region = region.parentElement?.closest("details") ?? null;
          }
        }
        setSubmitError("Completează câmpurile obligatorii înainte de a continua.");
      }}
      className="checkout-form mt-7 space-y-5"
    >
      {submissionLocked && (
        <p role="status" className="rounded-xl border border-amber-500/30 p-4 text-sm">
          Păstrăm datele comenzii cât timp verificăm trimiterea. Reîncearcă pentru a primi
          confirmarea aceleiași comenzi.
        </p>
      )}
      <fieldset
        disabled={submitting || submissionLocked}
        className="min-w-0 space-y-5 disabled:opacity-80"
      >
        <CheckoutDisclosure
          enabled={Boolean(workshop)}
          panelRef={deliveryPanel}
          initialOpen={workshop?.initialPanel === "delivery"}
          title="Livrare"
          hint={config?.shipping.easyboxEnabled ? "Adresă, curier sau Easybox" : "Adresă și curier"}
          icon={<Truck size={20} aria-hidden />}
        >
          <GiftModeFields value={gift} onChange={setGift} />
          <section
            id="checkout-step-1"
            className="checkout-contact rounded-2xl border border-[color:var(--gold)]/25 bg-card/90 p-4 shadow-soft backdrop-blur-md"
          >
            <h2 className="checkout-step-heading font-display text-xl sm:text-2xl">
              <span aria-hidden>1</span>
              <span>
                Date
                <small>
                  {gift.enabled
                    ? "Datele cumpărătorului pentru facturare"
                    : "Doar informațiile necesare livrării"}
                </small>
              </span>
            </h2>
            {!gift.enabled && shippingOption === "home_delivery" && savedProfile.data?.address && (
              <button
                type="button"
                className="checkout-use-profile"
                onClick={() => {
                  const saved = savedProfile.data;
                  if (saved?.accountId !== account.data?.id || !saved?.address) return;
                  const { line1, city, county, postalCode, sector, recipientName, recipientPhone } =
                    saved.address;
                  restoreTouched.current = true;
                  setForm((current) => ({
                    ...current,
                    name: recipientName || current.name,
                    phone: recipientPhone || saved.phone || current.phone,
                    address: line1,
                    city,
                    county,
                    postalCode,
                    sector,
                  }));
                }}
              >
                <MapPin size={16} aria-hidden /> Folosește telefonul și adresa din profil
              </button>
            )}
            <div className="checkout-fields mt-3 grid grid-cols-2 gap-x-2.5 gap-y-2 sm:gap-x-3">
              <label className="col-span-2 block text-xs font-medium text-muted-foreground sm:col-span-1">
                Nume complet
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  name="name"
                  autoComplete="section-buyer name"
                  autoCapitalize="words"
                  enterKeyHint="next"
                  aria-label="Nume complet"
                  value={form.name}
                  onChange={(e) => setForm((current) => ({ ...current, name: e.target.value }))}
                  placeholder="Nume complet"
                  className={inputClass}
                />
              </label>
              <label className="col-span-2 block text-xs font-medium text-muted-foreground sm:col-span-1">
                E-mail
                <input
                  required
                  type="email"
                  name="email"
                  autoComplete="section-buyer email"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="next"
                  aria-label="E-mail"
                  value={form.email}
                  onChange={(e) => {
                    setRecoveryConsent(false);
                    setForm((current) => ({ ...current, email: e.target.value }));
                  }}
                  placeholder="E-mail"
                  className={inputClass}
                />
              </label>
              <label className="col-span-2 block text-xs font-medium text-muted-foreground sm:col-span-1">
                Telefon (pentru curier)
                <input
                  required
                  type="tel"
                  minLength={8}
                  maxLength={30}
                  name="phone"
                  autoComplete="section-buyer tel"
                  enterKeyHint="next"
                  inputMode="tel"
                  aria-label="Telefon"
                  value={form.phone}
                  onChange={(e) => setForm((current) => ({ ...current, phone: e.target.value }))}
                  placeholder="Telefon"
                  className={inputClass}
                />
              </label>
              <label className="block text-xs font-medium text-muted-foreground">
                Județ
                <input
                  required
                  name="county"
                  autoComplete="section-buyer address-level1"
                  autoCapitalize="words"
                  enterKeyHint="next"
                  aria-label="Județ"
                  value={form.county}
                  onChange={(e) => setForm((current) => ({ ...current, county: e.target.value }))}
                  placeholder="Județ"
                  className={inputClass}
                />
              </label>
              <label className="block text-xs font-medium text-muted-foreground">
                Localitate
                <input
                  required
                  name="city"
                  autoComplete="section-buyer address-level2"
                  autoCapitalize="words"
                  enterKeyHint="next"
                  aria-label="Localitate"
                  value={form.city}
                  onChange={(e) => setForm((current) => ({ ...current, city: e.target.value }))}
                  placeholder="Localitate"
                  className={inputClass}
                />
              </label>
              {needsSector && (
                <label className="col-span-2 block text-xs font-medium text-muted-foreground sm:col-span-1">
                  Sectorul livrării
                  <select
                    required={!sectorFromPostalCode(sectorLocation.postalCode ?? "")}
                    name="delivery-sector"
                    aria-label="Sectorul livrării"
                    value={
                      gift.enabled && gift.directDelivery ? gift.recipient.sector : form.sector
                    }
                    onChange={(e) =>
                      gift.enabled && gift.directDelivery
                        ? setGift({
                            ...gift,
                            recipient: {
                              ...gift.recipient,
                              sector: Number(e.target.value),
                            },
                          })
                        : setForm({ ...form, sector: Number(e.target.value) })
                    }
                    className={inputClass}
                  >
                    <option value={0}>Alege sectorul</option>
                    {[1, 2, 3, 4, 5, 6].map((sector) => (
                      <option key={sector} value={sector}>
                        Sector {sector}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="col-span-2 block text-xs font-medium text-muted-foreground">
                Adresă
                <input
                  required
                  minLength={5}
                  maxLength={300}
                  name="address"
                  autoComplete="section-buyer street-address"
                  enterKeyHint="next"
                  aria-label="Adresă"
                  value={form.address}
                  onChange={(e) => setForm((current) => ({ ...current, address: e.target.value }))}
                  placeholder="Adresă (stradă, nr, bl, ap)"
                  className={inputClass}
                />
              </label>
              <details
                className="checkout-optional-fields col-span-2"
                open={
                  paymentMethod === "card" && paymentProvider === "revolut_pay" ? true : undefined
                }
              >
                <summary>Detalii opționale: cod poștal sau mesaj cadou</summary>
                <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                  <label className="block text-xs font-medium text-muted-foreground">
                    {paymentMethod === "card" && paymentProvider === "revolut_pay"
                      ? "Cod poștal"
                      : "Cod poștal (opțional)"}
                    <input
                      required={paymentMethod === "card" && paymentProvider === "revolut_pay"}
                      pattern="[0-9]{6}"
                      maxLength={6}
                      inputMode="numeric"
                      name="postal-code"
                      autoComplete="section-buyer postal-code"
                      enterKeyHint="done"
                      aria-label="Cod poștal"
                      value={form.postalCode}
                      onChange={(e) =>
                        setForm((current) => ({ ...current, postalCode: e.target.value }))
                      }
                      placeholder="Cod poștal"
                      className={inputClass}
                    />
                  </label>
                  <label className="block text-xs font-medium text-muted-foreground">
                    Mesaj cadou (opțional)
                    <textarea
                      aria-label="Mesaj cadou sau observații"
                      value={form.notes}
                      onChange={(e) =>
                        setForm((current) => ({ ...current, notes: e.target.value }))
                      }
                      placeholder="Mesaj cadou sau observații"
                      rows={2}
                      className={inputClass}
                    />
                  </label>
                </div>
              </details>
            </div>
          </section>

          {recoveryConfig.data?.enabled && (
            <label className="flex gap-3 rounded-xl border border-border bg-card/80 p-4 text-xs leading-relaxed">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 shrink-0"
                checked={recoveryConsent}
                disabled={!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)}
                onChange={(e) => setRecoveryConsent(e.target.checked)}
              />
              <span>
                {RECOVERY_CONSENT_TEXT}
                <span className="mt-1 block text-muted-foreground">
                  Opțional. Te poți dezabona gratuit din fiecare mesaj. Datele necesare se păstrează
                  criptat cel mult 30 de zile.
                </span>
              </span>
            </label>
          )}
          <ChoiceSection step={2} title="Livrare" subtitle="Alegi cum ajunge povestea la tine">
            <div className="checkout-delivery-early sm:col-span-2" role="status">
              <PackageCheck className="h-4 w-4 shrink-0" aria-hidden />
              <div>
                <strong>Costul livrării</strong>
                <span>
                  {!config
                    ? "Încărcăm opțiunile…"
                    : shippingCost === 0
                      ? "Transportul este inclus în această comandă."
                      : shippingCost != null
                        ? `${money(shippingCost)} ${shippingOption === "easybox" ? "la Easybox" : "prin curier"}.`
                        : shippingOption === "easybox"
                          ? easyboxLocker
                            ? "Punctul este ales. Completează datele pentru calculul tarifului Easybox."
                            : "Alege un punct Easybox și vezi prețul înainte de comandă."
                          : "Completează adresa și alege oferta potrivită."}
                </span>
              </div>
            </div>
            <Choice
              name="shipping-method"
              selected={shippingOption === "home_delivery"}
              onChange={() => {
                setShippingOption("home_delivery");
                setQuote(null);
              }}
              icon={<PackageCheck className="h-5 w-5" />}
              title="Curier la adresă"
              note={
                homeDeliveryPreview == null
                  ? config?.shipping.liveQuotesEnabled
                    ? "Vezi curierii și tarifele disponibile"
                    : "Îți confirmăm costul înainte de expediere"
                  : activeQuote && shippingOption === "home_delivery"
                    ? `${activeQuote.courier} · ${homeDeliveryPreview === 0 ? "transport inclus" : money(homeDeliveryPreview)}`
                    : homeDeliveryPreview === 0
                      ? "Transport inclus"
                      : money(homeDeliveryPreview)
              }
            />
            <Choice
              name="shipping-method"
              disabled={!config?.shipping.easyboxEnabled}
              selected={shippingOption === "easybox"}
              onChange={() => {
                setShippingOption("easybox");
                setQuote(null);
              }}
              icon={<MapPin className="h-5 w-5" />}
              title="SAMEDAY Easybox"
              note={
                !config?.shipping.easyboxEnabled
                  ? "Momentan indisponibil"
                  : activeQuote && shippingOption === "easybox"
                    ? shippingCost === 0
                      ? "Transport inclus"
                      : money(activeQuote.price)
                    : easyboxLocker
                      ? "Confirmă tariful punctului ales"
                      : "Alege punctul pe hartă"
              }
            />
            {shippingOption === "easybox" && config?.shipping.easyboxEnabled && (
              <>
                {savedEasybox && !gift.enabled && (
                  <button
                    type="button"
                    className="magic-button magic-button--outline"
                    onClick={() => {
                      restoreTouched.current = true;
                      setEasyboxLocker({ ...savedEasybox, id: Number(savedEasybox.id) });
                      setQuote(null);
                    }}
                  >
                    Folosește punctul salvat · {savedEasybox.name}
                  </button>
                )}
                <EasyboxPicker
                  selected={easyboxLocker}
                  searchHint={form.city.trim() || form.county.trim()}
                  openOnMount={!savedEasybox || gift.enabled}
                  onSelect={(locker) => {
                    setEasyboxLocker(locker);
                    setQuote(null);
                  }}
                />
              </>
            )}
            {(config?.shipping.liveQuotesEnabled ||
              (shippingOption === "easybox" && Boolean(easyboxLocker))) && (
              <CheckoutDelivery
                key={deliveryContext}
                request={deliveryRequest}
                selected={activeQuote?.id}
                preferredCourier={shippingCourier}
                onSelect={(offer) => {
                  setShippingCourier(offer.courier);
                  setQuote({ offer, context: deliveryContext });
                }}
                autoSelectBestOffer
              />
            )}
          </ChoiceSection>
          {workshop && (
            <button
              type="button"
              className="work-checkout-next"
              onClick={() => {
                if (!paymentPanel.current) return;
                paymentPanel.current.open = true;
                paymentPanel.current.querySelector("summary")?.focus();
              }}
            >
              {storeText("Continuă la plată")}
              <ArrowRight size={16} aria-hidden />
            </button>
          )}
        </CheckoutDisclosure>
        <CheckoutDisclosure
          enabled={Boolean(workshop)}
          panelRef={paymentPanel}
          initialOpen={workshop?.initialPanel === "payment"}
          title="Plată"
          hint="Online sau ramburs"
          icon={<CreditCard size={20} aria-hidden />}
        >
          <ChoiceSection step={3} title="Plată" subtitle="Alege cum îți este mai ușor">
            {config && onlineOptions.length === 0 && (
              <p className="checkout-payment-tip sm:col-span-2">
                <CreditCard size={16} aria-hidden /> Plata online cu cardul nu este disponibilă
                momentan. Poți finaliza comanda cu ramburs.
              </p>
            )}
            {recommendsAdvancePayment && onlineOptions.length > 0 && (
              <p className="checkout-payment-tip sm:col-span-2">
                <Sparkles size={16} aria-hidden /> Pentru o cutiuță pregătită special pentru tine,
                recomandăm plata online în avans.
              </p>
            )}
            {onlineOptions.map((option) => (
              <Choice
                key={option.id}
                name="payment-method"
                disabled={
                  shippingCost == null &&
                  !config?.shipping.liveQuotesEnabled &&
                  !(shippingOption === "easybox" && easyboxLocker)
                }
                selected={paymentMethod === "card" && paymentProvider === option.id}
                onChange={() => {
                  paymentChoiceTouched.current = true;
                  setPaymentMethod("card");
                  setPaymentProvider(option.id);
                }}
                icon={<CreditCard className="h-5 w-5" />}
                title={option.id === "stripe" ? "Plata Online" : option.label}
                note={
                  shippingCost == null
                    ? shippingOption === "easybox" && easyboxLocker
                      ? "Confirmă tariful Easybox pentru a vedea totalul"
                      : config?.shipping.liveQuotesEnabled
                        ? "Alege curierul pentru a confirma totalul"
                        : "Disponibil după confirmarea costului de livrare"
                    : option.id === "stripe"
                      ? "Card sau portofel digital, în pagina securizată de plată."
                      : option.description
                }
              />
            ))}
            {account.data && onlineOptions.some((option) => option.id === "stripe") && (
              <p className="checkout-payment-tip sm:col-span-2">
                <CreditCard size={16} aria-hidden />
                <span>
                  Cardurile salvate în{" "}
                  <Link to="/cont" hash="portofel" className="font-semibold underline">
                    Portofel
                  </Link>{" "}
                  sunt disponibile la plată când folosești e-mailul contului.
                </span>
              </p>
            )}
            <Choice
              name="payment-method"
              disabled={
                shippingOption === "easybox" && easyboxLocker?.supportsCashOnDelivery === false
              }
              selected={paymentMethod === "cash_on_delivery"}
              onChange={() => {
                paymentChoiceTouched.current = true;
                setPaymentMethod("cash_on_delivery");
              }}
              icon={<PackageCheck className="h-5 w-5" />}
              title={shippingOption === "easybox" ? "Card la ridicarea din Easybox" : "Ramburs"}
              note={
                shippingOption === "easybox" && easyboxLocker?.supportsCashOnDelivery === false
                  ? "Indisponibil la Easybox-ul ales"
                  : shippingOption === "easybox"
                    ? "Achită rambursul cu cardul la ridicare, conform instrucțiunilor SAMEDAY."
                    : "Plătești la primire, numerar sau cu cardul, în funcție de curier."
              }
            />
            {paymentMethod === "card" && (
              <p className="sm:col-span-2 text-xs leading-relaxed text-muted-foreground">
                Plata se finalizează în pagina securizată a procesatorului. Metodele afișate acolo
                depind de dispozitiv și de eligibilitatea comenzii.
              </p>
            )}
            <section className="checkout-promotion rounded-xl border border-[color:var(--gold)]/25 bg-card/85 p-3.5 backdrop-blur-sm sm:col-span-2">
              <button
                type="button"
                className="checkout-promotion-toggle"
                aria-expanded={promotionExpanded || Boolean(activePromotion)}
                onClick={() => setPromotionExpanded((current) => !current)}
              >
                <span>
                  <TicketPercent className="h-4 w-4" aria-hidden />
                  {activePromotion ? `${activePromotion.code} aplicat` : "Ai un cod promoțional?"}
                </span>
                <span aria-hidden>{promotionExpanded || activePromotion ? "−" : "+"}</span>
              </button>
              {(promotionExpanded || activePromotion) &&
                (activePromotion ? (
                  <div className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-emerald-500/10 px-3 py-2.5 text-sm text-emerald-800 dark:text-emerald-200">
                    <span>
                      <strong>{activePromotion.code}</strong> · −{money(activePromotion.discount)}
                    </span>
                    <button
                      type="button"
                      aria-label="Elimină codul promoțional"
                      onClick={() => {
                        setAppliedPromotion(null);
                        setPromotionCode("");
                        setPromotionError("");
                        setQuote(null);
                      }}
                      className="grid h-9 w-9 place-items-center rounded-full hover:bg-emerald-500/10"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 flex gap-2">
                    <input
                      value={promotionCode}
                      onChange={(event) => {
                        setPromotionCode(event.target.value.toUpperCase());
                        setPromotionError("");
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          void applyPromotion();
                        }
                      }}
                      minLength={4}
                      maxLength={40}
                      autoComplete="off"
                      placeholder="Codul tău"
                      aria-label="Cod promoțional"
                      className="min-w-0 flex-1 rounded-lg border border-border bg-background/75 px-3 py-2.5 text-sm uppercase tracking-[0.08em] outline-none focus:border-[color:var(--gold)]"
                    />
                    <button
                      type="button"
                      onClick={() => void applyPromotion()}
                      disabled={promotionBusy || promotionCode.trim().length < 4}
                      className="rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-50"
                    >
                      {promotionBusy ? "Verificăm…" : "Aplică"}
                    </button>
                  </div>
                ))}
              {(promotionExpanded || activePromotion) && promotionError && (
                <p role="alert" className="mt-2 text-xs text-amber-700 dark:text-amber-200">
                  {promotionError}
                </p>
              )}
            </section>
          </ChoiceSection>

          {hasPersonalization && <ReturnBenefit />}
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-card/90 p-3.5 text-xs leading-relaxed sm:text-sm">
            <input
              required
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-[color:var(--wood-dark)]"
            />
            <span>
              {config?.policies.checkoutConsentText ??
                "Confirm datele comenzii și accept condițiile comerciale."}{" "}
              <Link to="/retur" className="underline">
                Politica de retur și garanție
              </Link>{" "}
              și{" "}
              <Link to="/termeni-de-utilizare" className="underline">
                Termenii de utilizare
              </Link>{" "}
              fac parte din informarea precontractuală. Datele sunt prelucrate conform{" "}
              <Link to="/politica-de-confidentialitate" className="underline">
                Politicii de confidențialitate
              </Link>
              .
            </span>
          </label>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Îți trimitem confirmarea și vești despre livrare la adresa din comandă. După livrare,
            îți scriem o dată pentru a afla cum ți s-a părut cutiuța.
          </p>
          <label className="flex items-start gap-3 text-xs leading-relaxed">
            <input
              type="checkbox"
              checked={declineReviewEmail}
              onChange={(e) => setDeclineReviewEmail(e.target.checked)}
              className="h-5 w-5 shrink-0"
            />
            Prefer să primesc doar confirmarea comenzii și actualizarea de livrare.
          </label>
        </CheckoutDisclosure>
        <input
          name="website"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden
          className="absolute h-px w-px overflow-hidden opacity-0 pointer-events-none"
        />
      </fieldset>
      {configFailed && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          <p>Nu am putut încărca opțiunile de plată și livrare.</p>
          <button
            type="button"
            onClick={loadConfig}
            className="mt-2 inline-flex min-h-10 items-center rounded-full border border-amber-600/40 px-4 text-sm font-medium"
          >
            Încearcă din nou
          </button>
        </div>
      )}
      {hasPersonalization && (
        <WorkshopApprovedSummary
          lines={(summaryQuery.data ?? []).map((summary) => ({
            summary,
            quantity: personalizedLines.find((l) => l.id === summary.id)?.quantity ?? 1,
          }))}
          loading={summaryQuery.isPending && Boolean(account.data?.id)}
          error={summaryQuery.isError || !account.data?.id}
          shipping={shippingCost}
          subtotal={productsAfterCode + cartServices}
          total={shippingCost === null ? null : productsAfterCode + cartServices + shippingCost}
          approved={summaryApproved}
          onApprove={(value) => setApprovedSummaryKey(value ? approvedKey : "")}
          onEdit={workshop?.onClose}
        />
      )}
      <button
        ref={inlineSubmitRef}
        disabled={
          submitting ||
          (totalQty === 0 && !submissionLocked) ||
          !config ||
          (hasPersonalization && !summaryApproved && !submissionLocked)
        }
        type="submit"
        className="checkout-submit-action w-full disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className="checkout-submit-action__icon">
          <ShieldCheck size={20} aria-hidden />
        </span>
        <span className="checkout-submit-action__copy">
          <strong>
            {storeText(
              submitting
                ? paymentMethod === "card"
                  ? "Se pregătește plata…"
                  : "Se trimite comanda…"
                : paymentMethod === "card"
                  ? "Continuă la plata securizată"
                  : "Confirmă comanda",
            )}
          </strong>
        </span>
        <ArrowRight size={20} aria-hidden />
      </button>
      {submitError && (
        <p
          className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900"
          role="alert"
        >
          {storeText(submitError)}
        </p>
      )}
      {stalePersonalization && (
        <div className="rounded-xl border border-amber-400/40 p-3 text-sm">
          {orderLines
            .filter((line) => line.productId.startsWith("studio-"))
            .map((line) => (
              <Link
                key={line.productId}
                to="/personalizeaza"
                search={{ recovery: line.productId.slice(7) }}
                onClick={workshop?.onClose}
                className="block underline underline-offset-4 py-2"
              >
                {storeText("Verifică din nou personalizarea")}
                {!workshop && itemsDetailed.length > 1
                  ? ` · ${storeText(itemsDetailed.find((item) => item.id === line.productId)?.product.name ?? "")}`
                  : ""}
              </Link>
            ))}
        </div>
      )}
    </form>
  );
  if (workshop) return showCheckout(<div className="work-checkout">{orderForm}</div>);

  return (
    <div
      className="checkout-page"
      onInputCapture={() => {
        restoreTouched.current = true;
      }}
    >
      <CheckoutAtmosphere />
      <CheckoutMobileHeader
        totalQty={totalQty}
        subtitle={
          account.data
            ? "Contul tău · doar 3 pași"
            : hasPersonalization
              ? "Comandă din cont · doar 3 pași"
              : undefined
        }
      />
      <div
        className={`checkout-shell relative z-[1] mx-auto max-w-5xl px-4 pb-28 pt-16 sm:pt-20 lg:pb-16${hasItems ? "" : " checkout-shell--empty"}`}
      >
        <div className="checkout-layout grid gap-6 lg:grid-cols-[minmax(0,640px)_320px] lg:items-start lg:justify-center">
          <div className="min-w-0">
            <Link
              to="/cos"
              className="mb-3 inline-flex min-h-9 items-center gap-2 text-sm text-muted-foreground"
            >
              <ArrowLeft size={14} aria-hidden />
              Înapoi la coș
            </Link>
            <p className="checkout-kicker">Coșul tău · un ultim gest</p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem]">
              {totalQty > 0 ? "Finalizează comanda" : "Coșul tău"}
            </h1>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted-foreground">
              {totalQty > 0
                ? `${totalQty} ${totalQty === 1 ? "cutiuță aleasă" : "cutiuțe alese"}. Verifică detaliile, apoi noi pregătim povestea pentru drum. ${accountMessage}`
                : "Alege o cutiuță muzicală pentru a începe comanda."}
            </p>
            <WorkshopCartPending />
            {totalQty > 0 && (
              <div className="checkout-assurances" aria-label="Avantajele comenzii">
                {!hasPersonalization || account.data ? (
                  <span>
                    {account.data ? "✓ conectat în contul tău" : "✓ finalizare fără cont"}
                  </span>
                ) : null}
                <span>✦ verificare înainte de expediere</span>
                <span>♩ mecanism manual, fără baterii</span>
              </div>
            )}
            {progress.unavailable && (
              <p role="status" className="mt-2 text-xs text-muted-foreground">
                Salvarea temporară nu este disponibilă acum. Poți continua comanda; păstrează
                această pagină deschisă.
              </p>
            )}

            {itemsDetailed.length > 0 && (
              <details className="checkout-mobile-order-review">
                <summary>
                  <span>
                    <ShoppingBag size={15} aria-hidden /> Comanda ta
                  </span>
                  <strong>
                    {totalQty} {totalQty === 1 ? "produs" : "produse"} · {money(totals.total)}
                  </strong>
                </summary>
                <ul>
                  {itemsDetailed.map((item) => (
                    <li key={item.id}>
                      <ProductImage
                        src={item.product.image}
                        alt=""
                        sizes="44px"
                        className="h-11 w-11 rounded-lg object-cover"
                      />
                      <div>
                        <strong>{item.product.name}</strong>
                        <CartExtraMagic item={item} compact />
                        <ProductPrice
                          product={item.product}
                          quantity={item.qty}
                          size="compact"
                          showSavings={false}
                        />
                      </div>
                      <button
                        type="button"
                        aria-label={`Elimină ${item.product.name}`}
                        onClick={() => removeFromCart(item.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
                {totals.productDiscount > 0 && (
                  <div className="checkout-mobile-savings">
                    <span>Economisești la produse</span>
                    <strong>−{money(totals.productDiscount)}</strong>
                    <small>Preț final</small>
                  </div>
                )}
              </details>
            )}
            {itemsDetailed.length === 0 ? (
              <div className="checkout-empty mt-7 rounded-2xl border border-dashed border-[color:var(--gold)]/40 bg-card/85 p-8 text-center sm:p-10">
                <ShoppingBag className="mx-auto h-10 w-10 text-[color:var(--gold)]" />
                <p className="mt-4 font-display text-xl">Coșul este gol.</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Alege o cutiuță și melodia ei revine cu tine acasă.
                </p>
                <Link
                  to="/produse"
                  className="wood-grain mt-5 inline-flex min-h-12 items-center rounded-full px-6 text-sm font-medium text-[color:var(--cream)] shadow-warm"
                >
                  Vezi cutiuțele
                </Link>
              </div>
            ) : (
              <ul inert={submissionLocked} className="checkout-cart-list mt-5 space-y-2">
                {itemsDetailed.map((item) => (
                  <li key={item.id} className="checkout-cart-item">
                    <Link {...productLink(item.product.id)} className="checkout-cart-item__media">
                      <ProductImage
                        src={item.product.image}
                        alt={item.product.name}
                        sizes="72px"
                        className="h-full w-full object-cover"
                      />
                    </Link>
                    <div className="checkout-cart-item__body">
                      <div className="checkout-cart-item__head">
                        <Link
                          {...productLink(item.product.id)}
                          className="line-clamp-2 font-display text-sm leading-tight hover:underline sm:text-base"
                        >
                          {item.product.name}
                        </Link>
                        <button
                          type="button"
                          aria-label={`Elimină ${item.product.name}`}
                          onClick={() => removeFromCart(item.id)}
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      {item.product.melody && (
                        <div className="mt-0.5 line-clamp-1 text-[10px] text-muted-foreground">
                          {item.product.melody}
                        </div>
                      )}
                      <CartExtraMagic item={item} compact />
                      <div className="checkout-cart-item__footer">
                        <div className="checkout-cart-item__tools">
                          <div className="inline-flex items-center rounded-full border border-border bg-background/80">
                            <button
                              type="button"
                              aria-label={`Scade cantitatea pentru ${item.product.name}`}
                              onClick={() => setQty(item.id, Math.max(1, item.qty - 1))}
                              className="grid h-8 w-8 place-items-center rounded-l-full hover:bg-muted"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-7 text-center text-xs tabular-nums">{item.qty}</span>
                            <button
                              type="button"
                              aria-label={`Crește cantitatea pentru ${item.product.name}`}
                              onClick={() => setQty(item.id, Math.min(MAX_QTY, item.qty + 1))}
                              className="grid h-8 w-8 place-items-center rounded-r-full hover:bg-muted"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => saveForGiftList(item.id)}
                            className="checkout-cart-item__save"
                          >
                            <Bookmark className="h-3 w-3" aria-hidden /> Salvează
                          </button>
                        </div>
                        <div className="text-right">
                          <ProductPrice
                            product={item.product}
                            quantity={item.qty}
                            size="compact"
                            className="justify-end"
                          />
                          {item.qty > 1 && (
                            <div className="text-[11px] text-muted-foreground">
                              {money(item.product.price ?? 0)} / buc · preț final
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {giftListDetailed.length > 0 && (
              <section className="checkout-gift-list mt-4" aria-labelledby="gift-list-title">
                <div className="checkout-gift-list__heading">
                  <span aria-hidden>
                    <Gift size={16} />
                  </span>
                  <div>
                    <h2 id="gift-list-title">Lista ta de cadouri</h2>
                    <p>Păstrată pe acest dispozitiv.</p>
                  </div>
                </div>
                <ul>
                  {giftListDetailed.map((product) => (
                    <li key={product.id}>
                      <Link {...productLink(product.id)}>
                        <ProductImage
                          src={product.image}
                          alt={product.name}
                          sizes="54px"
                          className="h-14 w-14 rounded-xl object-cover"
                        />
                      </Link>
                      <div>
                        <Link {...productLink(product.id)}>{product.name}</Link>
                        {product.price != null ? (
                          <ProductPrice product={product} size="compact" showSavings={false} />
                        ) : (
                          <span>În curând</span>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={!isAvailable(product)}
                        onClick={() => {
                          if (moveGiftToCart(product.id))
                            toast.success("Cutiuța a revenit în povestea ta.", {
                              description: product.name,
                            });
                        }}
                      >
                        Pune în coș
                      </button>
                      <button
                        type="button"
                        aria-label={`Elimină ${product.name} din lista de cadouri`}
                        onClick={() => removeFromGiftList(product.id)}
                      >
                        <X size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {totalQty > 0 && promotion && (
              <div className="checkout-volume-offer mt-4 flex items-start gap-3 rounded-xl border border-[color:var(--gold)]/30 bg-[color:var(--gold)]/10 p-3.5 text-left backdrop-blur-sm">
                <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-[color:var(--gold)]" />
                <p className="text-sm leading-relaxed">
                  {totalQty >= promotion.minQuantity ? (
                    <>
                      <strong>Oferta de cantitate este activă.</strong> Fiecare cutiuță eligibilă
                      ajunge la {money(promotion.unitPrice)}.
                    </>
                  ) : (
                    <>
                      Mai adaugă <strong>{promotion.minQuantity - totalQty}</strong>{" "}
                      {promotion.minQuantity - totalQty === 1 ? "cutiuță" : "cutiuțe"} și fiecare
                      produs eligibil ajunge la <strong>{money(promotion.unitPrice)}</strong>.
                    </>
                  )}
                </p>
              </div>
            )}

            {!submissionLocked && recommendations.length > 0 && (
              <CartRecommendations
                products={recommendations}
                onAdd={(product) => {
                  const added = addToCart(product.id);
                  notifyAddedToCart(product.name, added);
                }}
              />
            )}

            {totalQty > 0 && (
              <>
                <nav className="checkout-mobile-steps" aria-label="Pașii finalizării comenzii">
                  <span aria-current={activeCheckoutStep === 1 ? "step" : undefined}>
                    <b>1</b>Date
                  </span>
                  <i aria-hidden />
                  <span aria-current={activeCheckoutStep === 2 ? "step" : undefined}>
                    <b>2</b>Livrare
                  </span>
                  <i aria-hidden />
                  <span aria-current={activeCheckoutStep === 3 ? "step" : undefined}>
                    <b>3</b>Plată
                  </span>
                </nav>

                {orderForm}
              </>
            )}
          </div>

          {totalQty > 0 && (
            <aside className="checkout-summary h-fit rounded-2xl border border-border bg-card/90 p-5 shadow-soft backdrop-blur-md lg:sticky lg:top-24">
              <h3 className="font-display text-xl sm:text-2xl">
                <span className="mr-2 text-[color:var(--gold)]">✦</span>Sumar
              </h3>
              <div className="mt-4 space-y-2 text-sm">
                {totals.productDiscount > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Preț anterior</span>
                    <del>{money(totals.referenceSubtotal)}</del>
                  </div>
                )}
                {totals.productDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                    <span>Reduceri produse</span>
                    <span>−{money(totals.productDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between font-medium">
                  <span>Produse ({totalQty} buc)</span>
                  <span>{money(totals.baseSubtotal)}</span>
                </div>
                {totals.discount > 0 && (
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                    <span>
                      {totals.bundleDiscount > 0 ? "Magic Duo / Magic Trio" : "Ofertă de cantitate"}
                    </span>
                    <span>−{money(totals.discount)}</span>
                  </div>
                )}
                {totals.fragrance > 0 && (
                  <div className="flex justify-between">
                    <span>Parfum de atelier</span>
                    <span>{money(totals.fragrance)}</span>
                  </div>
                )}
                {totals.extraMagic > 0 && (
                  <div className="flex justify-between">
                    <span>{storeText("Extra Magie")}</span>
                    <span>{money(totals.extraMagic)}</span>
                  </div>
                )}
                {activePromotion && (
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                    <span>{activePromotion.label}</span>
                    <span>−{money(activePromotion.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>{activeQuote ? `Livrare · ${activeQuote.courier}` : "Livrare"}</span>
                  <span>
                    {shippingCost == null
                      ? "La confirmare"
                      : shippingCost === 0
                        ? "Inclusă"
                        : money(shippingCost)}
                  </span>
                </div>
                <div className="font-display flex justify-between border-t border-border pt-3 text-xl">
                  <span>{shippingCost == null ? "Produse, fără livrare" : "Total de plată"}</span>
                  <span>
                    {money(
                      productsAfterCode +
                        totals.fragrance +
                        totals.extraMagic +
                        (shippingCost ?? 0),
                    )}
                  </span>
                </div>
                <p className="text-right text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  Preț final
                </p>
              </div>
              {shippingCost == null && config && (
                <p className="mt-5 rounded-md bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
                  Costul livrării se calculează după completarea datelor. Vei vedea totalul final
                  înainte de plată.
                </p>
              )}
            </aside>
          )}
        </div>

        {totalQty > 0 && account.isSuccess && !account.data && (
          <aside className="checkout-account-invite" aria-label="Contul Cutiuța Magică">
            <div className="checkout-account-invite__symbol" aria-hidden>
              ✦
            </div>
            <div>
              <h2>
                {hasPersonalization
                  ? "Intră în contul tău"
                  : "Mai multă magie, mai puțini pași data viitoare"}
              </h2>
              <p>
                {hasPersonalization
                  ? "Continuă cu același cont în care ai salvat cutiuța personalizată."
                  : "Un cont îți păstrează comenzile și beneficiile Magic Rewards la îndemână."}
              </p>
            </div>
            <Link
              to="/cont"
              search={hasPersonalization ? {} : { mod: "creare" }}
              className="checkout-account-invite__link"
            >
              {hasPersonalization ? "Conectează-te" : "Creează cont"}{" "}
              <ArrowRight size={16} aria-hidden />
            </Link>
          </aside>
        )}

        {/* Bara de acțiune pe telefon: totalul rămâne vizibil, comanda se trimite de aici. */}
        {itemsDetailed.length > 0 && (
          <div
            className="checkout-mobile-bar fixed inset-x-0 bottom-0 z-30 border-t border-[color:var(--gold)]/30 bg-[color:var(--cream)]/95 px-3 pb-[max(0.65rem,env(safe-area-inset-bottom))] pt-2.5 backdrop-blur-md lg:hidden"
            data-visible={!inlineSubmitVisible}
            aria-hidden={inlineSubmitVisible}
            inert={inlineSubmitVisible}
          >
            <div className="mx-auto flex max-w-6xl items-center gap-3">
              <div className="min-w-0">
                <div className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                  {shippingCost == null ? "Produse, fără livrare" : "Total de plată"}
                </div>
                <div className="font-display text-xl leading-tight tabular-nums">
                  {money(
                    productsAfterCode + totals.fragrance + totals.extraMagic + (shippingCost ?? 0),
                  )}
                </div>
              </div>
              <button
                form="checkout-form"
                type="submit"
                disabled={
                  submitting ||
                  (totalQty === 0 && !submissionLocked) ||
                  !config ||
                  (hasPersonalization && !summaryApproved && !submissionLocked)
                }
                aria-label="Finalizează comanda"
                className="checkout-submit-action checkout-mobile-submit ml-auto min-h-11 flex-1 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? (
                  paymentMethod === "card" ? (
                    "Se pregătește plata…"
                  ) : (
                    "Se trimite comanda…"
                  )
                ) : (
                  <strong>
                    {paymentMethod === "card" ? "Continuă la plată" : "Finalizează comanda"}
                  </strong>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function WorkshopCheckoutDialog({
  checkout,
  locked,
  children,
}: {
  checkout: WorkshopCheckout;
  locked: boolean;
  children: React.ReactNode;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  return (
    <Dialog.Root
      open={checkout.open}
      onOpenChange={(open) => {
        if (!open && !locked) checkout.onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="work-checkout-overlay" />
        <Dialog.Content
          className="work-checkout-dialog"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            title.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            checkout.onRestoreFocus();
          }}
          onEscapeKeyDown={(event) => {
            if (locked) event.preventDefault();
          }}
          onInteractOutside={(event) => {
            if (locked) event.preventDefault();
          }}
        >
          <header className="work-checkout-header">
            <div>
              <Dialog.Title ref={title} tabIndex={-1}>
                {storeText("Comandă cutiuța")}
              </Dialog.Title>
              <Dialog.Description>{checkout.title}</Dialog.Description>
            </div>
            {!locked && (
              <Dialog.Close className="work-checkout-close" aria-label={storeText("Închide")}>
                <X size={20} aria-hidden />
              </Dialog.Close>
            )}
          </header>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function CheckoutDisclosure({
  enabled,
  title,
  hint,
  icon,
  panelRef,
  initialOpen,
  children,
}: {
  enabled: boolean;
  title: string;
  hint: string;
  icon: React.ReactNode;
  panelRef: React.RefObject<HTMLDetailsElement | null>;
  initialOpen: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(initialOpen);
  if (!enabled) return <>{children}</>;
  return (
    <details
      ref={panelRef}
      className="work-checkout-disclosure"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        <span className="work-checkout-disclosure-icon">{icon}</span>
        <span>
          <strong>{storeText(title)}</strong>
          <small>{storeText(hint)}</small>
        </span>
        <ChevronDown size={18} aria-hidden className="work-checkout-chevron" />
      </summary>
      <div className="work-checkout-fields space-y-3">{children}</div>
    </details>
  );
}

function CheckoutAtmosphere() {
  return (
    <div className="checkout-atmosphere" aria-hidden="true">
      <span className="checkout-starfield" />
      <span className="checkout-nebula" />
      <span className="checkout-story-path checkout-story-path--one" />
      <span className="checkout-story-path checkout-story-path--two" />
      <span className="checkout-glow checkout-glow--one" />
      <span className="checkout-glow checkout-glow--two" />
      <span className="checkout-music checkout-music--one">♪</span>
      <span className="checkout-music checkout-music--two">♫</span>
      <span className="checkout-box checkout-box--one">
        <i />
      </span>
      <span className="checkout-box checkout-box--two">
        <i />
      </span>
      <span className="checkout-orbit" />
    </div>
  );
}

function CheckoutMobileHeader({
  totalQty,
  title,
  subtitle,
}: {
  totalQty: number;
  title?: string;
  subtitle?: string;
}) {
  return (
    <div className="checkout-mobile-header">
      <PreviousPageLink fallbackTo="/cos" fallbackLabel="Înapoi la coș" iconOnly />
      <StorefrontHomeLink className="checkout-mobile-home">
        <BrandMark aria-hidden className="h-9 w-9" />
      </StorefrontHomeLink>
      <div>
        <strong>
          <ShieldCheck size={12} aria-hidden />{" "}
          {title ?? (totalQty > 0 ? "Checkout securizat" : "Coșul tău")}
        </strong>
        <span>{subtitle ?? (totalQty > 0 ? "Fără cont · doar 3 pași" : "Alege din colecție")}</span>
      </div>
      <span className="checkout-mobile-header__count" aria-label={`${totalQty} produse în coș`}>
        <ShoppingBag size={14} aria-hidden /> {totalQty}
      </span>
    </div>
  );
}

function CartRecommendations({
  products,
  onAdd,
}: {
  products: Product[];
  onAdd: (product: Product) => void;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const autoScroll = useMemo(
    () =>
      AutoScroll({
        speed: 0.65,
        stopOnInteraction: false,
        stopOnMouseEnter: true,
        stopOnFocusIn: true,
      }),
    [],
  );
  const plugins = useMemo(() => (reducedMotion ? [] : [autoScroll]), [autoScroll, reducedMotion]);

  return (
    <section className="checkout-recommendations mt-7" aria-labelledby="cart-recommendations-title">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--wood)]">
            Mai încape puțină magie
          </p>
          <h2 id="cart-recommendations-title" className="font-display text-2xl">
            Completează povestea
          </h2>
        </div>
        <Link to="/produse" className="shrink-0 text-xs font-medium text-primary hover:underline">
          Vezi catalogul
        </Link>
      </div>
      <Carousel
        opts={{ align: "start", loop: products.length > 1 }}
        plugins={plugins}
        className="px-1 sm:px-4"
        aria-label="Alte cutiuțe muzicale recomandate"
      >
        <CarouselContent>
          {products.map((product) => (
            <CarouselItem key={product.id} className="basis-[88%] xl:basis-[78%]">
              <article className="checkout-recommendation-card flex h-full overflow-hidden rounded-xl border border-[color:var(--gold)]/25 bg-card/90 shadow-sm">
                <Link
                  {...productLink(product.id)}
                  className="w-20 shrink-0 bg-[color:var(--gold)]/10 sm:w-24"
                  aria-label={`Vezi ${product.name}`}
                >
                  <img
                    src={product.image}
                    alt={product.name}
                    loading="lazy"
                    className="h-full min-h-32 w-full object-contain p-1.5"
                  />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col p-2.5">
                  <Link {...productLink(product.id)} className="hover:underline">
                    <h3 className="font-display text-sm leading-tight">{product.name}</h3>
                  </Link>
                  <p className="mt-1 hidden text-[11px] leading-snug text-muted-foreground sm:block">
                    {product.tagline}
                  </p>
                  <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-2">
                    <ProductPrice product={product} size="compact" showSavings={false} />
                    <button
                      type="button"
                      onClick={() => onAdd(product)}
                      className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground transition hover:brightness-110"
                      aria-label={`Adaugă ${product.name} în coș`}
                    >
                      <Plus className="h-3.5 w-3.5" /> Adaugă
                    </button>
                  </div>
                </div>
              </article>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious
          aria-label="Recomandarea anterioară"
          className="left-0 hidden border-[color:var(--gold)]/40 bg-card sm:inline-flex"
        />
        <CarouselNext
          aria-label="Recomandarea următoare"
          className="right-0 hidden border-[color:var(--gold)]/40 bg-card sm:inline-flex"
        />
      </Carousel>
    </section>
  );
}

function ChoiceSection({
  step,
  title,
  subtitle,
  children,
}: {
  step: number;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset
      id={`checkout-step-${step}`}
      className="min-w-0 rounded-2xl border border-[color:var(--gold)]/25 bg-card/90 p-4 shadow-soft backdrop-blur-md"
    >
      <legend className="sr-only">{storeText(title)}</legend>
      <h2 className="checkout-step-heading font-display text-xl sm:text-2xl">
        <span aria-hidden>{step}</span>
        <span>
          {storeText(title)}
          <small>{storeText(subtitle)}</small>
        </span>
      </h2>
      <div className="mt-2.5 grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function Choice({
  disabled,
  selected,
  onChange,
  icon,
  title,
  note,
  name,
  badge,
}: {
  disabled?: boolean;
  name: string;
  selected: boolean;
  onChange: () => void;
  icon: React.ReactNode;
  title: string;
  note: string;
  badge?: string;
}) {
  return (
    <label
      className={`checkout-choice flex min-h-14 items-center gap-2.5 rounded-xl border p-3 ${disabled ? "cursor-not-allowed opacity-55" : "cursor-pointer"} ${selected ? "border-primary bg-primary/5" : "border-border"}`}
    >
      <input
        type="radio"
        name={name}
        className="h-5 w-5 shrink-0 accent-[color:var(--wood-dark)]"
        disabled={disabled}
        checked={selected}
        onChange={onChange}
      />
      {icon}
      <span>
        <strong className="block text-sm">{storeText(title)}</strong>
        {badge && <span className="checkout-choice-badge">{badge}</span>}
        <span className="text-xs text-muted-foreground">{storeText(note)}</span>
      </span>
    </label>
  );
}
