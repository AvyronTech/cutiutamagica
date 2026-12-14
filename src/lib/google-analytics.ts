import { languagePair } from "./store-languages";
import { analyticsAllowed, subscribeConsent } from "./cookie-consent";

const measurementId = "G-SPE00VWPQ7";
const site = "https://cutiutamagica.eu";
const publicPath =
  /^\/(?:produse|cadouri(?:\/[a-z0-9-]+)?|produs-cutiuta-muzicala-[a-z0-9-]+|personalizeaza|ghid-cadouri-personalizate|despre-cutiuta|despre-noi|livrare|retur|retragere|magic-rewards|comanda)?$/;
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
  return subscribeConsent(googlePageView);
}

export function googleShopEvent(
  name:
    | "personalization_start"
    | "audio_play"
    | "add_to_cart"
    | "begin_checkout"
    | "purchase"
    | "view_item"
    | "view_cart",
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
