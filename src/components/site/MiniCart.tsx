import { CartExtraMagic } from "@/components/site/ProductExtraMagic";
import { useDisplayMoney, useStorePreferences } from "@/store/store-preferences-context";
import { formatDisplayMoney } from "@/lib/display-currency";
import { isEnglishStore, storeText, storeFormat } from "@/i18n/storefront";
import { Link } from "@tanstack/react-router";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { MAX_QTY } from "@/data/products";
import { ProductImage } from "@/components/site/ProductImage";
import { ProductPrice } from "@/components/site/ProductPrice";
import { useShop } from "@/store/shop";
import { playTick, playWood } from "@/lib/sound";
import { productLink } from "@/lib/product-url";

/** One accessible cart panel shared by header and floating access. */
export function MiniCart({
  open,
  onClose,
  side = "right",
  onRestoreFocus,
}: {
  open: boolean;
  onClose: () => void;
  side?: "left" | "right";
  onRestoreFocus: () => void;
}) {
  const { itemsDetailed, setQty, removeFromCart, totalQty, totals, promotion } = useShop();
  const money = useDisplayMoney();
  const display = useStorePreferences();
  const [contentReady, setContentReady] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null);
  const eligibleQty = itemsDetailed.reduce((sum, item) => sum + (item.workshop ? 0 : item.qty), 0);
  const appliedPromotion =
    promotion && eligibleQty >= promotion.minQuantity ? { ...promotion, minQuantity: 1 } : null;

  const resetSwipe = () => {
    swipe.current = null;
    panelRef.current?.style.removeProperty("--cart-drag-y");
    panelRef.current?.removeAttribute("data-dragging");
  };
  const startSwipe = (event: PointerEvent<HTMLDivElement>) => {
    if (
      !event.isPrimary ||
      event.pointerType === "mouse" ||
      !matchMedia("(max-width: 639px)").matches ||
      (event.target as Element).closest("button, a")
    )
      return;
    swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveSwipe = (event: PointerEvent<HTMLDivElement>) => {
    const start = swipe.current;
    if (!start || start.id !== event.pointerId) return;
    const dy = event.clientY - start.y;
    if (dy <= 0 || dy < Math.abs(event.clientX - start.x)) return;
    panelRef.current?.setAttribute("data-dragging", "true");
    panelRef.current?.style.setProperty("--cart-drag-y", `${Math.min(dy, 240)}px`);
  };
  const endSwipe = (event: PointerEvent<HTMLDivElement>) => {
    const start = swipe.current;
    if (!start || start.id !== event.pointerId) return;
    const dy = event.clientY - start.y;
    if (dy >= 64 && dy > Math.abs(event.clientX - start.x) * 1.2) {
      swipe.current = null;
      onClose();
    } else resetSwipe();
  };

  // Ultimele adăugate primele; intrările vechi (fără marcaj de timp) rămân la coadă.
  const items = useMemo(
    () => [...itemsDetailed].sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0)),
    [itemsDetailed],
  );

  useEffect(() => {
    if (!open) {
      setContentReady(false);
      return;
    }
    resetSwipe();
    const contentFrame = requestAnimationFrame(() => setContentReady(true));
    const soundTimer = window.setTimeout(playWood, 0);
    return () => {
      cancelAnimationFrame(contentFrame);
      window.clearTimeout(soundTimer);
    };
  }, [open]);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="cart-panel-overlay" />
        <Dialog.Content
          ref={panelRef}
          className="cart-panel"
          data-side={side}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            onRestoreFocus();
          }}
        >
          <div
            className="cart-panel__drag"
            onPointerDown={startSwipe}
            onPointerMove={moveSwipe}
            onPointerUp={endSwipe}
            onPointerCancel={resetSwipe}
            onLostPointerCapture={() => {
              if (swipe.current) resetSwipe();
            }}
          >
            <div className="cart-panel__handle" aria-hidden>
              <span />
            </div>
            <div className="cart-panel__header">
              <Dialog.Title className="font-display text-xl">
                {storeText("Coșul tău")}
                {totalQty > 0 && (
                  <span className="ml-2 text-sm text-muted-foreground">
                    {storeText(totalQty)} {storeText(totalQty === 1 ? "cutiuță" : "cutiuțe")}
                  </span>
                )}
              </Dialog.Title>
              <button
                type="button"
                onClick={onClose}
                aria-label={storeText("Închide coșul")}
                className="cart-panel__close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <Dialog.Description className="sr-only">
            {storeText("Verifică produsele și cantitățile înainte de finalizarea comenzii.")}
          </Dialog.Description>
          {!contentReady ? (
            <div className="px-5 pb-8 pt-4" aria-live="polite">
              <div className="h-20 animate-pulse rounded-xl bg-[color:var(--gold)]/10" />
              <span className="sr-only">{storeText("Se deschide coșul…")}</span>
            </div>
          ) : items.length === 0 ? (
            <div className="px-5 pb-8 pt-2 text-center">
              <ShoppingBag className="mx-auto h-9 w-9 text-[color:var(--wood-dark)]/35" />
              <p className="mt-3 text-sm text-muted-foreground">
                {storeText("Încă nu ai nicio cutiuță în coș.")}
              </p>
              <Link
                to="/produse"
                onClick={onClose}
                className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-[color:var(--wood-dark)] px-6 text-sm font-medium text-[color:var(--cream)]"
              >
                {storeText("Vezi cutiuțele")}
              </Link>
            </div>
          ) : (
            <>
              <ul className="cart-items">
                {items.map((item) => {
                  return (
                    <li key={item.id} className="cart-item">
                      <Link
                        {...productLink(item.product.id)}
                        onClick={onClose}
                        className="shrink-0"
                      >
                        <ProductImage
                          src={item.product.image}
                          alt={storeText(item.product.name)}
                          sizes="52px"
                          className="h-[52px] w-[52px] rounded-lg bg-[color:var(--cream)] object-cover"
                        />
                      </Link>
                      <div className="min-w-0 flex-1">
                        <Link
                          {...productLink(item.product.id)}
                          onClick={onClose}
                          className="cart-item__title"
                        >
                          {storeText(item.product.name)}
                        </Link>
                        <div className="cart-item__purchase">
                          <div className="cart-item__quantity">
                            <button
                              type="button"
                              aria-label={storeFormat`Scade cantitatea pentru ${item.product.name}`}
                              onClick={() => {
                                playTick();
                                setQty(item.id, item.qty - 1);
                              }}
                              className="cart-item__decrease"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <output aria-live="polite">{storeText(item.qty)}</output>
                            <button
                              type="button"
                              disabled={item.qty >= MAX_QTY}
                              aria-label={storeFormat`Crește cantitatea pentru ${item.product.name}`}
                              onClick={() => {
                                playTick();
                                setQty(item.id, Math.min(MAX_QTY, item.qty + 1));
                              }}
                              className="cart-item__increase"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <ProductPrice
                            product={item.product}
                            bundleEligible={!item.workshop}
                            quantity={item.qty}
                            size="compact"
                            promotion={item.workshop ? null : appliedPromotion}
                            showQuantityLabel={false}
                          />
                        </div>
                        <CartExtraMagic item={item} compact />
                      </div>
                      <button
                        type="button"
                        aria-label={storeFormat`Elimină ${item.product.name}`}
                        onClick={() => removeFromCart(item.id)}
                        className="cart-item__remove"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>

              <div className="cart-summary">
                {totals.productDiscount > 0 && (
                  <div className="mb-1.5 flex items-center justify-between text-sm text-emerald-800">
                    <span>{storeText("Reduceri produse")}</span>
                    <span>−{money(Math.round(totals.productDiscount * 100))}</span>
                  </div>
                )}
                {totals.discount > 0 && (
                  <div className="mb-2 flex items-center justify-between text-sm text-emerald-800">
                    <span>
                      {totals.bundleDiscount > 0
                        ? "Magic Duo / Magic Trio"
                        : storeText("Ofertă de cantitate")}
                    </span>
                    <span>−{money(Math.round(totals.discount * 100))}</span>
                  </div>
                )}
                {totals.fragrance > 0 && (
                  <div className="mb-2 flex justify-between text-sm">
                    <span>{isEnglishStore() ? "Atelier fragrance" : "Parfum de atelier"}</span>
                    <span>{money(Math.round(totals.fragrance * 100))}</span>
                  </div>
                )}
                {totals.extraMagic > 0 && (
                  <div className="mb-2 flex justify-between text-sm">
                    <span>{storeText("Extra Magie")}</span>
                    <span>{money(Math.round(totals.extraMagic * 100))}</span>
                  </div>
                )}
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-muted-foreground">
                    {storeText("Total produse")}
                  </span>
                  <span className="font-display text-2xl tabular-nums">
                    {money(Math.round(totals.total * 100))}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {storeText(
                    "Preț final pentru produse. Livrarea este afișată înainte să trimiți comanda.",
                  )}
                </p>
                {display?.currency === "EUR" && (
                  <p className="mt-2 text-xs text-muted-foreground" role="note">
                    {isEnglishStore()
                      ? "EUR prices are indicative. Payment in RON: "
                      : "Prețurile în EUR sunt orientative. Plata în RON: "}
                    {formatDisplayMoney(
                      Math.round(totals.total * 100),
                      "RON",
                      null,
                      isEnglishStore(),
                    )}
                    .
                  </p>
                )}
                <Link
                  hrefLang={isEnglishStore() ? "ro" : undefined}
                  to="/comanda"
                  onClick={onClose}
                  className="cart-checkout-action mt-3"
                >
                  <span className="cart-checkout-action__icon">
                    <ShoppingBag size={17} aria-hidden />
                  </span>
                  <span className="cart-checkout-action__label">
                    {storeText("Finalizează comanda")}
                    {isEnglishStore() ? " (RO)" : ""}
                  </span>
                  <ArrowRight size={17} aria-hidden />
                </Link>
                <Link to="/cos" onClick={onClose} className="cart-continue-action mt-2">
                  {isEnglishStore() ? "View full cart" : "Vezi coșul complet"}
                </Link>
                <button type="button" onClick={onClose} className="cart-continue-action mt-2">
                  {storeText("Continuă cumpărăturile")}
                </button>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
