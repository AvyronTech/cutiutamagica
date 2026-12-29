import { analyticsAllowed, subscribeConsent } from "./cookie-consent";
import { isMeasuredStorefrontPath } from "./storefront-navigation";
import type { CartVisit } from "./cart-session-contracts";

const storageKey = "cm_cart_visit_v1";
const timeout = 30 * 60_000;
// Only counters survive reload. A view is an entry, including repeat visits, not a unique URL.
export function visitClock() {
  let counts = { views: 0, productViews: 0, adds: 0, plays: 0 },
    elapsed = 0,
    since: number | null = null,
    hiddenAt: number | null = null;
  function stop(now: number) {
    if (since !== null) {
      elapsed += Math.max(0, now - since);
      since = null;
      hiddenAt = now;
    }
  }
  function show(now: number) {
    if (hiddenAt !== null && now - hiddenAt >= timeout) {
      counts = { views: 0, productViews: 0, adds: 0, plays: 0 };
      elapsed = 0;
    }
    since ??= now;
    hiddenAt = null;
  }
  return {
    stop,
    show,
    enter(now: number, product: boolean, visible: boolean) {
      stop(now);
      if (visible) show(now);
      counts.views++;
      if (product) counts.productViews++;
    },
    event(name: string) {
      if (name === "audio_play") counts.plays++;
      if (name === "add_to_cart") counts.adds++;
    },
    snapshot(now: number): CartVisit | null {
      const ms = elapsed + (since === null ? 0 : Math.max(0, now - since));
      return counts.views > 0
        ? {
            views: Math.min(counts.views, 86400),
            productViews: Math.min(counts.productViews, 86400),
            adds: Math.min(counts.adds, 86400),
            plays: Math.min(counts.plays, 86400),
            seconds: Math.min(86400, Math.floor(ms / 1000)),
          }
        : null;
    },
    restore(data: CartVisit) {
      counts = {
        views: data.views,
        productViews: data.productViews,
        adds: data.adds,
        plays: data.plays,
      };
      elapsed = data.seconds * 1000;
    },
  };
}
let clock = visitClock(),
  current: string | null = null,
  product = false,
  measuring = false;
export function forgetCartVisit() {
  clock = visitClock();
  measuring = false;
  current = null;
  try {
    window.sessionStorage.removeItem(storageKey);
  } catch {
    /* Optional storage. */
  }
}
export function cartVisitSummary() {
  return typeof window !== "undefined" && analyticsAllowed() && measuring
    ? clock.snapshot(performance.now())
    : null;
}
export function visitInteraction(name: string) {
  if (measuring && current && analyticsAllowed()) clock.event(name);
}
function store() {
  const snapshot = cartVisitSummary();
  if (snapshot)
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ ...snapshot, at: Date.now() }));
    } catch {
      /* Memory only. */
    }
  return snapshot;
}
export function observeCartVisit(
  path: string,
  isProduct: boolean,
  send: (snapshot: CartVisit | null) => void,
) {
  const publicPage = isMeasuredStorefrontPath(path);
  const update = () => {
    if (!analyticsAllowed()) {
      const was = measuring;
      forgetCartVisit();
      if (was) send(null);
      return;
    }
    if (!publicPage) {
      current = null;
      clock.stop(performance.now());
      store();
      return;
    }
    if (!measuring) {
      measuring = true;
      try {
        const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
        if (
          saved &&
          Date.now() - saved.at < timeout &&
          Date.now() >= saved.at &&
          ["views", "productViews", "adds", "plays", "seconds"].every(
            (k) => Number.isSafeInteger(saved[k]) && saved[k] >= 0 && saved[k] <= 86400,
          ) &&
          saved.productViews <= saved.views
        )
          clock.restore(saved);
      } catch {
        /* No counters from previous page. */
      }
    }
    if (current !== path) {
      current = path;
      product = isProduct;
      clock.enter(performance.now(), product, !document.hidden);
    } else if (!document.hidden) {
      const now = performance.now();
      clock.show(now);
      if (!clock.snapshot(now)) clock.enter(now, product, true);
    }
  };
  const hide = () => {
    if (!measuring || !publicPage) return;
    clock.stop(performance.now());
    const snapshot = store();
    if (snapshot) send(snapshot);
  };
  const visibility = () => {
    if (document.hidden) hide();
    else update();
  };
  update();
  const unsub = subscribeConsent(update);
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("pageshow", update);
  return () => {
    unsub();
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("pageshow", update);
    clock.stop(performance.now());
    store();
  };
}
