import { WorkshopCartPending } from "@/components/workshop/WorkshopCartPending";
import { CartDelivery } from "@/components/checkout/CartDelivery";
import { CartExtraMagic } from "@/components/site/ProductExtraMagic";
import { CartRecoveryResume } from "@/components/site/CartRecoveryResume";
import type { CommercePublicConfig } from "@/lib/commerce-operations-contracts";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Gift,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  Trash2,
  Truck,
  Wind,
} from "lucide-react";
import { useShop } from "@/store/shop";
import { useDisplayMoney } from "@/store/store-preferences-context";
import { ProductImage } from "@/components/site/ProductImage";
import { isAvailable } from "@/data/products";
import { productLink } from "@/lib/product-url";
import { productSelectionPrice } from "@/lib/product-price";
import { ATELIER_FRAGRANCE_BANI, fragranceUnits } from "@/lib/magic-cart";
import { isEnglishStore, storeText } from "@/i18n/storefront";
import { reviewApi, type Reviewer } from "@/lib/reviews";
import { isCurrentCustomer } from "@/lib/customer-session";
import { loadCartSession, scheduleCartSession, flushCartSession } from "@/lib/cart-session-client";
import { googleShopEvent } from "@/lib/google-analytics";
import { seoHead } from "@/lib/seo-head";
import magicCartStyles from "@/styles/magic-cart.css?url";

export const Route = createFileRoute("/cos")({
  component: MagicCart,
  head: () => {
    const seo = seoHead({
      title: "Coșul tău | Cutiuța Magică",
      description:
        "Cutiuțele alese, o melodie pentru fiecare poveste. Verifică produsele, cantitățile și beneficiile înainte de comandă.",
      path: "/cos",
      image: "/partajare/cos.jpg",
      robots: "noindex, nofollow",
    });
    return {
      ...seo,
      links: [...seo.links, { rel: "stylesheet", href: magicCartStyles }],
    };
  },
});
type Rewards = {
  program: { enabled: boolean; redemptionThreshold: number; rewardBani: number };
  account: { availableStars: number };
  rewards: Array<{
    id: string;
    code: string;
    value_bani: number;
    status: string;
    expires_at: string;
  }>;
};
function MagicCart() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const {
    products,
    itemsDetailed,
    cart,
    hydrated,
    totals,
    totalQty,
    promotion,
    addToCart,
    setQty,
    setFragrance,
    removeFromCart,
    fragranceAvailable,
  } = useShop();
  const money = useDisplayMoney(),
    en = isEnglishStore();
  const t = (ro: string, english: string) => (en ? english : ro);
  const account = useQuery({
    queryKey: ["reviewer"],
    queryFn: () => reviewApi<Reviewer | null>("/api/v1/reviewer"),
    staleTime: 30_000,
    retry: false,
  });
  const rewards = useQuery({
    queryKey: ["customer", account.data?.id, "magic-center"],
    queryFn: () => reviewApi<Rewards>("/api/v1/customer/rewards"),
    enabled: !!account.data,
    staleTime: 20_000,
    retry: false,
  });
  const config = useQuery({
    queryKey: ["commerce-public-config"],
    queryFn: () => reviewApi<CommercePublicConfig>("/api/v1/commerce/config"),
    enabled: hydrated,
    staleTime: 30_000,
    retry: false,
  });
  const [footerVisible, setFooterVisible] = useState(false);
  const [checkoutVisible, setCheckoutVisible] = useState(false);
  useEffect(() => {
    const action = document.querySelector(".magic-cart-summary .magic-cart-primary");
    if (!action) return;
    const observer = new IntersectionObserver(
      ([entry]) => setCheckoutVisible(entry.isIntersecting),
      { rootMargin: "0px 0px -90px 0px" },
    );
    observer.observe(action);
    return () => observer.disconnect();
  }, [hydrated, itemsDetailed.length]);
  useEffect(() => {
    const footer = document.querySelector(".magic-footer");
    if (!footer) return;
    const observer = new IntersectionObserver(([entry]) => setFooterVisible(entry.isIntersecting));
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);
  const [code, setCode] = useState(""),
    [email, setEmail] = useState(""),
    [validation, setDiscount] = useState<{
      context: string;
      code: string;
      label: string;
      discount: number;
    } | null>(null),
    [codeError, setCodeError] = useState("");
  const [leaving, setLeaving] = useState(false);
  const selectionVersion = useRef(0);
  const signature = JSON.stringify(
    itemsDetailed.map((i) => [i.id, i.qty, i.fragranceUnits, i.extras]),
  );
  useEffect(() => {
    let active = true;
    const version = selectionVersion.current;
    void loadCartSession(true)
      .then((data) => {
        if (active) {
          if (version === selectionVersion.current) setCode(data.checkout?.promotionCode ?? "");
          setEmail(data.checkout?.customer?.email ?? "");
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [account.data?.id]);
  const customerEmail = email || account.data?.email || "";
  const codeContext = JSON.stringify([code, customerEmail, account.data?.id, signature]);
  const discount = validation?.context === codeContext ? validation : null;
  useEffect(() => {
    setDiscount(null);
    setCodeError("");
    if (!code || !customerEmail || !itemsDetailed.length) return;
    const controller = new AbortController();
    void fetch("/api/v1/promotions/validate", {
      method: "POST",
      credentials: "same-origin",
      signal: controller.signal,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        code,
        email: customerEmail,
        items: itemsDetailed.map((i) => ({
          productId: i.id,
          quantity: i.qty,
          fragranceUnits: i.fragranceUnits,
          extras: i.extras,
        })),
      }),
    })
      .then(async (r) => {
        const p = (await r.json()) as {
          data?: { code: string; label: string; discount: number };
          error?: { message: string };
        };
        if (!r.ok || !p.data) throw Error(p.error?.message ?? "Benefit unavailable");
        if (!controller.signal.aborted) setDiscount({ ...p.data, context: codeContext });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setCodeError(
            t(
              "Beneficiul va fi reverificat în checkout. Nu este inclus în totalul de mai jos.",
              "Your benefit needs verification at checkout and is not included in this total.",
            ),
          );
      });
    return () => controller.abort();
    // Values represented by the stable cart signature; no request for perfume-only changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codeContext]);
  const viewed = useRef(false);
  useEffect(() => {
    if (!hydrated || !itemsDetailed.length || viewed.current) return;
    viewed.current = true;
    googleShopEvent("view_cart", {
      currency: "RON",
      value: totals.total,
      items: itemsDetailed.map((i) => ({
        item_id: i.id,
        item_name: i.product.name,
        quantity: i.qty,
      })),
    });
  }, [hydrated, itemsDetailed, totals.total]);
  const eligibleQty = itemsDetailed.reduce((n, i) => n + (i.workshop ? 0 : i.qty), 0);
  const offer =
    promotion && eligibleQty >= promotion.minQuantity ? { ...promotion, minQuantity: 1 } : null;
  const merchandise = Math.max(
    0,
    Math.round(totals.productsTotal * 100) - Math.round((discount?.discount ?? 0) * 100),
  );
  const threshold =
    config.data?.shipping.freeOver != null ? Math.round(config.data.shipping.freeOver * 100) : null;
  const remaining = threshold === null ? null : Math.max(0, threshold - merchandise);
  const freeShipping = remaining === 0;
  const shipping = config.data?.shipping;
  const shippingReferences = [
    shipping?.standardPrice,
    shipping?.easyboxEnabled ? shipping.lockerPrice : null,
  ].filter(
    (rate): rate is number => typeof rate === "number" && Number.isFinite(rate) && rate >= 0,
  );
  const shippingEstimateBani = shippingReferences.length
    ? Math.round(
        (100 * shippingReferences.reduce((sum, rate) => sum + rate, 0)) / shippingReferences.length,
      )
    : null;
  const deliveryKey = JSON.stringify([signature, merchandise, customerEmail, discount?.code]);
  const [deliveryRate, setDeliveryRate] = useState<{ key: string; bani: number } | null>(null);
  const onDeliveryPrice = useCallback(
    (bani: number | null) => setDeliveryRate(bani === null ? null : { key: deliveryKey, bani }),
    [deliveryKey],
  );
  const confirmedDeliveryBani = deliveryRate?.key === deliveryKey ? deliveryRate.bani : null;
  const hasDeliveryTotal = confirmedDeliveryBani != null || freeShipping;
  const deliveryLabel = hasDeliveryTotal
    ? t("Total de plată", "Total to pay")
    : t("Total fără livrare", "Total before delivery");
  const total =
    merchandise +
    Math.round((totals.fragrance + totals.extraMagic) * 100) +
    (confirmedDeliveryBani ?? 0);
  const savings = Math.round(
    (totals.productDiscount + totals.discount + (discount?.discount ?? 0)) * 100,
  );
  const recommendations = products.filter(
    (p) => isAvailable(p) && !itemsDetailed.some((i) => i.product.id === p.id),
  );
  const usableRewards =
    rewards.data?.rewards.filter(
      (r) => r.status === "active" && Date.parse(r.expires_at) > Date.now(),
    ) ?? [];
  const selectBenefit = (nextCode: string) => {
    selectionVersion.current += 1;
    setCode(nextCode);
    scheduleCartSession({ checkout: { promotionCode: nextCode } });
  };
  const redeem = useMutation({
    mutationFn: (_accountId: string) =>
      reviewApi<{ code: string }>("/api/v1/customer/rewards/redeem", {
        method: "POST",
        body: JSON.stringify({ fromCart: true }),
      }),
    onSuccess: async (reward, accountId) => {
      if (!isCurrentCustomer(queryClient, accountId)) return;
      selectBenefit(reward.code);
      await queryClient.invalidateQueries({ queryKey: ["customer", accountId, "magic-center"] });
    },
  });
  const checkout = async (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    if (!selectionVersion.current && !redeem.isPending) {
      void flushCartSession().catch(() => {});
      return;
    }
    event.preventDefault();
    if (leaving || redeem.isPending) return;
    setLeaving(true);
    try {
      await flushCartSession();
      await navigate({ to: "/comanda" });
    } catch {
      setCodeError(
        t(
          "Nu am putut salva beneficiul. Încearcă din nou.",
          "We couldn’t save your benefit. Please try again.",
        ),
      );
    } finally {
      setLeaving(false);
    }
  };
  return (
    <article className="magic-cart-page">
      <CartRecoveryResume />
      <header className="magic-cart-heading">
        <Link to="/produse" className="magic-cart-back">
          <ArrowLeft size={15} aria-hidden />
          {t("Continuă cumpărăturile", "Continue shopping")}
        </Link>
        <p className="magic-cart-eyebrow">CUTIUȚA MAGICĂ · MAGIC CART</p>
        <h1>
          {!hydrated
            ? t("Coșul tău", "Your cart")
            : itemsDetailed.length
              ? t("Darurile tale, într-un singur loc.", "Your gifts, all together.")
              : t("Fiecare amintire începe cu o melodie.", "Every memory begins with a melody.")}
        </h1>
        <p>
          {t(
            "Ai ales o poveste care se ascultă. Mai rămâne să-i găsești drumul către cineva drag.",
            "A story you can listen to. Now give it a home with someone you love.",
          )}
        </p>
      </header>
      <WorkshopCartPending />
      {!hydrated ? (
        <p className="magic-cart-loading" role="status">
          {t("Pregătim cutiuțele alese…", "Preparing your selection…")}
        </p>
      ) : itemsDetailed.length > 0 ? (
        <div className="magic-cart-layout">
          <div className="magic-cart-lines">
            <section
              className="magic-cart-delivery"
              aria-label={t("Transport gratuit", "Free delivery")}
            >
              <Truck size={20} aria-hidden />
              <div>
                <p role="status">
                  {freeShipping
                    ? t(
                        "Felicitări! Comanda ta beneficiază de transport gratuit.",
                        "Your order qualifies for free delivery.",
                      )
                    : t(
                        remaining === null
                          ? "Opțiunile de livrare se verifică în checkout."
                          : `Mai ai nevoie de ${money(remaining)} pentru transport gratuit.`,
                        remaining === null
                          ? "Delivery options are verified at checkout."
                          : `Add ${money(remaining)} for free delivery.`,
                      )}
                </p>
                {threshold !== null && (
                  <div
                    className="magic-cart-progress"
                    role="progressbar"
                    aria-label={t("Progres transport gratuit", "Free delivery progress")}
                    aria-valuenow={Math.min(threshold / 100, merchandise / 100)}
                    aria-valuemin={0}
                    aria-valuemax={threshold / 100}
                  >
                    <span
                      style={{
                        width: `${freeShipping ? 100 : Math.min(100, (merchandise / Math.max(1, threshold)) * 100)}%`,
                      }}
                    />
                  </div>
                )}
                <small>
                  {remaining !== null && remaining > 0 && remaining <= 6000
                    ? t(
                        "Ești aproape de transportul gratuit! O altă melodie poate face pe cineva fericit.",
                        "Almost there! Another melody could make someone’s day.",
                      )
                    : t(
                        threshold === null
                          ? "Costul și beneficiile sunt confirmate înainte de plată."
                          : `De la ${money(threshold)} în produse, după reduceri. Opțiunile Extra Magie se calculează separat.`,
                        threshold === null
                          ? "Delivery cost and benefits are confirmed before payment."
                          : `From ${money(threshold)} in merchandise after discounts. Extra Magic options are separate.`,
                      )}
                </small>
              </div>
            </section>
            {itemsDetailed.map((item) => {
              const price = productSelectionPrice(
                item.product,
                item.qty,
                item.workshop ? null : offer,
                !item.workshop,
              );
              const selected = fragranceUnits(item.fragranceUnits, item.qty);
              return (
                <section className="magic-cart-line" key={item.id} data-product={item.id}>
                  <div className="magic-cart-line-main">
                    <Link
                      {...productLink(item.product.id)}
                      className="magic-cart-photo"
                      aria-label={storeText(item.product.name)}
                    >
                      <ProductImage
                        src={item.product.image}
                        alt={storeText(item.product.name)}
                        width={180}
                        height={180}
                        thumbnail
                        className="h-full w-full object-contain"
                      />
                    </Link>
                    <div className="magic-cart-product">
                      <Link {...productLink(item.product.id)}>
                        <h2>{storeText(item.product.name)}</h2>
                      </Link>
                      <p>
                        {money(price.unitBani)} / {t("cutiuță", "box")}
                      </p>
                      {price.bundle && (
                        <span className="magic-cart-bundle">
                          Magic {price.bundle === "duo" ? "Duo · −10%" : "Trio · −15%"}
                        </span>
                      )}
                      <div className="magic-cart-row-controls">
                        <div
                          className="magic-cart-quantity"
                          role="group"
                          aria-label={t("Cantitate", "Quantity")}
                        >
                          <button
                            type="button"
                            disabled={item.qty <= 1}
                            onClick={() => setQty(item.id, item.qty - 1)}
                            aria-label={t("Scade cantitatea", "Decrease quantity")}
                          >
                            <Minus size={15} />
                          </button>
                          <output aria-label={t("Bucăți", "Quantity")}>{item.qty}</output>
                          <button
                            type="button"
                            disabled={item.qty >= (item.product.purchaseLimit ?? 5)}
                            onClick={() => setQty(item.id, item.qty + 1)}
                            aria-label={t("Crește cantitatea", "Increase quantity")}
                          >
                            <Plus size={15} />
                          </button>
                        </div>
                        <div className="magic-cart-line-price">
                          {price.savingsBani > 0 && <del>{money(price.referenceBani)}</del>}
                          <strong>{money(price.currentBani)}</strong>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="magic-cart-remove"
                      onClick={() => removeFromCart(item.id)}
                      aria-label={t(
                        `Elimină ${item.product.name}`,
                        `Remove ${storeText(item.product.name)}`,
                      )}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                  {!item.workshop && <CartExtraMagic item={item} />}
                  {!item.workshop && (fragranceAvailable || selected.length > 0) && (
                    <fieldset className="magic-cart-fragrance">
                      <legend>
                        <Wind size={15} aria-hidden />
                        {t("Parfum de atelier", "Atelier fragrance")}{" "}
                        <span>
                          +{money(ATELIER_FRAGRANCE_BANI)} / {t("cutiuță", "box")}
                        </span>
                      </legend>
                      <p>
                        {t(
                          "O melodie memorabilă, completată de parfumul distinctiv al atelierului nostru.",
                          "A memorable melody, with our atelier’s distinctive fragrance.",
                        )}
                      </p>
                      <div>
                        {Array.from({ length: item.qty }, (_, unit) => (
                          <label key={unit}>
                            <input
                              type="checkbox"
                              checked={selected.includes(unit)}
                              disabled={!fragranceAvailable && !selected.includes(unit)}
                              onChange={(e) => setFragrance(item.id, unit, e.target.checked)}
                            />
                            {t("Cutiuța", "Box")} {unit + 1}
                          </label>
                        ))}
                      </div>
                      {!fragranceAvailable && (
                        <small role="alert">
                          {t(
                            "Parfumarea nu este disponibilă acum. Debifează opțiunea pentru a continua.",
                            "Fragrance is currently unavailable. Remove it to continue.",
                          )}
                        </small>
                      )}
                    </fieldset>
                  )}
                  {!item.workshop &&
                    item.qty < 3 &&
                    item.qty < (item.product.purchaseLimit ?? 5) && (
                      <div className="magic-cart-duo">
                        <Gift size={16} aria-hidden />
                        <p>
                          {item.qty === 1
                            ? t(
                                "O melodie pentru tine. Una pentru cineva drag. Două cutiuțe identice au 10% reducere.",
                                "One melody for you. One for someone dear. Two identical boxes save 10%.",
                              )
                            : t(
                                "Trei cutiuțe, trei povești. Magic Trio oferă 15% reducere tuturor celor trei.",
                                "Three boxes, three stories. Magic Trio saves 15% on all three.",
                              )}{" "}
                          <span>
                            {t("Economisești", "Save")}{" "}
                            {money(
                              productSelectionPrice(item.product, item.qty + 1, offer)
                                .volumeSavingsBani,
                            )}{" "}
                            {t("în total.", "in total.")}
                          </span>
                        </p>
                        <button type="button" onClick={() => addToCart(item.id, 1)}>
                          {t("Adaugă una", "Add one")}
                          <Plus size={13} />
                        </button>
                      </div>
                    )}
                </section>
              );
            })}
            <section className="magic-cart-rewards">
              <Star size={21} aria-hidden />
              <div>
                <h2>Magic Stars</h2>
                {!account.data ? (
                  <p>
                    {t(
                      "Poveștile frumoase adună stele. Creează un cont pentru beneficiile Magic Rewards sau continuă ca invitat.",
                      "Good stories collect stars. Create an account for Magic Rewards, or continue as a guest.",
                    )}{" "}
                    <Link to="/auth">
                      {t("Intră în cont", "Sign in")}
                      {en ? " (RO)" : ""}
                    </Link>
                  </p>
                ) : rewards.isPending ? (
                  <p role="status">{t("Verificăm stelele tale…", "Checking your stars…")}</p>
                ) : !rewards.isError && rewards.data?.program.enabled ? (
                  <>
                    <p>
                      {t("Ai", "You have")}{" "}
                      <strong>{rewards.data.account.availableStars} Magic Stars</strong>.{" "}
                      <Link to="/cont">
                        {t("Vezi beneficiile din cont", "View your account benefits")}
                        {en ? " (RO)" : ""}
                      </Link>
                    </p>
                    {!usableRewards.length && !code && (
                      <div className="magic-cart-reward-options">
                        {rewards.data.account.availableStars >=
                        rewards.data.program.redemptionThreshold ? (
                          <button
                            type="button"
                            onClick={() => {
                              if (account.data) redeem.mutate(account.data.id);
                            }}
                            disabled={redeem.isPending}
                          >
                            {redeem.isPending
                              ? t("Aplicăm steluțele…", "Applying your stars…")
                              : t(
                                  `Folosește ${rewards.data.program.redemptionThreshold} stele · −${money(rewards.data.program.rewardBani)}`,
                                  `Use ${rewards.data.program.redemptionThreshold} stars · −${money(rewards.data.program.rewardBani)}`,
                                )}
                          </button>
                        ) : (
                          <p>
                            {t(
                              `Pragul pentru reducerea de ${money(rewards.data.program.rewardBani)} este de ${rewards.data.program.redemptionThreshold} Magic Stars.`,
                              `A ${money(rewards.data.program.rewardBani)} discount is available from ${rewards.data.program.redemptionThreshold} Magic Stars.`,
                            )}
                          </p>
                        )}
                      </div>
                    )}
                    {usableRewards.length > 0 && (
                      <div className="magic-cart-reward-options">
                        {usableRewards.map((reward) => (
                          <button
                            type="button"
                            key={reward.id}
                            onClick={() => selectBenefit(reward.code)}
                            disabled={Boolean(code) || redeem.isPending}
                          >
                            {code === reward.code && discount
                              ? t("Beneficiu aplicat ·", "Benefit applied ·")
                              : t("Folosește beneficiul de", "Use your benefit worth")}{" "}
                            {money(reward.value_bani)}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <p>
                    {t(
                      "Beneficiile tale se pot verifica în cont. Nu sunt incluse până la confirmare.",
                      "Check your benefits in your account. They are included after verification.",
                    )}
                  </p>
                )}
                {redeem.isError && !code && <p role="status">{redeem.error.message}</p>}
                {codeError && <p role="status">{codeError}</p>}
                {discount && usableRewards.some((reward) => reward.code === discount.code) && (
                  <p role="status">
                    {t(
                      "Dacă scoți beneficiul din coș, îl poți folosi mai târziu din cont.",
                      "If you remove this benefit from your cart, you can still use it from your account.",
                    )}
                  </p>
                )}
                {code && (
                  <button
                    type="button"
                    className="magic-cart-benefit-remove"
                    onClick={() => {
                      redeem.reset();
                      selectBenefit("");
                    }}
                  >
                    {t("Elimină beneficiul selectat", "Remove selected benefit")}
                  </button>
                )}
              </div>
            </section>
            <CartDelivery
              key={account.data?.id ?? "guest"}
              config={config.data}
              items={itemsDetailed.map((item) => ({
                productId: item.id,
                quantity: item.qty,
                fragranceUnits: item.fragranceUnits,
                extras: item.extras,
              }))}
              merchandiseBani={merchandise}
              promotionCode={discount?.code}
              account={account.data}
              english={en}
              onPrice={onDeliveryPrice}
              onEmailChange={setEmail}
              money={money}
            />
          </div>
          <aside className="magic-cart-summary" aria-label={t("Sumarul comenzii", "Order summary")}>
            <p className="magic-cart-eyebrow">{t("O MELODIE. O POVESTE.", "A MELODY. A STORY.")}</p>
            <h2>{t("Darurile, pe scurt", "Your selection")}</h2>
            <dl>
              <div>
                <dt>
                  {t("Produse", "Merchandise")} ({totalQty})
                </dt>
                <dd>{money(Math.round(totals.baseSubtotal * 100))}</dd>
              </div>
              {totals.discount > 0 && (
                <div className="magic-cart-savings">
                  <dt>
                    {totals.bundleDiscount > 0
                      ? "Magic Duo / Magic Trio"
                      : t("Ofertă de cantitate", "Quantity offer")}
                  </dt>
                  <dd>−{money(Math.round(totals.discount * 100))}</dd>
                </div>
              )}
              {totals.fragrance > 0 && (
                <div>
                  <dt>{t("Parfum de atelier", "Atelier fragrance")}</dt>
                  <dd>{money(Math.round(totals.fragrance * 100))}</dd>
                </div>
              )}
              {totals.extraMagic > 0 && (
                <div>
                  <dt>{storeText("Extra Magie")}</dt>
                  <dd>{money(Math.round(totals.extraMagic * 100))}</dd>
                </div>
              )}
              {discount && (
                <div className="magic-cart-savings">
                  <dt>{storeText(discount.label)}</dt>
                  <dd>−{money(Math.round(discount.discount * 100))}</dd>
                </div>
              )}
              <div>
                <dt>{t("Livrare", "Delivery")}</dt>
                <dd className="magic-cart-shipping-estimate">
                  {confirmedDeliveryBani != null ? (
                    confirmedDeliveryBani === 0 ? (
                      t("Gratuită", "Free")
                    ) : (
                      money(confirmedDeliveryBani)
                    )
                  ) : freeShipping ? (
                    t("Gratuită", "Free")
                  ) : shippingEstimateBani != null ? (
                    <>
                      <strong>{money(shippingEstimateBani)}</strong>
                      <small>
                        {t(
                          "Estimativ până confirmi livrarea",
                          "Estimate until delivery is confirmed",
                        )}
                      </small>
                    </>
                  ) : (
                    t("Completează datele de livrare", "Enter your delivery details")
                  )}
                </dd>
              </div>
              <div className="magic-cart-total">
                <dt>{deliveryLabel}</dt>
                <dd aria-live="polite">{money(total)}</dd>
              </div>
            </dl>
            {savings > 0 && (
              <p className="magic-cart-total-saving">
                {t("Economisești în total", "Total savings")} <strong>{money(savings)}</strong>
              </p>
            )}
            <Link to="/comanda" onClick={checkout} className="magic-cart-primary">
              {t("Finalizează comanda", "Checkout")}
              <ArrowRight size={17} aria-hidden />
            </Link>
            <Link to="/produse" className="magic-cart-continue">
              {t("Continuă cumpărăturile", "Continue shopping")}
            </Link>
            <p className="magic-cart-summary-note">
              {t(
                "Poți comanda și fără cont.",
                "No account required. Checkout is in Romanian and payment is in RON.",
              )}
            </p>
          </aside>
        </div>
      ) : (
        <div className="magic-cart-empty">
          <ShoppingBag size={38} aria-hidden />
          <p>
            {t(
              "Coșul tău așteaptă prima poveste. Alege cutiuța care spune ceva despre tine sau despre cineva drag.",
              "Your cart is waiting for its first story. Choose a box that feels like you, or someone you love.",
            )}
          </p>
          <Link to="/produse" className="magic-cart-primary">
            {t("Descoperă cutiuțele", "Explore music boxes")}
            <ArrowRight size={16} />
          </Link>
        </div>
      )}
      {hydrated && recommendations.length > 0 && (
        <section className="magic-cart-discover">
          <p className="magic-cart-eyebrow">
            {t("UN DAR MIC. UN GÂND MARE.", "A SMALL GIFT. A BIG THOUGHT.")}
          </p>
          <h2>
            {itemsDetailed.length
              ? t("Alte melodii. Alte povești.", "Other melodies. Other stories.")
              : t("Cu ce melodie începe povestea ta?", "Which melody starts your story?")}
          </h2>
          <div className="magic-cart-discover-grid">
            {recommendations.map((p) => (
              <article key={p.id}>
                <Link {...productLink(p.id)}>
                  <ProductImage
                    src={p.image}
                    alt={storeText(p.name)}
                    width={240}
                    height={240}
                    thumbnail
                    className="aspect-square w-full object-contain"
                    loading="lazy"
                  />
                  <h3>{storeText(p.name)}</h3>
                </Link>
                <p>{money(Math.round((p.price ?? 0) * 100))}</p>
                <button type="button" onClick={() => addToCart(p.id, 1)}>
                  <Plus size={14} aria-hidden />
                  {t("Adaugă în coș", "Add to cart")}
                </button>
              </article>
            ))}
          </div>
        </section>
      )}
      {hydrated && itemsDetailed.length > 0 && !footerVisible && !checkoutVisible && (
        <div className="magic-cart-mobile-total">
          <div>
            <small>{deliveryLabel}</small>
            <strong>{money(total)}</strong>
          </div>
          <Link to="/comanda" onClick={checkout}>
            {t("Finalizează comanda", "Checkout")}
            <ArrowRight size={15} aria-hidden />
          </Link>
        </div>
      )}
      {cart.some((i) => !itemsDetailed.some((v) => v.id === i.id)) && (
        <p className="magic-cart-unavailable" role="status">
          {t(
            "Unele produse salvate nu mai sunt disponibile și nu sunt incluse în total.",
            "Some saved products are unavailable and are not included in the total.",
          )}
        </p>
      )}
    </article>
  );
}
