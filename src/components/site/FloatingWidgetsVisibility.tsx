import { useEffect } from "react";
import { floatingWidgetMode, floatingWidgetsVisible, isStoreHome } from "@/lib/floating-widgets";

/** Shared visibility: footer observer and a cached, layout-free landing threshold. */
export function FloatingWidgetsVisibility({ pathname }: { pathname: string }) {
  useEffect(() => {
    const body = document.body;
    const mode = floatingWidgetMode(pathname);
    const home = isStoreHome(pathname);
    const productRoute = /^\/(?:produs-cutiuta-muzicala-|en\/music-box\/)/.test(pathname);
    let product = productRoute && matchMedia("(max-width: 767px)").matches;
    let gated = home || product;
    const boundary = () => (product ? innerHeight : innerHeight / 2);
    let chapterReached = !gated;
    let heroCartAdded = false;
    let footerVisible = false;
    let marker: Element | null = null;
    let footer: Element | null = null;
    let chapterY = Infinity;
    let scrollFrame = 0;
    let active = true;
    let footerObserver: IntersectionObserver | undefined;
    let pending: MutationObserver | undefined;
    let frame = 0;
    body.dataset.storeWidgetMode = mode;

    const publish = () => {
      const visible = floatingWidgetsVisible({
        mode,
        home: gated,
        chapterReached,
        heroCartAdded,
        footerVisible,
      });
      body.dataset.storeWidgets = visible ? "visible" : "hidden";
      body.dataset.storeFooterVisible = String(footerVisible);
      if (!visible && document.activeElement?.closest(".store-widget-trigger")) {
        document.getElementById("continut-principal")?.focus({ preventScroll: true });
      }
    };
    const measure = () => {
      if (marker) {
        chapterY = marker.getBoundingClientRect().top + scrollY;
        chapterReached = scrollY + boundary() >= chapterY;
      }
      if (footer) {
        const bounds = footer.getBoundingClientRect();
        footerVisible = bounds.top <= innerHeight + 24 && bounds.bottom > 0;
      }
      publish();
    };
    const connect = () => {
      product = productRoute && matchMedia("(max-width: 767px)").matches;
      gated = home || product;
      if (!gated) chapterReached = true;
      footerObserver?.disconnect();
      marker = home
        ? document.querySelector("#povesti .scene-eyebrow")
        : product
          ? document.querySelector(".product-detail-audio")
          : null;
      footer = document.querySelector(".magic-footer");
      measure();
      if (typeof IntersectionObserver !== "undefined") {
        if (footer) {
          footerObserver = new IntersectionObserver(
            ([entry]) => {
              footerVisible = entry.isIntersecting;
              publish();
            },
            { rootMargin: "0px 0px 24px 0px" },
          );
          footerObserver.observe(footer);
        }
      }
      if ((!gated || marker) && footer) pending?.disconnect();
    };
    const schedule = () => {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          connect();
        });
    };
    const revealFromHero = () => {
      if (!home) return;
      heroCartAdded = true;
      publish();
    };
    publish();
    connect();
    if ((gated && !marker) || !footer) {
      pending = new MutationObserver(connect);
      pending.observe(document.getElementById("continut-principal") ?? body, {
        childList: true,
        subtree: true,
      });
    }
    window.addEventListener("resize", schedule);
    window.addEventListener("pageshow", schedule);
    window.addEventListener("cutiuta:hero-cart-added", revealFromHero);
    // IntersectionObserver can miss distant jumps in WebKit. Compare only a
    // cached coordinate on landing scrolls; no DOM reads or React updates.
    const onScroll = () => {
      if (!scrollFrame)
        scrollFrame = requestAnimationFrame(() => {
          scrollFrame = 0;
          if (typeof IntersectionObserver === "undefined") {
            measure();
            return;
          }
          if (!gated) return;
          const reached = scrollY + boundary() >= chapterY;
          if (reached !== chapterReached) {
            chapterReached = reached;
            publish();
          }
        });
    };
    if (home || productRoute || typeof IntersectionObserver === "undefined")
      window.addEventListener("scroll", onScroll, { passive: true });
    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : undefined;
    const main = document.getElementById("continut-principal");
    if (main) resizeObserver?.observe(main);
    void document.fonts.ready.then(() => {
      if (active) schedule();
    });
    return () => {
      active = false;
      footerObserver?.disconnect();
      resizeObserver?.disconnect();
      pending?.disconnect();
      if (frame) cancelAnimationFrame(frame);
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pageshow", schedule);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("cutiuta:hero-cart-added", revealFromHero);
      delete body.dataset.storeWidgets;
      delete body.dataset.storeWidgetMode;
      delete body.dataset.storeFooterVisible;
    };
  }, [pathname]);
  return null;
}
