import { useEffect } from "react";
import { floatingWidgetMode, floatingWidgetsVisible, isStoreHome } from "@/lib/floating-widgets";

/** One pair of observers for the entire stack; no scroll work in modern browsers. */
export function FloatingWidgetsVisibility({ pathname }: { pathname: string }) {
  useEffect(() => {
    const body = document.body;
    const mode = floatingWidgetMode(pathname);
    const home = isStoreHome(pathname);
    let chapterReached = !home;
    let heroCartAdded = false;
    let footerVisible = false;
    let marker: Element | null = null;
    let footer: Element | null = null;
    let chapterObserver: IntersectionObserver | undefined;
    let footerObserver: IntersectionObserver | undefined;
    let pending: MutationObserver | undefined;
    let frame = 0;
    body.dataset.storeWidgetMode = mode;

    const publish = () => {
      const visible = floatingWidgetsVisible({
        mode,
        home,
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
      if (marker) chapterReached = marker.getBoundingClientRect().top <= innerHeight / 2;
      if (footer) {
        const bounds = footer.getBoundingClientRect();
        footerVisible = bounds.top <= innerHeight + 24 && bounds.bottom > 0;
      }
      publish();
    };
    const connect = () => {
      chapterObserver?.disconnect();
      footerObserver?.disconnect();
      marker = home ? document.querySelector("#povesti .scene-eyebrow") : null;
      footer = document.querySelector(".magic-footer");
      measure();
      if (typeof IntersectionObserver !== "undefined") {
        if (marker) {
          chapterObserver = new IntersectionObserver(
            ([entry]) => {
              chapterReached = entry.boundingClientRect.top <= innerHeight / 2;
              publish();
            },
            // Keep the marker intersecting after it passes above the viewport.
            // Otherwise a direct jump from chapter 03 back to hero can leave
            // both old/new positions non-intersecting, with no callback.
            {
              rootMargin: `${document.documentElement.scrollHeight}px 0px -${Math.round(innerHeight / 2)}px 0px`,
            },
          );
          chapterObserver.observe(marker);
        }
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
      if ((!home || marker) && footer) pending?.disconnect();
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
    if ((home && !marker) || !footer) {
      pending = new MutationObserver(connect);
      pending.observe(document.getElementById("continut-principal") ?? body, {
        childList: true,
        subtree: true,
      });
    }
    window.addEventListener("resize", schedule);
    window.addEventListener("pageshow", schedule);
    window.addEventListener("cutiuta:hero-cart-added", revealFromHero);
    // A bounded fallback for older browsers: one measurement per animation frame.
    const fallbackScroll = () => {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          measure();
        });
    };
    if (typeof IntersectionObserver === "undefined")
      window.addEventListener("scroll", fallbackScroll, { passive: true });
    return () => {
      chapterObserver?.disconnect();
      footerObserver?.disconnect();
      pending?.disconnect();
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pageshow", schedule);
      window.removeEventListener("scroll", fallbackScroll);
      window.removeEventListener("cutiuta:hero-cart-added", revealFromHero);
      delete body.dataset.storeWidgets;
      delete body.dataset.storeWidgetMode;
      delete body.dataset.storeFooterVisible;
    };
  }, [pathname]);
  return null;
}
