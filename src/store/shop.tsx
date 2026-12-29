import { MAGIC_CARD_ID, printableCardSchema, type PrintableCard } from "@/lib/magic-card-order";
import {
  loadCartSession,
  scheduleCartSession,
  resumeCartProgress,
} from "@/lib/cart-session-client";
import {
  ATELIER_FRAGRANCE_BANI,
  fragranceUnits,
  magicBundlePrice,
  extraMagicSelections,
  extraMagicTotal,
  type ExtraMagicId,
  type ExtraMagicSelection,
  type ExtraMagicOption,
} from "@/lib/magic-cart";
import { useQuery } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useRef,
  useCallback,
  type ReactNode,
} from "react";
import { isAvailable, type Product } from "@/data/products";
import { catalogProducts } from "@/lib/catalog-products";
import { getStorePricing } from "@/lib/store-pricing.functions";
import { isJournalPath } from "@/features/journal/paths";
import { calculateProductDiscountTotals } from "@/lib/product-price";
import { trackGrowthEvent } from "@/lib/growth-events";
import type { CommerceAnalyticsItem } from "@/lib/order-contracts";
import {
  CART_RECOVERY_STORAGE_KEY,
  GIFT_LIST_STORAGE_KEY,
  cartRecoveryStage,
  parseCartRecoveryState,
  sanitizeGiftList,
  type CartRecoveryStage,
  type CartRecoveryState,
} from "@/lib/cart-recovery";

export type CartItem = {
  fragranceUnits?: number[];
  extras?: ExtraMagicSelection[];
  id: string;
  qty: number;
  addedAt?: number;
  workshop?: { slug: string; total: number };
};
type ShopCtx = {
  products: Product[];
  promotion: { unitPrice: number; minQuantity: number } | null;
  cart: CartItem[];
  hydrated: boolean;
  catalogPending: boolean;
  catalogError: boolean;
  reloadCatalog: () => void;
  addWorkshop: (id: string, slug: string, total: number, replaceId?: string | null) => void;
  addToCart: (
    id: string,
    qty?: number,
    options?: { fragrance?: boolean; extras?: ExtraMagicId[]; card?: PrintableCard },
  ) => number;
  extraMagicOptions: ExtraMagicOption[];
  attachMagicCard: (id: string, unit: number, card: PrintableCard) => boolean;
  setExtraMagic: (id: string, extra: ExtraMagicId, unit: number, selected: boolean) => void;
  setQty: (id: string, qty: number) => void;
  removeFromCart: (id: string) => void;
  setFragrance: (id: string, unit: number, selected: boolean) => void;
  restoreCart: (items: CartItem[]) => void;
  fragranceAvailable: boolean;
  clearCart: () => void;
  giftList: string[];
  giftListDetailed: Product[];
  saveForGiftList: (id: string) => void;
  moveGiftToCart: (id: string) => boolean;
  removeFromGiftList: (id: string) => void;
  recoveryStage: CartRecoveryStage;
  dismissCartRecovery: (stage: Exclude<CartRecoveryStage, null>) => void;
  totalQty: number;
  totals: {
    fragrance: number;
    extraMagic: number;
    productsTotal: number;
    bundleDiscount: number;
    bundleLabel: string;
    legacyDiscount: number;
    referenceSubtotal: number;
    baseSubtotal: number;
    subtotal: number;
    total: number;
    productDiscount: number;
    volumeDiscount: number;
    /** Alias păstrat pentru componentele care afișează oferta de cantitate. */
    discount: number;
  };
  itemsDetailed: (CartItem & { product: Product })[];
  analyticsCartItems: CommerceAnalyticsItem[];
};

const Ctx = createContext<ShopCtx | null>(null);

export function ShopProvider({
  children,
  pricing: initialPricing,
}: {
  children: ReactNode;
  pricing: Awaited<ReturnType<typeof getStorePricing>> | null;
}) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const {
    data: pricing,
    isFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["storefront-pricing"],
    queryFn: () => getStorePricing(),
    initialData: initialPricing ?? undefined,
    enabled: !path.startsWith("/admin") && path !== "/auth" && !isJournalPath(path),
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
  const catalogError = !pricing && isError && !isFetching;
  const catalogPending = !pricing && !catalogError;
  const products = useMemo<Product[]>(
    () =>
      catalogProducts(pricing?.catalog ?? []).map((p) => ({ ...p, bundleRules: pricing?.bundles })),
    [pricing?.catalog, pricing?.bundles],
  );
  const [cart, setCart] = useState<CartItem[]>([]);
  const cartRef = useRef<CartItem[]>([]);
  const updateCart = useCallback((next: CartItem[] | ((current: CartItem[]) => CartItem[])) => {
    const value = typeof next === "function" ? next(cartRef.current) : next;
    cartRef.current = value;
    setCart(value);
  }, []);
  const [hydrated, setHydrated] = useState(false);
  const [giftList, setGiftList] = useState<string[]>([]);
  const [recovery, setRecovery] = useState<CartRecoveryState | null>(null);

  const recordCartInteraction = useCallback(() => {
    resumeCartProgress();
    setRecovery({ lastInteractionAt: Date.now() });
  }, []);

  useEffect(() => {
    try {
      const c = localStorage.getItem("cm_cart");
      const parsedCart: unknown = c ? JSON.parse(c) : [];
      if (Array.isArray(parsedCart)) {
        const restoredCart = parsedCart
          .filter(
            (item): item is CartItem =>
              Boolean(item) &&
              typeof item.id === "string" &&
              Number.isInteger(item.qty) &&
              item.qty >= 1 &&
              item.qty <= 5,
          )
          .map((item) => ({
            id: item.id,
            qty: item.qty,
            fragranceUnits: fragranceUnits(item.fragranceUnits, item.qty),
            extras: extraMagicSelections(item.extras, item.qty),
            workshop:
              item.id.startsWith("studio-") &&
              typeof item.workshop?.slug === "string" &&
              Number.isSafeInteger(item.workshop.total)
                ? item.workshop
                : undefined,
            addedAt:
              typeof item.addedAt === "number" && Number.isFinite(item.addedAt)
                ? item.addedAt
                : undefined,
          }))
          .slice(0, 40)
          .filter(
            (item, index, items) => items.findIndex((other) => other.id === item.id) === index,
          );
        updateCart(restoredCart);
        const savedRecovery = parseCartRecoveryState(
          localStorage.getItem(CART_RECOVERY_STORAGE_KEY),
        );
        const lastProductInteraction = restoredCart.reduce(
          (latest, item) => Math.max(latest, item.addedAt ?? 0),
          0,
        );
        setRecovery(
          savedRecovery ?? {
            lastInteractionAt: lastProductInteraction || Date.now(),
          },
        );
      }
      setGiftList(sanitizeGiftList(localStorage.getItem(GIFT_LIST_STORAGE_KEY)));
      localStorage.removeItem("cm_fav");
    } catch {
      // Corrupt or unavailable browser storage must not block the storefront.
    }
    setHydrated(true);
  }, [updateCart]);

  useEffect(() => {
    try {
      if (hydrated) localStorage.setItem("cm_cart", JSON.stringify(cart));
    } catch {
      /* Storage may be disabled by the browser. */
    }
  }, [cart, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(GIFT_LIST_STORAGE_KEY, JSON.stringify(giftList));
      if (recovery) localStorage.setItem(CART_RECOVERY_STORAGE_KEY, JSON.stringify(recovery));
      else localStorage.removeItem(CART_RECOVERY_STORAGE_KEY);
    } catch {
      /* Storage may be disabled by the browser. */
    }
  }, [giftList, hydrated, recovery]);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== "cm_cart" || !event.newValue) return;
      try {
        const source = JSON.parse(event.newValue) as CartItem[];
        if (!Array.isArray(source)) return;
        const safe = source
          .filter(
            (i) =>
              i && typeof i.id === "string" && Number.isInteger(i.qty) && i.qty > 0 && i.qty <= 5,
          )
          .slice(0, 40)
          .filter((i, n, all) => all.findIndex((v) => v.id === i.id) === n)
          .map((i) => ({
            ...i,
            fragranceUnits: fragranceUnits(i.fragranceUnits, i.qty),
            extras: extraMagicSelections(i.extras, i.qty),
          }));
        if (JSON.stringify(safe) !== JSON.stringify(cartRef.current)) updateCart(safe);
      } catch {
        /* ignore corrupt storage */
      }
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [updateCart]);

  const persistedCart = JSON.stringify(
    cart
      .filter((item) => !item.workshop)
      .map((item) => ({
        productId: item.id,
        quantity: item.qty,
        fragranceUnits: fragranceUnits(item.fragranceUnits, item.qty),
        extras: extraMagicSelections(item.extras, item.qty),
      })),
  );
  const sessionStarted = useRef(false);
  const lastSavedCart = useRef<string | null>(null);
  useEffect(() => {
    if (!hydrated) return;
    if (!sessionStarted.current) {
      sessionStarted.current = true;
      lastSavedCart.current = persistedCart;
      let hadSession = false;
      try {
        hadSession = localStorage.getItem("cm_cart_session_present") === "1";
      } catch {
        /* cookie recovery is attempted from checkout/cart */
      }
      if (cartRef.current.length) scheduleCartSession({ cart: JSON.parse(persistedCart) });
      if (hadSession)
        void loadCartSession()
          .then((state) => {
            let localMutation = false;
            try {
              localMutation = Boolean(localStorage.getItem("cm_cart_updated_at"));
            } catch {
              /* optional */
            }
            if (!cartRef.current.length && !localMutation && state.cart.length)
              updateCart(
                state.cart.map((item) => ({
                  id: item.productId,
                  qty: item.quantity,
                  fragranceUnits: item.fragranceUnits,
                  extras: item.extras,
                })),
              );
          })
          .catch(() => {});
      return;
    }
    if (persistedCart === lastSavedCart.current) return;
    lastSavedCart.current = persistedCart;
    try {
      localStorage.setItem("cm_cart_updated_at", String(Date.now()));
    } catch {
      /* optional non-private coordination */
    }
    scheduleCartSession({ cart: JSON.parse(persistedCart) });
  }, [hydrated, persistedCart, updateCart]);

  const value = useMemo<ShopCtx>(() => {
    const itemsDetailed = cart
      .map((i) => {
        const model = products.find((p) => p.id === (i.workshop?.slug ?? i.id));
        const product =
          model && i.workshop
            ? {
                ...model,
                name: model.name + " · personalizată",
                price: i.workshop.total / 100,
                originalPrice: null,
              }
            : model;
        // Un coș salvat înainte ca un model să treacă la „În curând” nu duce la checkout.
        return product && isAvailable(product) ? { ...i, product } : null;
      })
      .filter(Boolean) as (CartItem & { product: Product })[];
    const totalQty = itemsDetailed.reduce((sum, item) => sum + item.qty, 0);
    const eligibleQty = itemsDetailed.reduce((n, i) => n + (i.workshop ? 0 : i.qty), 0);
    const catalogTotals = calculateProductDiscountTotals(
      itemsDetailed.map((item) => ({ product: item.product, quantity: item.qty })),
    );
    const baseBani = catalogTotals.currentSubtotalBani;
    const referenceBani = catalogTotals.referenceSubtotalBani;
    const promotion = pricing?.promotion ?? null;
    const linePrices = itemsDetailed.map((item) =>
      magicBundlePrice(
        Math.round((item.product.price ?? 0) * 100),
        item.qty,
        !item.workshop && promotion && eligibleQty >= promotion.minQuantity
          ? Math.round(promotion.unitPrice * 100)
          : null,
        !item.workshop,
        item.product.bundleRules,
        item.product.id,
      ),
    );
    const analyticsCartItems = itemsDetailed.map((item, index) => ({
      item_id: item.workshop ? "personalizat" : item.product.sku || item.product.id,
      item_name: item.workshop ? "Cutiuță muzicală personalizată" : item.product.name,
      price: linePrices[index].unitBani / 100,
      quantity: item.qty,
    }));
    const subtotalBani = linePrices.reduce(
      (sum, line, index) => sum + line.unitBani * itemsDetailed[index].qty,
      0,
    );
    const fragranceBani = itemsDetailed.reduce(
      (sum, item) =>
        sum +
        (item.workshop
          ? 0
          : fragranceUnits(item.fragranceUnits, item.qty).length * ATELIER_FRAGRANCE_BANI),
      0,
    );
    const extrasBani = extraMagicTotal(itemsDetailed, pricing?.extras ?? []);
    const totals = {
      extraMagic: extrasBani / 100,
      fragrance: fragranceBani / 100,
      productsTotal: subtotalBani / 100,
      bundleLabel: [...new Set(linePrices.map((l) => l.bundleName).filter(Boolean))].join(" · "),
      bundleDiscount: linePrices.reduce((sum, line) => sum + line.bundleDiscountBani, 0) / 100,
      legacyDiscount: linePrices.reduce((sum, line) => sum + line.legacyDiscountBani, 0) / 100,
      referenceSubtotal: referenceBani / 100,
      baseSubtotal: baseBani / 100,
      subtotal: subtotalBani / 100,
      total: (subtotalBani + fragranceBani + extrasBani) / 100,
      productDiscount: (referenceBani - baseBani) / 100,
      volumeDiscount: (baseBani - subtotalBani) / 100,
      discount: (baseBani - subtotalBani) / 100,
    };
    const giftListDetailed = giftList
      .map((id) => products.find((product) => product.id === id))
      .filter((product): product is Product => Boolean(product));

    return {
      products,
      promotion,
      extraMagicOptions: pricing?.extras ?? [],
      attachMagicCard: (id, unit, card) => {
        const existing = cartRef.current.find((i) => i.id === id);
        const product = products.find((p) => p.id === id);
        if (
          !existing ||
          existing.workshop ||
          !product ||
          !isAvailable(product) ||
          !Number.isInteger(unit) ||
          unit < 0 ||
          unit >= existing.qty ||
          !pricing?.extras.some((o) => o.id === MAGIC_CARD_ID && o.available) ||
          !printableCardSchema.safeParse(card).success
        )
          return false;
        const previous = existing.extras?.find((e) => e.id === MAGIC_CARD_ID);
        if (previous?.units.includes(unit)) return false;
        updateCart((items) =>
          items.map((item) =>
            item.id === id
              ? {
                  ...item,
                  extras: extraMagicSelections(
                    [
                      ...(item.extras ?? []),
                      { id: MAGIC_CARD_ID, units: [unit], designs: [{ unit, card }] },
                    ],
                    item.qty,
                  ),
                }
              : item,
          ),
        );
        recordCartInteraction();
        return true;
      },
      setExtraMagic: (id, extra, unit, selected) => {
        if (extra === MAGIC_CARD_ID && selected) return;
        updateCart((items) =>
          items.map((item) =>
            item.id !== id
              ? item
              : {
                  ...item,
                  extras: extraMagicSelections(
                    [
                      ...(item.extras ?? []).filter((e) => e.id !== extra),
                      {
                        id: extra,
                        ...(extra === MAGIC_CARD_ID
                          ? {
                              designs: (
                                item.extras?.find((e) => e.id === extra)?.designs ?? []
                              ).filter((d) => d.unit !== unit),
                            }
                          : {}),
                        units: selected
                          ? [...(item.extras?.find((e) => e.id === extra)?.units ?? []), unit]
                          : (item.extras?.find((e) => e.id === extra)?.units ?? []).filter(
                              (u) => u !== unit,
                            ),
                      },
                    ],
                    item.qty,
                  ),
                },
          ),
        );
        recordCartInteraction();
      },
      fragranceAvailable: pricing?.fragrance?.available === true,
      restoreCart: (items) => updateCart(items),
      setFragrance: (id, unit, selected) => {
        updateCart((items) =>
          items.map((item) =>
            item.id === id
              ? {
                  ...item,
                  fragranceUnits: fragranceUnits(
                    selected
                      ? [...(item.fragranceUnits ?? []), unit]
                      : (item.fragranceUnits ?? []).filter((i) => i !== unit),
                    item.qty,
                  ),
                }
              : item,
          ),
        );
        recordCartInteraction();
      },
      cart,
      hydrated,
      catalogPending,
      catalogError,
      reloadCatalog: () => void refetch(),
      addWorkshop: (id, slug, total, replaceId) => {
        const key = "studio-" + id;
        const previous = replaceId ? "studio-" + replaceId : null;
        updateCart((items) => [
          ...items.filter((i) => i.id !== key && i.id !== previous),
          { id: key, qty: 1, addedAt: Date.now(), workshop: { slug, total } },
        ]);
        recordCartInteraction();
      },
      addToCart: (id, qty = 1, options) => {
        const product = products.find((p) => p.id === id);
        if (!Number.isFinite(qty) || qty < 1 || !product || !isAvailable(product)) return 0;
        if (
          options?.card &&
          (qty !== 1 ||
            !pricing?.extras.some((o) => o.id === MAGIC_CARD_ID && o.available) ||
            !printableCardSchema.safeParse(options.card).success)
        )
          return 0;
        const existing = cartRef.current.find((i) => i.id === id);
        const added = Math.min(
          (product.purchaseLimit ?? 5) - (existing?.qty ?? 0),
          Math.floor(qty),
        );
        if (added <= 0) return 0;
        const offset = existing?.qty ?? 0;
        const units = Array.from({ length: added }, (_, u) => offset + u);
        const next: CartItem = {
          ...existing,
          id,
          qty: offset + added,
          addedAt: Date.now(),
          fragranceUnits: fragranceUnits(
            [...(existing?.fragranceUnits ?? []), ...(options?.fragrance ? units : [])],
            offset + added,
          ),
          extras: extraMagicSelections(
            [
              ...(existing?.extras ?? []),
              ...(options?.extras ?? [])
                .filter((id) => id !== MAGIC_CARD_ID)
                .map((id) => ({ id, units })),
              ...(options?.card
                ? [
                    {
                      id: MAGIC_CARD_ID,
                      units: [offset],
                      designs: [{ unit: offset, card: options.card }],
                    },
                  ]
                : []),
            ],
            offset + added,
          ),
        };
        updateCart((c) => (existing ? c.map((i) => (i.id === id ? next : i)) : [...c, next]));
        setGiftList((current) => current.filter((giftId) => giftId !== id));
        recordCartInteraction();
        const unitBani = magicBundlePrice(
          Math.round((product.price ?? 0) * 100),
          offset + added,
          promotion && eligibleQty + added >= promotion.minQuantity
            ? Math.round(promotion.unitPrice * 100)
            : null,
          true,
          product.bundleRules,
          product.id,
        ).unitBani;
        trackGrowthEvent("add_to_cart", {
          productSlug: product.id,
          analyticsItems: [
            {
              item_id: product.sku || product.id,
              item_name: product.name,
              price: unitBani / 100,
              quantity: added,
            },
          ],
          value:
            (unitBani * added +
              extraMagicTotal(
                [...cartRef.current.filter((i) => i.id !== id), next],
                pricing?.extras ?? [],
              ) -
              extraMagicTotal(
                [...cartRef.current.filter((i) => i.id !== id), ...(existing ? [existing] : [])],
                pricing?.extras ?? [],
              ) +
              ((next.fragranceUnits?.length ?? 0) - (existing?.fragranceUnits?.length ?? 0)) *
                ATELIER_FRAGRANCE_BANI) /
            100,
          quantity: added,
          properties: { source: path },
        });
        return added;
      },
      setQty: (id, qty) => {
        const limit = products.find((p) => p.id === id)?.purchaseLimit ?? 5;
        updateCart((c) =>
          !Number.isFinite(qty)
            ? c
            : qty <= 0
              ? c.filter((i) => i.id !== id)
              : c.map((i) =>
                  i.id === id
                    ? {
                        ...i,
                        qty: Math.min(limit, Math.max(1, Math.floor(qty))),
                        fragranceUnits: fragranceUnits(
                          i.fragranceUnits,
                          Math.min(limit, Math.max(1, Math.floor(qty))),
                        ),
                        extras: extraMagicSelections(
                          i.extras,
                          Math.min(limit, Math.max(1, Math.floor(qty))),
                        ),
                        addedAt: Date.now(),
                      }
                    : i,
                ),
        );
        recordCartInteraction();
      },
      removeFromCart: (id) => {
        updateCart((c) => c.filter((i) => i.id !== id));
        recordCartInteraction();
      },
      clearCart: () => {
        updateCart([]);
        setRecovery(null);
      },
      giftList,
      giftListDetailed,
      saveForGiftList: (id) => {
        if (!products.some((product) => product.id === id)) return;
        setGiftList((current) => (current.includes(id) ? current : [...current, id]));
        updateCart((current) => current.filter((item) => item.id !== id));
        recordCartInteraction();
      },
      moveGiftToCart: (id) => {
        const product = products.find((candidate) => candidate.id === id);
        if (!product || !isAvailable(product)) return false;
        const existing = cartRef.current.find((item) => item.id === id);
        updateCart((current) =>
          existing
            ? current.map((item) =>
                item.id === id
                  ? { ...item, qty: Math.min(5, item.qty + 1), addedAt: Date.now() }
                  : item,
              )
            : [...current, { id, qty: 1, addedAt: Date.now() }],
        );
        setGiftList((current) => current.filter((giftId) => giftId !== id));
        recordCartInteraction();
        return true;
      },
      removeFromGiftList: (id) =>
        setGiftList((current) => current.filter((giftId) => giftId !== id)),
      recoveryStage:
        hydrated && itemsDetailed.length > 0 ? cartRecoveryStage(recovery, Date.now()) : null,
      dismissCartRecovery: (stage) =>
        setRecovery((current) =>
          current
            ? {
                ...current,
                ...(stage === "story"
                  ? { storyDismissedAt: Date.now() }
                  : { giftDismissedAt: Date.now() }),
              }
            : current,
        ),
      totalQty,
      totals,
      itemsDetailed,
      analyticsCartItems,
    };
  }, [
    catalogPending,
    catalogError,
    refetch,
    cart,
    giftList,
    hydrated,
    products,
    pricing?.promotion,
    pricing?.fragrance?.available,
    pricing?.extras,
    path,
    recordCartInteraction,
    recovery,
    updateCart,
  ]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useShop = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("ShopProvider missing");
  return c;
};
