import { magicPair } from "@/features/magic/paths";
import { storeText } from "@/i18n/storefront";
import { isEnglishStore } from "@/i18n/storefront";
import {
  automaticStoreLanguagePath,
  isCustomerAccountPath,
  languagePair,
} from "@/lib/store-languages";
import {
  menuDestinations,
  storefrontHeaderMenuKeys,
  type MenuKey,
} from "@/lib/storefront-navigation";
import { Link, useMatch, useRouterState } from "@tanstack/react-router";
import {
  Menu,
  ShoppingBag,
  UserRound,
  Music2,
  Heart,
  Palette,
  Truck,
  PackageOpen,
  Gift,
  BookOpen,
  ChevronDown,
  LogOut,
  Archive,
  Send,
  ChevronRight,
} from "lucide-react";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useShop } from "@/store/shop";
import { reviewApi, type Reviewer } from "@/lib/reviews";

import { clearCustomerSession } from "@/lib/customer-session";
import { getStoreMenuAdmin, logoutAdminAccount } from "@/lib/admin-auth.functions";
import { MenuPreferences } from "./MenuPreferences";
import { BrandMark } from "./BrandMark";
import { StorefrontHomeLink } from "./StorefrontHomeLink";
import { PreviousPageLink } from "./PreviousPageLink";
import { SoundToggle } from "./SoundToggle";
import { useLandingMusic } from "./useLandingMusic";
import { DEFAULT_LANDING_MUSIC } from "@/lib/landing-music";
import { FloatingCartButton } from "./FloatingCartButton";
import type { WidgetSide } from "@/lib/floating-widgets";
import { isProductPath } from "@/lib/product-url";
import { currentVisualEffectsTier } from "@/lib/visual-performance";

const MiniCart = lazy(() => import("./MiniCart").then(({ MiniCart }) => ({ default: MiniCart })));

const menuIcons: Record<MenuKey, typeof Music2> = {
  catalog: Music2,
  about: Heart,
  personalize: Palette,
  delivery: Truck,
  returns: PackageOpen,
  guides: Gift,
  journal: BookOpen,
  gift: Send,
  archive: Archive,
};

export function Header({
  back,
}: {
  back?: { fallbackTo: string; fallbackLabel: string };
} = {}) {
  const storyPatternId = useId();
  const { totalQty } = useShop();
  const [cartRequested, setCartRequested] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [panel, setPanel] = useState<"menu" | null>(null);
  const profileOpen = panel !== null;
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const landingMusic = useMatch({
    from: "/",
    shouldThrow: false,
    select: (match) => match.loaderData?.backgroundMusic,
  });
  const music = useLandingMusic(
    pathname === "/" || pathname === "/en"
      ? landingMusic === undefined
        ? [DEFAULT_LANDING_MUSIC]
        : landingMusic
      : null,
  );
  const menuLanguage = isEnglishStore() ? "en" : "ro";
  const profileRef = useRef<HTMLDivElement | null>(null);
  const profileMenuRef = useRef<HTMLElement | null>(null);
  const menuMain = useRef<HTMLDivElement>(null);
  const menuPreferences = useRef<HTMLDivElement>(null);
  const [profilePosition, setProfilePosition] = useState({ top: 0, right: 16 });
  const queryClient = useQueryClient();
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  const adminAccount = useQuery({
    queryKey: ["store-menu-admin"],
    queryFn: () => getStoreMenuAdmin(),
    enabled: profileOpen,
    retry: false,
    staleTime: 30_000,
  });
  async function logout() {
    setLogoutBusy(true);
    setLogoutError(false);
    try {
      if (account.data) {
        await reviewApi("/api/v1/reviewer/logout", { method: "POST" });
        await clearCustomerSession(queryClient);
      }
      if (adminAccount.data) {
        await logoutAdminAccount();
        queryClient.setQueryData(["store-menu-admin"], null);
      }
      location.reload();
    } catch {
      setLogoutError(true);
      setLogoutBusy(false);
    }
  }
  useEffect(() => {
    let preferred: string | null = null;
    let visited = false;
    try {
      preferred = localStorage.getItem("cutiuta:menu-language");
    } catch {
      /* Device language still works when storage is blocked. */
    }
    try {
      visited = Boolean(sessionStorage.getItem("cutiuta:language-visited"));
    } catch {
      /* optional */
    }
    const target = automaticStoreLanguagePath({
      pathname: location.pathname,
      search: location.search,
      hash: location.hash,
      preferred,
      languages: navigator.languages?.length ? navigator.languages : [navigator.language],
      visited,
      internal: document.referrer.startsWith(location.origin + "/"),
      userAgent: navigator.userAgent,
      interacting: Boolean(
        document.activeElement?.matches("input,textarea,select,[contenteditable=true]"),
      ),
    });
    if (languagePair(location.pathname)) {
      try {
        sessionStorage.setItem("cutiuta:language-visited", "1");
      } catch {
        /* optional */
      }
    }
    if (target) location.replace(target);
  }, []);
  const account = useQuery({
    queryKey: ["reviewer"],
    queryFn: () => reviewApi<Reviewer | null>("/api/v1/reviewer"),
    enabled: profileOpen,
    retry: false,
    staleTime: 30_000,
  });
  const signedInCustomer = Boolean(account.data);
  useLayoutEffect(() => {
    const menu = profileMenuRef.current;
    const main = menuMain.current;
    if (!profileOpen || !signedInCustomer || !menu || !main) return;
    const measure = () =>
      menu.style.setProperty("--atelier-menu-fold", `${main.offsetHeight + 2}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(main);
    return () => observer.disconnect();
  }, [profileOpen, signedInCustomer]);
  const [cartSide, setCartSide] = useState<WidgetSide>("right");
  const cartTrigger = useRef<HTMLButtonElement | null>(null);
  const headerCartTrigger = useRef<HTMLButtonElement | null>(null);
  const closeCart = useCallback(() => setCartOpen(false), []);
  const openCart = (trigger: HTMLButtonElement, side: WidgetSide) => {
    cartTrigger.current = trigger;
    setCartSide(side);
    window.dispatchEvent(new Event("cutiuta:cart-open"));
    setCartRequested(true);
    setCartOpen(true);
  };
  const restoreCartFocus = () => {
    const trigger = cartTrigger.current?.isConnected
      ? cartTrigger.current
      : headerCartTrigger.current;
    trigger?.focus({ preventScroll: true });
  };

  // Panoul nu are ce căuta deschis după o navigare.
  useEffect(() => {
    setCartOpen(false);
    setPanel(null);
  }, [pathname]);
  useEffect(() => {
    if (!profileOpen) return;
    const outside = (event: PointerEvent) => {
      if (
        !profileRef.current?.contains(event.target as Node) &&
        !profileMenuRef.current?.contains(event.target as Node)
      )
        setPanel(null);
    };
    const close = () => setPanel(null);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
        headerCartTrigger.current?.focus();
      }
    };
    profileMenuRef.current?.querySelector<HTMLElement>("a,button")?.focus({ preventScroll: true });
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close);
    };
  }, [profileOpen, panel]);
  const isProductPage = isProductPath(pathname);
  const [compactOnScroll, setCompact] = useState(false);
  const compact = isProductPage || compactOnScroll;
  const [hidden, setHidden] = useState(false);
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
    let storyTop = 0;
    const story = ["/", "/en"].includes(pathname) ? document.getElementById("povesti") : null;
    let direction: "up" | "down" | null = null;
    let directionalDistance = 0;
    const hero = ["/", "/en"].includes(pathname) ? document.getElementById("inceput") : null;
    const measureHero = () => {
      storyTop = story ? story.getBoundingClientRect().top + window.scrollY - 56 : 0;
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

      if (y < Math.max(104, storyTop)) {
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

  const ro = menuLanguage === "ro";
  const hasAccount = Boolean(account.data || adminAccount.data);
  const menuKeys = storefrontHeaderMenuKeys(pathname, signedInCustomer);
  const guestPersonalization = !signedInCustomer && menuKeys.includes("personalize");
  const menuLink = (key: MenuKey) => {
    const item = menuDestinations[key];
    const Icon = menuIcons[key];
    const special = key === "journal" || key === "personalize";
    return (
      <a
        key={key}
        href={ro ? item.to : (languagePair(item.to)?.en ?? item.to)}
        className={
          key === "journal"
            ? "atelier-menu-journal"
            : key === "personalize"
              ? "atelier-menu-personalize"
              : undefined
        }
      >
        {special ? (
          <span className="atelier-menu-emblem">
            <Icon aria-hidden />
          </span>
        ) : (
          <Icon aria-hidden />
        )}
        <span className="atelier-menu-label">{ro ? item.label : item.en}</span>
        {special && <ChevronRight className="atelier-menu-chevron" aria-hidden />}
      </a>
    );
  };
  function togglePanel(next: "menu", button: HTMLButtonElement) {
    const bounds = button.getBoundingClientRect();
    setProfilePosition({
      top: bounds.bottom + 8,
      right: Math.max(8, window.innerWidth - bounds.right),
    });
    setPanel(panel === next ? null : next);
  }
  return (
    <header
      className="site-header sticky top-0 z-50 isolate"
      data-has-back={Boolean(back) || undefined}
      data-product-page={isProductPage || undefined}
      data-compact={compact || undefined}
      data-hidden={!isProductPage && hidden ? true : undefined}
    >
      <div className="site-header__glass">
        <div aria-hidden className="site-header__liquid" />
        <svg
          className="site-header__atelier-art"
          viewBox="0 0 1280 96"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <pattern id={storyPatternId} width="196" height="96" patternUnits="userSpaceOnUse">
              <g fill="none" stroke="currentColor" strokeWidth=".8" strokeLinecap="round">
                <path d="M0 81c33-14 60 7 95-5s63-14 101 1" opacity=".55" />
                <path d="m18 27 2-6 2 6 6 2-6 2-2 6-2-6-6-2Zm96-15 1.5-4 1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5Z" />
                <path d="M63 47a9 9 0 1 0 9 12 8 8 0 0 1-9-12Zm92-8v22a3 3 0 1 1-3-3m3-19 10-3v20a3 3 0 1 1-3-3m-7-8 10-3" />
                <path d="m32 69 14-4 13 4-13 5Zm0 0v9l14 5 13-5v-9m-13 5v9m13-9h5v5h4" />
                <circle cx="93" cy="43" r="1" />
                <circle cx="182" cy="20" r="1" />
              </g>
            </pattern>
          </defs>
          <rect width="1280" height="96" fill={`url(#${storyPatternId})`} opacity=".6" />
          <g
            fill="none"
            stroke="currentColor"
            strokeWidth=".8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M294 79C410 53 478 89 588 57S789 31 946 62" strokeDasharray="1 8" />
            <path d="M447 19a18 18 0 1 0 19 25 15 15 0 0 1-19-25Z" />
            <path d="m497 21 2 6 6 2-6 2-2 6-2-6-6-2 6-2Zm91 40 2 5 5 2-5 2-2 5-2-5-5-2 5-2Zm112-44 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" />
            <path d="m534 49 24-9 24 9-24 10Zm0 0v15l24 10 24-10V49m-24 10v15m24-16h10v9h7" />
            <circle cx="817" cy="47" r="23" />
            <circle cx="817" cy="47" r="16" />
            <circle cx="817" cy="47" r="4" />
            <path d="M817 24v-7m0 53v7m-23-30h-7m53 0h7m-46-16-5-5m37 37 5 5m-5-37 5-5m-37 37-5 5m21-33v9m0 7v9m-12-12h9m7 0h9" />
            <path d="M922 23v31a5 5 0 1 1-4-5m4-26 14-4v30a5 5 0 1 1-4-5m-10-14 14-4" />
            <circle cx="623" cy="26" r="1.3" />
            <circle cx="746" cy="67" r="1.5" />
            <circle cx="975" cy="33" r="1" />
          </g>
        </svg>
        <div aria-hidden className="site-header__sheen" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/80"
        />

        <div className="site-header__inner relative mx-auto max-w-7xl px-4">
          <div className="site-header__identity">
            {back && <PreviousPageLink {...back} className="site-header__back" />}
            <StorefrontHomeLink className="site-header__brand group flex min-w-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--gold)]">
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
                  sizes="(max-width: 374px) 38px, (max-width: 639px) 44px, 56px"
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
                    {storeText("Cutiuța ")}
                    <span className="italic">{storeText("Magică")}</span>
                  </span>
                  <span className="site-header__wordmark-face">
                    {storeText("Cutiuța ")}
                    <span className="site-header__wordmark-magic italic">
                      {storeText("Magică")}
                    </span>
                  </span>
                  <span className="site-header__wordmark-reflection" aria-hidden>
                    {storeText("Cutiuța ")}
                    <span className="italic">{storeText("Magică")}</span>
                  </span>
                </span>
                <span className="site-header__spark site-header__spark--one" aria-hidden />
                <span className="site-header__spark site-header__spark--two" aria-hidden />
                <span className="site-header__spark site-header__spark--three" aria-hidden />
                <span
                  className={`site-header__tagline block whitespace-nowrap uppercase text-[color:var(--wood-dark)]/60 transition-[max-height,opacity] duration-300 ${
                    compact
                      ? "max-h-0 overflow-hidden opacity-0"
                      : "max-h-4 overflow-visible text-[7px] tracking-[0.1em] opacity-100 sm:text-[9px] sm:tracking-[0.18em]"
                  }`}
                >
                  {storeText(ro ? "Lemn · Manivelă · Melodie" : "Wood · Crank · Melody")}
                </span>
              </span>
            </StorefrontHomeLink>
          </div>

          <div
            className="site-header__actions flex items-center gap-2"
            ref={profileRef}
            lang={menuLanguage}
          >
            {magicPair(pathname) && (
              <Link
                className="magic-header-shop"
                to="/produse"
                aria-label={menuLanguage === "en" ? "Music boxes" : "Cutiuțe muzicale"}
              >
                <ShoppingBag size={15} aria-hidden />
                <span>{menuLanguage === "en" ? "Boxes" : "Cutiuțe"}</span>
              </Link>
            )}
            <SoundToggle compact={compact} language={menuLanguage} music={music} />
            <button
              ref={headerCartTrigger}
              type="button"
              className="atelier-nav-control"
              aria-label={storeText(ro ? "Meniu utilizator" : "User menu")}
              aria-controls={panel === "menu" ? "atelier-popover" : undefined}
              aria-expanded={panel === "menu"}
              onClick={(e) => togglePanel("menu", e.currentTarget)}
            >
              <Menu size={21} />
            </button>
            {panel &&
              createPortal(
                <nav
                  id="atelier-popover"
                  ref={profileMenuRef}
                  style={profilePosition}
                  lang={menuLanguage}
                  aria-label={storeText(ro ? "Meniu utilizator" : "User menu")}
                  className="atelier-menu-panel"
                  data-effects={currentVisualEffectsTier()}
                  data-customer-menu={signedInCustomer || undefined}
                  onBlur={(e) => {
                    if (
                      e.relatedTarget &&
                      !e.currentTarget.contains(e.relatedTarget) &&
                      !profileRef.current?.contains(e.relatedTarget)
                    )
                      setPanel(null);
                  }}
                >
                  <div ref={menuMain}>
                    <div className="atelier-menu-cover">
                      <span>
                        {storeText(ro ? "Bun venit" : "Welcome")}
                        {account.data || adminAccount.data
                          ? ", " + (account.data?.displayName ?? adminAccount.data?.displayName)
                          : ""}
                      </span>
                      {(account.data || adminAccount.data) && (
                        <button
                          className="atelier-menu-logout"
                          type="button"
                          disabled={logoutBusy || account.isLoading || adminAccount.isFetching}
                          onClick={() => void logout()}
                        >
                          <LogOut size={13} aria-hidden />
                          {logoutBusy
                            ? ro
                              ? "Se deconectează…"
                              : "Signing out…"
                            : ro
                              ? "Deconectare"
                              : "Sign out"}
                        </button>
                      )}
                      {logoutError && (
                        <small role="alert">
                          {ro
                            ? "Deconectarea nu a reușit. Încearcă din nou."
                            : "Could not sign out. Please try again."}
                        </small>
                      )}
                    </div>
                    <div className="atelier-menu-links" onClick={() => setPanel(null)}>
                      {menuKeys
                        .filter((key) => signedInCustomer || key !== "personalize")
                        .flatMap((key) => {
                          const link = menuLink(key);
                          if (key !== "catalog") return [link];
                          return [
                            link,
                            <button
                              key="cart"
                              data-growth-target="/cos"
                              onClick={() => {
                                if (headerCartTrigger.current)
                                  openCart(headerCartTrigger.current, "right");
                              }}
                            >
                              <ShoppingBag />
                              {storeText(ro ? "Coșul meu" : "My cart")}
                              {totalQty > 0 && <small>{storeText(totalQty)}</small>}
                            </button>,
                          ];
                        })}
                      <Link
                        className={`atelier-menu-account${hasAccount ? "" : " atelier-menu-account--guest"}`}
                        aria-label={
                          hasAccount
                            ? undefined
                            : ro
                              ? "Conectează-te / Înregistrează-te"
                              : "Sign in / Register (RO)"
                        }
                        disabled={
                          !account.data &&
                          !adminAccount.data &&
                          (account.isLoading || adminAccount.isLoading)
                        }
                        to={
                          account.data
                            ? "/cont"
                            : adminAccount.data
                              ? adminAccount.data.homePath
                              : "/auth"
                        }
                      >
                        <span className="atelier-menu-emblem">
                          <UserRound aria-hidden />
                        </span>
                        <span className="atelier-menu-label">
                          {hasAccount ? (
                            storeText(ro ? "Contul meu" : "My account")
                          ) : (
                            <>
                              <span className="atelier-menu-account-title">
                                {ro ? "Conectează-te" : "Sign in"}
                              </span>
                              <span className="atelier-menu-account-secondary">
                                {ro ? "Înregistrează-te" : "Register (RO)"}
                              </span>
                            </>
                          )}
                        </span>
                        <ChevronRight className="atelier-menu-chevron" aria-hidden />
                      </Link>
                    </div>
                    {signedInCustomer && (
                      <button
                        type="button"
                        className="atelier-menu-scroll-preferences"
                        onClick={() => {
                          menuPreferences.current?.scrollIntoView({ block: "nearest" });
                          menuPreferences.current
                            ?.querySelector("button")
                            ?.focus({ preventScroll: true });
                        }}
                      >
                        {ro ? "Preferințe" : "Preferences"}
                        <ChevronDown size={14} aria-hidden />
                      </button>
                    )}
                  </div>
                  {!account.isPending && (
                    <div ref={menuPreferences}>
                      <MenuPreferences pathname={pathname} ro={ro} />
                    </div>
                  )}
                  {guestPersonalization && (
                    <div
                      className="atelier-menu-links atelier-menu-final"
                      onClick={() => setPanel(null)}
                    >
                      {menuLink("personalize")}
                    </div>
                  )}
                </nav>,
                document.body,
              )}
          </div>
        </div>
      </div>

      {cartRequested && (
        <Suspense fallback={null}>
          <MiniCart
            open={cartOpen}
            onClose={closeCart}
            side={cartSide}
            onRestoreFocus={restoreCartFocus}
          />
        </Suspense>
      )}
      {!isCustomerAccountPath(pathname) && (
        <FloatingCartButton pathname={pathname} open={cartOpen} onOpen={openCart} music={music} />
      )}
    </header>
  );
}
