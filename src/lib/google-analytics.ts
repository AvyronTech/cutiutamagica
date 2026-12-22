import { isCustomerAccountPath, languagePair } from "./store-languages";
import { analyticsAllowed, subscribeConsent } from "./cookie-consent";
import type { WebsiteOrderPublicResult } from "./order-contracts";

const measurementId = "G-SPE00VWPQ7";
const site = "https://cutiutamagica.eu";
const publicPath =
  /^\/(?:produse|articole\/[a-z0-9-]+|jurnal(?:\/[a-z0-9-]+)?|en\/journal(?:\/[a-z0-9-]+)?|cadouri(?:\/[a-z0-9-]+)?|produs-cutiuta-muzicala-[a-z0-9-]+|personalizeaza|ghid-cadouri-personalizate|despre-cutiuta|despre-noi|livrare|retur|retragere|magic-rewards|cos|comanda)?$/;
let frame: HTMLIFrameElement | undefined;
let pending: unknown[][] = [];
let ready = false;
let lastPage = "";
let lastReferrer = "";
type TagWindow = Window & { dataLayer: unknown[] };

function enabled() {
  return (
    typeof window !== "undefined" &&
    window.location.origin === site &&
    !isCustomerAccountPath(location.pathname) &&
    analyticsAllowed() &&
    (publicPath.test(location.pathname) ||
      Boolean(languagePair(location.pathname)) ||
      ["/politica-de-confidentialitate", "/termeni-de-utilizare"].includes(location.pathname))
  );
}

function release() {
  if (frame?.contentWindow) Reflect.set(frame.contentWindow, "ga-disable-" + measurementId, true);
  frame?.remove();
  frame = undefined;
  pending = [];
  ready = false;
  lastPage = "";
  lastReferrer = "";
}

// The tag processes Google's documented gtag arguments format, including commands queued before download.
function command(...parameters: unknown[]) {
  if (!ready) {
    pending.push(parameters);
    return;
  }
  // eslint-disable-next-line prefer-rest-params
  (frame?.contentWindow as TagWindow | null)?.dataLayer?.push(arguments);
}

// Campaign IDs are controlled by the documented marketing convention. Unregistered
// identifiers never leave the storefront, even if they look like safe slugs.
const approvedCampaigns = new Set(["halloween_2026", "cadouri_dec2026"]);
function socialCampaign(search: string) {
  const query = new URLSearchParams(search);
  const single = (key: string) => {
    const values = query.getAll(key);
    return values.length === 1 ? values[0] : "";
  };
  const source = single("utm_source");
  const medium = single("utm_medium");
  const campaign = single("utm_campaign");
  if (
    !["facebook", "instagram"].includes(source) ||
    !["organic_social", "story", "reel"].includes(medium)
  )
    return null;
  return {
    campaign_source: source,
    campaign_medium: "organic_social",
    ...(approvedCampaigns.has(campaign) ? { campaign_name: campaign } : {}),
  };
}

function initialize() {
  if (frame) return;
  // Isolate enhanced measurement from customer forms, personal photos and SPA URLs.
  frame = document.createElement("iframe");
  frame.hidden = true;
  frame.title = "Măsurare statistică";
  frame.referrerPolicy = "no-referrer";
  frame.src = "/statistici-cm.html";
  const created = frame;
  created.onload = () => {
    if (created !== frame || !enabled() || !created.contentWindow) return;
    const target = created.contentWindow as TagWindow;
    target.dataLayer = [];
    ready = true;
    const queued = pending;
    pending = [];
    for (const parameters of queued) command(...parameters);
    const script = target.document.createElement("script");
    script.async = true;
    script.referrerPolicy = "no-referrer";
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + measurementId;
    target.document.head.appendChild(script);
  };
  document.body.appendChild(created);
  command("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  // Disable the automatic iframe page view before loading stream-level configuration.
  command("set", "send_page_view", false);
  command("js", new Date());
  // Only the consented entry page sets campaign data; subsequent SPA events retain it.
  const campaign = socialCampaign(location.search);
  if (campaign) command("set", campaign);
  command("config", measurementId, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_domain: "cutiutamagica.eu",
    page_location: site + location.pathname,
    page_referrer: "",
  });
}

export function googlePageView() {
  if (!enabled()) {
    release();
    return;
  }
  const path = location.pathname;
  if (lastPage === path) return;
  try {
    initialize();
  } catch {
    release();
    return;
  }
  let ref = lastPage ? site + lastPage : "";
  if (!ref && document.referrer) {
    try {
      ref = new URL(document.referrer).origin;
    } catch {
      /* Optional attribution. */
    }
  }
  lastPage = path;
  lastReferrer = ref;
  command("event", "page_view", {
    page_location: site + path,
    page_title: document.title,
    page_referrer: ref,
    send_to: measurementId,
  });
}

export function listenGoogleConsent() {
  googlePageView();
  const stop = subscribeConsent(googlePageView);
  const click = (event: MouseEvent) => {
    if (!enabled() || !(event.target instanceof Element)) return;
    const anchor =
      event.target.closest("a[href]") ?? event.target.closest("button[data-growth-target]");
    if (!anchor || anchor.closest(".product-share")) return;
    const href = anchor.getAttribute("href") ?? anchor.getAttribute("data-growth-target") ?? "";
    let target: URL;
    try {
      target = new URL(href, site);
    } catch {
      return;
    }
    const placement = anchor.closest("footer")
      ? "footer"
      : anchor.closest("header,nav")
        ? "navigation"
        : "content";
    if (
      target.origin === site &&
      !isCustomerAccountPath(target.pathname) &&
      (publicPath.test(target.pathname) || languagePair(target.pathname)) &&
      target.pathname !== "/comanda" &&
      target.pathname !== location.pathname
    )
      googleShopEvent("navigation_click", { destination: target.pathname, placement });
    else if (
      href.startsWith("tel:+40734605742") ||
      href.startsWith("mailto:contact@cutiutamagica.eu") ||
      ["wa.me", "api.whatsapp.com"].includes(target.hostname)
    )
      googleShopEvent("contact_click", {
        method:
          target.protocol === "tel:"
            ? "phone"
            : target.protocol === "mailto:"
              ? "email"
              : "whatsapp",
        placement,
      });
  };
  document.addEventListener("click", click, { capture: true });
  return () => {
    stop();
    document.removeEventListener("click", click, { capture: true });
  };
}

export function googleShopEvent(
  name:
    | "personalization_start"
    | "audio_play"
    | "add_to_cart"
    | "begin_checkout"
    | "purchase"
    | "view_item"
    | "view_cart"
    | "share_panel_open"
    | "share_intent"
    | "share"
    | "share_cancel"
    | "share_error"
    | "copy_link"
    | "navigation_click"
    | "contact_click"
    | "extra_magic_select"
    | "gift_mode_select"
    | "magic_vote",
  fields: Record<string, unknown>,
) {
  if (!enabled()) return;
  googlePageView();
  command("event", name, {
    ...fields,
    send_to: measurementId,
    page_location: site + location.pathname,
    page_referrer: lastReferrer,
  });
}

export function googlePurchase(
  order: WebsiteOrderPublicResult,
  items: { id: string; qty: number }[],
) {
  // The analytics transaction identifier is the order UUID, never its access token.
  googleShopEvent("purchase", {
    transaction_id: order.orderId,
    currency: order.currency,
    value: Math.round((order.subtotal - order.discount) * 100) / 100,
    shipping: order.shipping,
    // Older pending payment sessions lack the immutable price snapshot.
    items:
      order.analyticsItems ??
      items.map((item) => ({
        item_id: item.id.startsWith("studio-") ? "personalizat" : item.id,
        quantity: item.qty,
      })),
  });
}
