import { googleShopEvent } from "./google-analytics";
import { analyticsAllowed } from "./cookie-consent";
import type { CommerceAnalyticsItem } from "./order-contracts";

export const GROWTH_EVENT_NAMES = [
  "page_view",
  "navigation_click",
  "product_view",
  "gift_finder_started",
  "gift_finder_completed",
  "audio_play",
  "audio_75",
  "landing_music_start",
  "landing_music_listen",
  "gallery_open",
  "personalization_start",
  "add_to_cart",
  "gift_wrap_added",
  "checkout_start",
  "checkout_abandon",
  "purchase",
  "review_submitted",
  "waitlist_joined",
] as const;

export type GrowthEventName = (typeof GROWTH_EVENT_NAMES)[number];
type PropertyValue = string | number | boolean;
type GrowthEventOptions = {
  productSlug?: string;
  analyticsItems?: CommerceAnalyticsItem[];
  value?: number;
  quantity?: number;
  properties?: Record<string, PropertyValue>;
  once?: string;
  beacon?: boolean;
  landingPath?: "/" | "/en";
};

const SESSION_KEY = "cm_growth_session_v1";
const ONCE_PREFIX = "cm_growth_once:";

function sessionId(): string {
  try {
    const existing = sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const created = crypto.randomUUID();
    sessionStorage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    return crypto.randomUUID();
  }
}

export function trackGrowthEvent(name: GrowthEventName, options: GrowthEventOptions = {}): void {
  if (
    typeof window === "undefined" ||
    !analyticsAllowed() ||
    window.location.pathname.startsWith("/dar/") ||
    window.location.pathname.startsWith("/urmareste-comanda/")
  )
    return;
  if (options.once) {
    try {
      const key = `${ONCE_PREFIX}${options.once}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* Telemetry remains best-effort when storage is restricted. */
    }
  }
  if (name === "personalization_start" || name === "audio_play") googleShopEvent(name, {});
  if (name === "add_to_cart" || name === "product_view" || name === "checkout_start") {
    const item = options.productSlug?.startsWith("studio-") ? "personalizat" : options.productSlug;
    const value = options.analyticsItems
      ? Math.round(
          options.analyticsItems.reduce((sum, line) => sum + line.price * line.quantity, 0) * 100,
        ) / 100
      : options.value;
    googleShopEvent(
      name === "product_view" ? "view_item" : name === "checkout_start" ? "begin_checkout" : name,
      {
        currency: "RON",
        ...(typeof value === "number" ? { value } : {}),
        ...(options.analyticsItems
          ? { items: options.analyticsItems }
          : item
            ? { items: [{ item_id: item, quantity: options.quantity ?? 1 }] }
            : {}),
      },
    );
  }
  const payload = JSON.stringify({
    name,
    sessionId: sessionId(),
    productSlug: options.productSlug,
    path: options.landingPath ?? window.location.pathname,
    value: options.value,
    quantity: options.quantity,
    properties: options.properties,
  });
  if (options.beacon && navigator.sendBeacon) {
    navigator.sendBeacon(
      "/api/v1/growth/events",
      new Blob([payload], { type: "application/json" }),
    );
    return;
  }
  void fetch("/api/v1/growth/events", {
    method: "POST",
    credentials: "same-origin",
    keepalive: true,
    headers: { "content-type": "application/json" },
    body: payload,
  }).catch(() => undefined);
}
