import { observeCartVisit } from "@/lib/cart-visit";
import { sendCartVisit } from "@/lib/cart-session-client";
import { storeText } from "@/i18n/storefront";
import { isCustomerAccountPath, languagePair } from "@/lib/store-languages";
import { languageBootstrap } from "@/lib/language-bootstrap";
import { ContextualMessages } from "@/components/site/ContextualMessages";
import { MotionConfig } from "framer-motion";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { Toaster } from "sonner";
import { lazy, Suspense, useEffect, useLayoutEffect, useState } from "react";

import { isEnglishStore } from "@/i18n/storefront";
import homeDeferredCss from "../styles-home-deferred.css?url";
import heroDisplayFont from "@fontsource/cormorant-garamond/files/cormorant-garamond-latin-400-normal.woff2?url";
import heroItalicFont from "@fontsource/cormorant-garamond/files/cormorant-garamond-latin-400-italic.woff2?url";
import heroRomanianFont from "@/assets/mobile/cormorant-garamond-ro-400-normal.woff2?no-inline";
import { LANDING_HERO_ARTWORK, LANDING_HERO_MOBILE_MEDIA } from "@/lib/landing-artwork";
import {
  activateStorefrontStylesheet,
  prepareStorefrontStylesheet,
  storefrontStylesheet,
} from "@/lib/storefront-route-styles";
import { StorePreferencesProvider } from "@/store/store-preferences";
import { ShopProvider, useShop } from "@/store/shop";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { isJournalPath, JOURNAL_ARCHIVE_STORY_PATH } from "@/features/journal/paths";
import { SideScrollMagic } from "@/components/site/SideScrollMagic";
import { PageStoryLoader } from "@/components/site/PageStoryLoader";
import { FloatingContacts } from "@/components/site/FloatingContacts";
import { FloatingWidgetsVisibility } from "@/components/site/FloatingWidgetsVisibility";
import { floatingWidgetMode } from "@/lib/floating-widgets";
import { CookieConsent } from "@/components/site/CookieConsent";
import { listenGoogleConsent } from "@/lib/google-analytics";
import { MetricoolTracker } from "@/components/site/MetricoolTracker";
import { loadStorefrontPricing, needsStorefrontPricing } from "@/lib/storefront-pricing";
import { isNavigationPath, isMeasuredStorefrontPath } from "@/lib/storefront-navigation";
import { trackGrowthEvent } from "@/lib/growth-events";
import { subscribeConsent } from "@/lib/cookie-consent";
import { DEFAULT_SOCIAL_IMAGE } from "@/lib/seo-head";
import { storeOrganizationSchema } from "@/lib/commerce-structured-data";
import { loadPublicShippingPolicy } from "@/lib/shipping-policy.functions";
import { isProductPath, productIdFromPathname } from "@/lib/product-url";
import { FeatureBoundary } from "@/components/FeatureBoundary";
import { ErrorPage } from "@/components/site/ErrorPage";

const ChatWidget = lazy(() =>
  import("@/components/site/ChatWidget").then((module) => ({ default: module.ChatWidget })),
);

function VisibleChatWidget() {
  const [started, setStarted] = useState(false);
  useEffect(() => {
    const body = document.body;
    const start = () => {
      if (body.dataset.storeWidgets !== "visible") return;
      observer.disconnect();
      setStarted(true);
    };
    const observer = new MutationObserver(start);
    observer.observe(body, { attributes: true, attributeFilter: ["data-store-widgets"] });
    start();
    return () => observer.disconnect();
  }, []);

  return started ? (
    <Suspense fallback={null}>
      <ChatWidget />
    </Suspense>
  ) : null;
}

function StoreNavigationTracking() {
  useEffect(() => {
    const click = (event: MouseEvent) => {
      const element =
        event.target instanceof Element
          ? event.target.closest("a[href],button[data-growth-target]")
          : null;
      if (!element || !isMeasuredStorefrontPath(location.pathname)) return;
      const href = element.getAttribute("href") ?? element.getAttribute("data-growth-target");
      if (!href || href.startsWith("#")) return;
      let destination: URL;
      try {
        destination = new URL(href, location.origin);
      } catch {
        return;
      }
      if (
        destination.origin !== location.origin ||
        !isNavigationPath(destination.pathname) ||
        destination.pathname === location.pathname
      )
        return;
      const placement = element.closest(".atelier-menu-panel")
        ? "menu"
        : element.closest("footer")
          ? "footer"
          : element.closest("header")
            ? "header"
            : "content";
      trackGrowthEvent("navigation_click", {
        properties: { destination: destination.pathname, placement },
        beacon: true,
      });
    };
    document.addEventListener("click", click, { capture: true, passive: true });
    return () => document.removeEventListener("click", click, true);
  }, []);
  return null;
}

function GrowthPageView({ pathname }: { pathname: string }) {
  const { products, catalogPending } = useShop();
  const canonicalPath = languagePair(pathname)?.ro ?? pathname;
  const productSlug = productIdFromPathname(canonicalPath);
  const product = products.find((entry) => entry.id === productSlug);
  useEffect(() => {
    const track = () => {
      trackGrowthEvent("page_view", {
        productSlug,
        once: `page_view:${pathname}`,
        properties: {
          pageType: productSlug
            ? "product"
            : canonicalPath === "/comanda"
              ? "checkout"
              : canonicalPath === "/produse"
                ? "catalog"
                : canonicalPath === "/"
                  ? "home"
                  : "content",
        },
      });
      if (productSlug && !catalogPending) {
        trackGrowthEvent("product_view", {
          productSlug,
          ...(product && typeof product.price === "number"
            ? {
                analyticsItems: [
                  {
                    item_id: product.sku || product.id,
                    item_name: product.name,
                    price: product.price,
                    quantity: 1,
                  },
                ],
              }
            : {}),
          once: `product_view:${productSlug}`,
        });
      }
    };
    track();
    return subscribeConsent(track);
  }, [pathname, canonicalPath, productSlug, product, catalogPending]);
  return null;
}

function OfflineSupport() {
  useEffect(() => {
    const suppress = (event: Event) => event.preventDefault();
    window.addEventListener("beforeinstallprompt", suppress);
    if (!("serviceWorker" in navigator))
      return () => window.removeEventListener("beforeinstallprompt", suppress);
    // Outside the first render; this stores only public assets and the fixed offline screen.
    const timer = window.setTimeout(() => {
      void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
    }, 3500);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", suppress);
    };
  }, []);
  return null;
}

function NotFoundComponent() {
  return <ErrorPage status={404} />;
}

function ErrorComponent({ error }: { error: unknown }) {
  console.error(error);
  return <ErrorPage status={500} />;
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  beforeLoad: ({ location, preload }) => prepareStorefrontStylesheet(location.pathname, preload),
  loader: async ({ location, context }) => ({
    pricing: needsStorefrontPricing(location.pathname)
      ? await loadStorefrontPricing(context.queryClient)
      : null,
    shippingPolicy: ["/livrare", "/en/delivery"].includes(location.pathname)
      ? await loadPublicShippingPolicy(context.queryClient)
      : null,
  }),
  head: ({ loaderData }) => ({
    meta: [
      {
        name: "ahrefs-site-verification",
        content: "ac4891b6746bc043b24406db5de48b78179c139abbc7e44dc9a0e6c998aded62",
      },
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#0b1120" },
      { title: "Cutiuța Magică — Cutiuțe muzicale din lemn" },
      {
        name: "description",
        content:
          "Cutiuțe muzicale din lemn cu manivelă, mecanism manual și melodii tematice, prezentate prin fotografiile produselor.",
      },
      { name: "google-site-verification", content: "qIm8mkNBA6rC0vDEbBupl5-0tB_p1GpgJnylo2aKYKo" },
      { name: "google-site-verification", content: "I2EUSXQN6RyLVGECPjtdXrhfF7-IMJ2unBAIrmfwxfw" },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "Cutiuța Magică" },
      { property: "og:locale", content: "ro_RO" },
      { property: "og:title", content: "Cutiuța Magică — cutiuțe muzicale cu poveste" },
      {
        property: "og:description",
        content:
          "Cutiuțe muzicale din lemn cu manivelă, melodii îndrăgite și daruri alese pentru amintiri care rămân.",
      },
      { property: "og:url", content: "https://cutiutamagica.eu/" },
      { property: "og:image", content: DEFAULT_SOCIAL_IMAGE },
      {
        property: "og:image:alt",
        content: "Cutiuțe muzicale din lemn într-un decor de poveste",
      },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Cutiuța Magică — cutiuțe muzicale cu poveste" },
      {
        name: "twitter:description",
        content:
          "Cutiuțe muzicale din lemn cu manivelă, melodii îndrăgite și daruri alese pentru amintiri care rămân.",
      },
      { name: "twitter:image", content: DEFAULT_SOCIAL_IMAGE },
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32.png" },
      { rel: "icon", type: "image/png", sizes: "16x16", href: "/favicon-16.png" },
      { rel: "shortcut icon", href: "/favicon.ico" },
      { rel: "icon", type: "image/png", sizes: "192x192", href: "/icon-192.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          ...storeOrganizationSchema(loaderData?.shippingPolicy ?? null),
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          "@id": "https://cutiutamagica.eu/#website",
          publisher: { "@id": "https://cutiutamagica.eu/#organization" },
          name: "Cutiuța Magică",
          url: "https://cutiutamagica.eu",
          inLanguage: ["ro-RO", "en"],
        }),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  const pathname = useRouterState({
    select: (state) => state.matches.at(-1)?.pathname ?? state.location.pathname,
  });
  const home = pathname === "/" || pathname === "/en";
  const href = storefrontStylesheet(pathname);
  const [initialHref] = useState(href);
  useLayoutEffect(() => activateStorefrontStylesheet(href), [href]);
  const english = isEnglishStore();
  return (
    <html lang={english ? "en" : "ro"} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: languageBootstrap }} />
        <noscript>
          <style>{".page-story-loader{display:none!important}"}</style>
        </noscript>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "let seen=false;try{seen=sessionStorage.getItem('cutiuta:cinematic-intro:v3')==='1'}catch{};if(seen||navigator.connection?.saveData||navigator.hardwareConcurrency<=2||navigator.deviceMemory<=2||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('story-intro-seen');else if(!new URLSearchParams(location.search).has('story-preview'))setTimeout(()=>document.documentElement.classList.add('story-intro-timeout'),700)",
          }}
        />
        {home && (
          <>
            <link
              rel="preload"
              as="image"
              type="image/avif"
              media={LANDING_HERO_MOBILE_MEDIA}
              href={LANDING_HERO_ARTWORK.mobileAvif}
              fetchPriority="high"
            />
            <link
              rel="preload"
              as="image"
              type="image/avif"
              media={`not all and ${LANDING_HERO_MOBILE_MEDIA}`}
              href={LANDING_HERO_ARTWORK.avif}
              fetchPriority="high"
            />
            {!english && (
              <link
                rel="preload"
                as="font"
                type="font/woff2"
                href={heroRomanianFont}
                crossOrigin="anonymous"
              />
            )}
            <link
              rel="preload"
              as="font"
              type="font/woff2"
              href={heroDisplayFont}
              crossOrigin="anonymous"
            />
            <link
              rel="preload"
              as="font"
              type="font/woff2"
              href={heroItalicFont}
              crossOrigin="anonymous"
            />
          </>
        )}
        <link rel="stylesheet" href={initialHref} data-storefront-route-style="" />
        {home && (
          <>
            <link
              id="home-chapter-styles"
              rel="stylesheet"
              media="print"
              href={homeDeferredCss}
              suppressHydrationWarning
              onLoad={(event) => {
                event.currentTarget.media = "all";
              }}
            />
            <script
              dangerouslySetInnerHTML={{
                __html:
                  "(()=>{const l=document.getElementById('home-chapter-styles');if(l){const apply=()=>{l.media='all'};l.addEventListener('load',apply,{once:true});if(l.sheet)apply()}})()",
              }}
            />
            <noscript>
              <link rel="stylesheet" href={homeDeferredCss} />
            </noscript>
          </>
        )}
        <HeadContent />
      </head>
      <body>
        {storeText(children)}
        <Scripts />
      </body>
    </html>
  );
}

function storefrontBackFallback(pathname: string) {
  if (isJournalPath(pathname))
    return {
      fallbackTo:
        pathname.includes("/jurnal/") || pathname.includes("/en/journal/") ? "/jurnal" : "/",
      fallbackLabel:
        pathname.includes("/jurnal/") || pathname.includes("/en/journal/")
          ? "Înapoi la jurnal"
          : "Înapoi acasă",
    };
  if (pathname === "/arhiva-colectiilor" || pathname === "/cadouri-din-strainatate")
    return { fallbackTo: "/produse", fallbackLabel: "Înapoi la cutiuțe" };
  if (pathname === "/comanda") return { fallbackTo: "/cos", fallbackLabel: "Înapoi la coș" };
  if (["/cos", "/personalizeaza", "/melodii"].includes(pathname) || isProductPath(pathname))
    return { fallbackTo: "/produse", fallbackLabel: "Înapoi la cutiuțe" };
  if (pathname === JOURNAL_ARCHIVE_STORY_PATH)
    return { fallbackTo: "/jurnal", fallbackLabel: "Înapoi la jurnal" };
  if (pathname.startsWith("/articole/"))
    return { fallbackTo: "/ghid-cadouri-personalizate", fallbackLabel: "Înapoi la ghiduri" };
  if (pathname.startsWith("/cadouri/") && pathname !== "/cadouri/")
    return { fallbackTo: "/cadouri", fallbackLabel: "Înapoi la idei de cadouri" };
  return { fallbackTo: "/", fallbackLabel: "Înapoi acasă" };
}

const RedirectNewsletter = lazy(() => import("@/components/site/NewsletterPreference"));
function AfterSignIn() {
  const [requested, setRequested] = useState(false);
  useEffect(() => {
    try {
      if (sessionStorage.getItem("cm:newsletter-invite") === "1") {
        sessionStorage.removeItem("cm:newsletter-invite");
        setRequested(true);
      }
    } catch {
      /* Optional preference. */
    }
  }, []);
  return requested ? (
    <Suspense fallback={null}>
      <RedirectNewsletter />
    </Suspense>
  ) : null;
}
function RootComponent() {
  const { pricing } = Route.useLoaderData();
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // Router input rewrites EN aliases to RO. Measurement uses the address shown
  // to the visitor, without campaign parameters or fragments.
  const publicPathname = useRouterState({
    select: (s) => s.location.publicHref.split(/[?#]/, 1)[0] || "/",
  });
  useEffect(
    () =>
      observeCartVisit(
        publicPathname,
        Boolean(productIdFromPathname(languagePair(publicPathname)?.ro ?? publicPathname)),
        sendCartVisit,
      ),
    [publicPathname],
  );
  useEffect(() => listenGoogleConsent(), [publicPathname]);
  const isChrome = !pathname.startsWith("/admin") && pathname !== "/auth";
  const english = isEnglishStore();
  const isJournalPage = isJournalPath(pathname);
  const backPath = languagePair(pathname)?.ro ?? pathname;
  const back = backPath === "/" ? undefined : storefrontBackFallback(backPath);
  const isAccountPage = isCustomerAccountPath(pathname);
  const showStoreWidgets = isChrome && !isAccountPage && !isJournalPage;
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <ShopProvider pricing={pricing}>
          <StorePreferencesProvider enabled={isChrome} forceRon={pathname === "/comanda"}>
            <OfflineSupport />
            {showStoreWidgets && <FloatingWidgetsVisibility pathname={pathname} />}
            {isChrome && isMeasuredStorefrontPath(publicPathname) && (
              <GrowthPageView pathname={publicPathname} />
            )}
            {isChrome && <StoreNavigationTracking />}
            {showStoreWidgets && <PageStoryLoader initialPath={pathname} />}
            {isChrome && (
              <a href="#continut-principal" className="skip-to-content">
                {storeText(english ? "Skip to content" : "Mergi la conținut")}
              </a>
            )}
            {isChrome && <Header back={back} />}
            {showStoreWidgets && <FloatingContacts />}
            {isChrome ? (
              <main id="continut-principal" tabIndex={-1} className="min-h-[60vh]">
                {!isAccountPage && pathname !== "/comanda" && pathname !== "/cos" && (
                  <AfterSignIn key={pathname} />
                )}
                <Outlet />
              </main>
            ) : (
              <Outlet />
            )}
            {isChrome && <Footer pathname={pathname} />}
            {showStoreWidgets && <ContextualMessages />}
            {showStoreWidgets && <SideScrollMagic />}
            {showStoreWidgets && ["full", "compact"].includes(floatingWidgetMode(pathname)) && (
              <FeatureBoundary
                name="Asistența online"
                fallback={
                  <a
                    href="mailto:contact@cutiutamagica.eu"
                    className="store-widget-trigger fixed bottom-5 right-5 z-40 rounded-xl border bg-background px-4 py-3 text-sm"
                  >
                    {storeText("Scrie-ne")}
                  </a>
                }
              >
                <VisibleChatWidget />
              </FeatureBoundary>
            )}
            {isChrome && !isAccountPage && <MetricoolTracker pathname={pathname} />}
            {isChrome && <CookieConsent english={english} />}
            {isChrome ? (
              <>
                <Toaster
                  position="top-center"
                  offset={76}
                  mobileOffset={68}
                  gap={7}
                  visibleToasts={1}
                  duration={2500}
                  style={
                    {
                      "--normal-bg": "oklch(0.21 0.035 40 / 0.58)",
                      "--normal-border": "oklch(0.74 0.14 78 / 0.38)",
                      "--normal-text": "oklch(0.96 0.02 80)",
                      "--border-radius": "13px",
                    } as React.CSSProperties
                  }
                  toastOptions={{
                    classNames: {
                      toast:
                        "!backdrop-blur-xl !shadow-[0_18px_44px_-18px_oklch(0.2_0.05_40/0.55),inset_0_1px_0_oklch(0.95_0.05_85/0.16)] !font-body",
                      title: "!font-display !text-[0.95rem] !tracking-tight",
                      description: "!text-xs !text-[oklch(0.96_0.02_80/0.72)]",
                      actionButton:
                        "!rounded-full !bg-[linear-gradient(135deg,oklch(0.92_0.09_85),oklch(0.78_0.14_62))] !text-[oklch(0.25_0.04_40)] !font-medium",
                      icon: "!text-[oklch(0.8_0.15_78)]",
                    },
                  }}
                />
              </>
            ) : (
              <Toaster position="top-center" richColors />
            )}
          </StorePreferencesProvider>
        </ShopProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}
