import appCss from "../styles.css?url";
import homeCss from "../styles-home.css?url";
import productCss from "../styles-product.css?url";
import { isProductPath } from "./product-url";

export function storefrontStylesheet(pathname: string) {
  if (pathname === "/" || pathname === "/en") return homeCss;
  return isProductPath(pathname) ? productCss : appCss;
}

const routeStyles = "link[data-storefront-route-style]";
const pending = new Map<string, { ready: Promise<void>; needed: boolean }>();

function findStylesheet(href: string) {
  const absolute = new URL(href, document.baseURI).href;
  return Array.from(document.querySelectorAll<HTMLLinkElement>(routeStyles)).find(
    (link) => link.href === absolute,
  );
}

/** Prepare the destination CSS while the outgoing page retains its stylesheet. */
export function prepareStorefrontStylesheet(
  pathname: string,
  preload = false,
): Promise<void> | undefined {
  if (typeof document === "undefined") return;
  const href = storefrontStylesheet(pathname);
  const waiting = pending.get(href);
  if (waiting) {
    waiting.needed ||= !preload;
    return waiting.ready;
  }
  const existing = findStylesheet(href);
  if (existing?.sheet) {
    if (!preload) existing.sheet.disabled = false;
    return;
  }

  const link = existing ?? document.createElement("link");
  link.rel = "stylesheet";
  link.dataset.storefrontRouteStyle = "";
  let resolve!: () => void;
  const entry = {
    ready: new Promise<void>((done) => {
      resolve = done;
    }),
    needed: !preload,
  };
  pending.set(href, entry);
  const finish = () => {
    link.removeEventListener("load", loaded);
    link.removeEventListener("error", failed);
    pending.delete(href);
    resolve();
  };
  const loaded = () => {
    if (link.sheet && !existing) {
      link.sheet.disabled =
        !entry.needed || storefrontStylesheet(window.location.pathname) !== href;
    }
    finish();
  };
  const failed = () => {
    if (!existing) link.remove();
    finish();
  };
  link.addEventListener("load", loaded, { once: true });
  link.addEventListener("error", failed, { once: true });
  if (!existing) {
    link.href = href;
    const anchor = document.querySelector(routeStyles);
    document.head.insertBefore(link, anchor?.nextSibling ?? null);
  }
  return entry.ready;
}

/** Retire the outgoing CSS after the route commits, before the next browser paint. */
export function activateStorefrontStylesheet(href: string) {
  const next = findStylesheet(href);
  if (!next?.sheet) {
    const retry = prepareStorefrontStylesheet(window.location.pathname);
    void retry?.then(() => {
      if (storefrontStylesheet(window.location.pathname) === href && findStylesheet(href)?.sheet) {
        activateStorefrontStylesheet(href);
      }
    });
    return;
  }
  // Changing a link's media attribute can refetch it in WebKit. CSSOM disabling retains it.
  next.sheet.disabled = false;
  document.querySelectorAll<HTMLLinkElement>(routeStyles).forEach((link) => {
    if (link !== next && link.sheet) link.sheet.disabled = true;
  });
}
