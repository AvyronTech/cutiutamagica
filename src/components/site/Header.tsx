import { Link, useRouterState } from "@tanstack/react-router";
import { ShoppingBag, UserRound } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { useShop } from "@/store/shop";
import { reviewApi, type Reviewer } from "@/lib/reviews";

import { BrandMark } from "./BrandMark";
import { SoundToggle } from "./SoundToggle";
import { MiniCart } from "./MiniCart";
import { FloatingCartButton } from "./FloatingCartButton";
import type { WidgetSide } from "@/lib/floating-widgets";
import { isProductPath } from "@/lib/product-url";

export function Header() {
  const { totalQty } = useShop();
  const [cartOpen, setCartOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [menuLanguage, setMenuLanguage] = useState<"ro" | "en">("ro");
  const profileRef = useRef<HTMLDivElement | null>(null);
  const profileMenuRef = useRef<HTMLElement | null>(null);
  const [profilePosition, setProfilePosition] = useState({ top: 0, right: 16 });
  const account = useQuery({
    queryKey: ["reviewer"],
    queryFn: () => reviewApi<Reviewer | null>("/api/v1/reviewer"),
    retry: false,
    staleTime: 30_000,
  });
  const [cartSide, setCartSide] = useState<WidgetSide>("right");
  const cartTrigger = useRef<HTMLButtonElement | null>(null);
  const headerCartTrigger = useRef<HTMLButtonElement | null>(null);
  const closeCart = useCallback(() => setCartOpen(false), []);
  const openCart = (trigger: HTMLButtonElement, side: WidgetSide) => {
    cartTrigger.current = trigger;
    setCartSide(side);
    window.dispatchEvent(new Event("cutiuta:cart-open"));
    setCartOpen(true);
  };
  const restoreCartFocus = () => {
    const trigger = cartTrigger.current?.isConnected
      ? cartTrigger.current
      : headerCartTrigger.current;
    trigger?.focus({ preventScroll: true });
  };
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  // Panoul nu are ce căuta deschis după o navigare.
  useEffect(() => {
    setCartOpen(false);
    setProfileOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!profileOpen) return;
    const outside = (event: PointerEvent) => {
      if (
        !profileRef.current?.contains(event.target as Node) &&
        !profileMenuRef.current?.contains(event.target as Node)
      )
        setProfileOpen(false);
    };
    const close = () => setProfileOpen(false);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
        profileRef.current
          ?.querySelector<HTMLButtonElement>("button[data-profile-trigger]")
          ?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close);
    };
  }, [profileOpen]);
  const isProductPage = isProductPath(pathname);
  const [compactOnScroll, setCompact] = useState(false);
  const compact = isProductPage || compactOnScroll;
  const [hidden, setHidden] = useState(false);
  const [pastHero, setPastHero] = useState(false);
  const compactRef = useRef(false);
  const hiddenRef = useRef(false);

  useEffect(() => {
    // Product pages keep a stable, compact header that scrolls away with the page.
    if (isProductPage) {
      compactRef.current = false;
      hiddenRef.current = false;
      setHidden(false);
      return;
    }
    let frame = 0;
    let lastY = Math.max(0, window.scrollY);
    let heroEnd = 0;
    let direction: "up" | "down" | null = null;
    let directionalDistance = 0;
    const hero = pathname === "/" ? document.getElementById("inceput") : null;
    const measureHero = () => {
      heroEnd = hero ? hero.offsetTop + hero.offsetHeight - 12 : 0;
    };
    measureHero();
    const heroObserver =
      hero && typeof ResizeObserver !== "undefined" ? new ResizeObserver(measureHero) : null;
    if (hero && heroObserver) heroObserver.observe(hero);
    window.addEventListener("resize", measureHero);

    const setHeaderHidden = (next: boolean) => {
      if (next && cartOpen) return;
      if (next === hiddenRef.current) return;
      hiddenRef.current = next;
      setHidden(next);
    };

    const update = () => {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      const nextPastHero = Boolean(hero && y >= heroEnd);
      setPastHero((current) => (current === nextPastHero ? current : nextPastHero));
      // Hysteresis prevents the header from oscillating around one scroll threshold.
      const next = compactRef.current ? y > 28 : y > 84;
      if (next !== compactRef.current) {
        compactRef.current = next;
        setCompact(next);
      }

      const delta = y - lastY;
      const nextDirection = delta > 0 ? "down" : delta < 0 ? "up" : direction;
      if (nextDirection !== direction) {
        direction = nextDirection;
        directionalDistance = 0;
      }
      directionalDistance += Math.abs(delta);

      if (y < 104) {
        setHeaderHidden(false);
        directionalDistance = 0;
      } else if (direction === "down" && directionalDistance > 56) {
        setHeaderHidden(true);
        directionalDistance = 0;
      } else if (direction === "up" && directionalDistance > 28) {
        setHeaderHidden(false);
        directionalDistance = 0;
      }

      lastY = y;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measureHero);
      heroObserver?.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [cartOpen, isProductPage, pathname]);

  useEffect(() => {
    if (!cartOpen || !hiddenRef.current) return;
    hiddenRef.current = false;
    setHidden(false);
  }, [cartOpen]);

  return (
    <header
      className="site-header sticky top-0 z-50 isolate"
      data-product-page={isProductPage || undefined}
      data-compact={compact || undefined}
      data-hidden={!isProductPage && hidden ? true : undefined}
    >
      <div className="site-header__glass">
        <div aria-hidden className="site-header__liquid" />
        <div aria-hidden className="site-header__sheen" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/80"
        />

        <div className="site-header__inner relative mx-auto max-w-7xl px-4">
          <Link
            to="/"
            className="site-header__brand group flex min-w-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--gold)]"
          >
            <span
              className={`site-header__emblem relative flex shrink-0 items-center justify-center transition-[width,height] duration-300 ${
                compact ? "h-10 w-10" : "h-12 w-12 sm:h-14 sm:w-14"
              }`}
            >
              <span
                aria-hidden
                className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(218,170,91,.52),transparent_68%)] blur-md"
              />
              <BrandMark
                sizes="56px"
                className="relative h-full w-full drop-shadow-[0_3px_8px_rgba(120,80,40,0.4)]"
              />
            </span>
            <span className="site-header__wordmark min-w-0 leading-tight">
              <span
                className={`site-header__wordmark-title block whitespace-nowrap font-display tracking-normal transition-[font-size] duration-300 ${
                  compact ? "text-xl" : "text-[1.35rem] sm:text-2xl"
                }`}
              >
                <span className="site-header__wordmark-depth" aria-hidden>
                  Cutiuța <span className="italic">Magică</span>
                </span>
                <span className="site-header__wordmark-face">
                  Cutiuța <span className="site-header__wordmark-magic italic">Magică</span>
                </span>
                <span className="site-header__wordmark-reflection" aria-hidden>
                  Cutiuța <span className="italic">Magică</span>
                </span>
              </span>
              <span className="site-header__spark site-header__spark--one" aria-hidden />
              <span className="site-header__spark site-header__spark--two" aria-hidden />
              <span className="site-header__spark site-header__spark--three" aria-hidden />
              <span
                className={`block whitespace-nowrap uppercase text-[color:var(--wood-dark)]/60 transition-[max-height,opacity] duration-300 ${
                  compact
                    ? "max-h-0 overflow-hidden opacity-0"
                    : "max-h-4 overflow-visible text-[7px] tracking-[0.1em] opacity-100 sm:text-[9px] sm:tracking-[0.18em]"
                }`}
              >
                Lemn · Manivelă · Melodie
              </span>
            </span>
          </Link>

          <nav
            className="site-header__nav hidden items-center text-sm text-[color:var(--wood-dark)]/85 min-[1080px]:flex"
            aria-label="Navigare principală"
          >
            <Link to="/" className="site-header__nav-link" activeOptions={{ exact: true }}>
              Acasă
            </Link>
            <Link to="/produse" className="site-header__nav-link">
              Cutiuțe Muzicale
            </Link>
            <Link to="/cadouri" className="site-header__nav-link">
              Idei de Cadouri
            </Link>
            <Link to="/despre-cutiuta" className="site-header__nav-link">
              Despre Cutiuță
            </Link>
            <Link to="/livrare" className="site-header__nav-link">
              Livrare
            </Link>
            <Link to="/retur" className="site-header__nav-link">
              Retur
            </Link>
          </nav>

          <div className="site-header__actions flex shrink-0 items-center gap-2">
            {!isProductPath(pathname) && <SoundToggle compact={compact} />}
            <div className="site-header__profile-wrap" ref={profileRef}>
              {account.data ? (
                <button
                  type="button"
                  data-profile-trigger
                  aria-label="Meniul contului"
                  title="Meniul contului"
                  aria-expanded={profileOpen}
                  aria-controls="customer-profile-menu"
                  onClick={() => {
                    setCartOpen(false);
                    const bounds = profileRef.current?.getBoundingClientRect();
                    if (bounds)
                      setProfilePosition({
                        top: bounds.bottom + 10,
                        right: Math.max(16, window.innerWidth - bounds.right),
                      });
                    setProfileOpen((open) => !open);
                  }}
                  className={
                    "site-header__account group inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-[color:var(--gold)]/45 bg-white/35 font-semibold text-[color:var(--wood-dark)] shadow-[inset_0_1px_0_rgba(255,255,255,.72)] backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:border-[color:var(--gold)] hover:bg-white/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--gold)] " +
                    (compact ? "h-11 w-11" : "h-11 w-11 sm:h-12 sm:w-12")
                  }
                >
                  <UserRound className={compact ? "h-[18px] w-[18px]" : "h-5 w-5"} />
                </button>
              ) : (
                <Link
                  to="/cont"
                  aria-label="Contul meu"
                  title="Contul meu"
                  className={
                    "site-header__account group inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-[color:var(--gold)]/45 bg-white/35 font-semibold text-[color:var(--wood-dark)] shadow-[inset_0_1px_0_rgba(255,255,255,.72)] backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:border-[color:var(--gold)] hover:bg-white/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--gold)] " +
                    (compact ? "h-11 w-11" : "h-11 w-11 sm:h-12 sm:w-12")
                  }
                >
                  <UserRound className={compact ? "h-[18px] w-[18px]" : "h-5 w-5"} />
                </Link>
              )}
              {account.data &&
                typeof document !== "undefined" &&
                createPortal(
                  <nav
                    ref={profileMenuRef}
                    id="customer-profile-menu"
                    aria-label="Contul meu"
                    className="site-header__profile-menu"
                    data-open={profileOpen || undefined}
                    inert={!profileOpen}
                    style={profilePosition}
                  >
                    <span className="site-header__profile-greeting">
                      {menuLanguage === "ro" ? "Bun venit" : "Welcome"}, {account.data.displayName}
                    </span>
                    <Link to="/cont" hash="profil" onClick={() => setProfileOpen(false)}>
                      {menuLanguage === "ro" ? "Profil" : "Profile"}
                    </Link>
                    <Link to="/cont" hash="comenzi" onClick={() => setProfileOpen(false)}>
                      {menuLanguage === "ro" ? "Comenzi" : "Orders"}
                    </Link>
                    <Link to="/cont" hash="portofel" onClick={() => setProfileOpen(false)}>
                      {menuLanguage === "ro" ? "Portofel" : "Wallet"}
                    </Link>
                    <Link to="/produse" onClick={() => setProfileOpen(false)}>
                      {menuLanguage === "ro" ? "Produse" : "Products"}
                    </Link>
                    <Link to="/despre-cutiuta" onClick={() => setProfileOpen(false)}>
                      {menuLanguage === "ro" ? "Despre" : "About"}
                    </Link>
                    <a href="mailto:contact@cutiutamagica.eu" onClick={() => setProfileOpen(false)}>
                      {menuLanguage === "ro" ? "Contact" : "Contact"}
                    </a>
                    <button
                      type="button"
                      className="site-header__profile-language"
                      aria-label={
                        menuLanguage === "ro"
                          ? "Switch menu to English"
                          : "Schimbă meniul în română"
                      }
                      onClick={() => setMenuLanguage((current) => (current === "ro" ? "en" : "ro"))}
                    >
                      RO / EN <span aria-hidden>{menuLanguage.toUpperCase()}</span>
                    </button>
                  </nav>,
                  document.body,
                )}
            </div>

            <button
              type="button"
              aria-label={
                totalQty > 0
                  ? `Coș ${totalQty} ${totalQty === 1 ? "produs" : "produse"}`
                  : "Coș de cumpărături"
              }
              ref={headerCartTrigger}
              data-cart-target
              aria-expanded={cartOpen}
              aria-haspopup="dialog"
              onClick={(event) => (cartOpen ? closeCart() : openCart(event.currentTarget, "right"))}
              className={`site-header__cart group relative inline-flex shrink-0 items-center justify-center gap-2 rounded-full border bg-white/45 font-semibold text-[color:var(--wood-dark)] shadow-[inset_0_1px_0_rgba(255,255,255,.75),0_8px_22px_-12px_rgba(88,48,20,.75)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 hover:border-[color:var(--gold)] hover:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--gold)] ${
                cartOpen
                  ? "border-[color:var(--gold)] bg-white/75"
                  : "border-[color:var(--gold)]/55"
              } ${compact ? "h-11 px-3" : "h-11 px-3.5 sm:h-12 sm:px-4"}`}
            >
              <ShoppingBag
                className={`transition-transform group-hover:scale-105 ${compact ? "h-[18px] w-[18px]" : "h-5 w-5"}`}
              />
              <span className="hidden text-sm sm:inline">Coș</span>{" "}
              {totalQty > 0 ? (
                <span
                  aria-live="polite"
                  className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[color:var(--wood-dark)] px-1.5 text-[10px] font-bold text-[color:var(--cream)] shadow-sm"
                >
                  {totalQty}
                </span>
              ) : null}
            </button>
          </div>
        </div>
      </div>

      <MiniCart
        open={cartOpen}
        onClose={closeCart}
        side={cartSide}
        onRestoreFocus={restoreCartFocus}
      />
      {pathname !== "/cont" && (
        <FloatingCartButton
          pathname={pathname}
          open={cartOpen}
          onOpen={openCart}
          forceVisible={pathname === "/" && pastHero && hidden}
        />
      )}
    </header>
  );
}
