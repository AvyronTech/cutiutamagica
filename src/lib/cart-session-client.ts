import { cartVisitSummary, forgetCartVisit } from "./cart-visit";
import type { CartVisit } from "./cart-session-contracts";
import type { CartSessionSnapshot, CheckoutDraft, SessionCartItem } from "./cart-session-contracts";
type ClientSnapshot = CartSessionSnapshot & { saveUnavailable?: boolean };
const initial: ClientSnapshot = {
  checkout: null,
  cart: [],
  revision: 0,
  accountId: null,
  expiresAt: null,
};
let snapshot: ClientSnapshot = initial;
let loading: Promise<CartSessionSnapshot> | null = null;
let loaded = false;
let saving: Promise<void> | null = null;
let savingGift: CheckoutDraft["gift"];
let paused = false;
let generation = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let pending: { cart?: SessionCartItem[]; checkout?: CheckoutDraft } = {};
let clientId = "";
let sequence = 0;
const listeners = new Set<() => void>();
export const subscribeCartSession = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
export const cartSessionSnapshot = () => snapshot;
export const pendingCartGift = () => pending.checkout?.gift ?? savingGift;
export const serverCartSessionSnapshot = () => initial;
function publish(next: CartSessionSnapshot & { saveUnavailable?: boolean }) {
  snapshot = next;
  for (const listener of listeners) listener();
}
export function clearPrivateCommerceMemory() {
  forgetCartVisit();
  generation++;
  loaded = false;
  loading = null;
  pending = {};
  savingGift = undefined;
  clearTimeout(timer);
  publish(initial);
}
export function loadCartSession(force = false) {
  if (loaded && !force) return Promise.resolve(snapshot);
  if (loading) return loading;
  const version = generation;
  loading = fetch("/api/v1/cart/session", { credentials: "same-origin", cache: "no-store" })
    .then(async (response) => {
      if (!response.ok) throw Error("Session unavailable");
      const data = ((await response.json()) as { data: CartSessionSnapshot }).data;
      if (version !== generation || paused) return initial;
      loaded = true;
      publish(data);
      return data;
    })
    .finally(() => {
      loading = null;
    });
  return loading;
}
export function resumeCartProgress() {
  paused = false;
}
export function completeCartProgress() {
  paused = true;
  clearPrivateCommerceMemory();
}
export function scheduleCartSession(patch: { cart?: SessionCartItem[]; checkout?: CheckoutDraft }) {
  if (paused) return;
  pending = {
    ...pending,
    ...patch,
    ...(patch.checkout
      ? {
          checkout: {
            ...pending.checkout,
            ...patch.checkout,
            ...(pending.checkout?.customer || patch.checkout.customer
              ? { customer: { ...pending.checkout?.customer, ...patch.checkout.customer } }
              : {}),
          },
        }
      : {}),
  };
  clearTimeout(timer);
  timer = setTimeout(() => {
    void flushCartSession().catch(() => {});
  }, 1600);
}
export async function flushCartSession(keepalive = false): Promise<void> {
  clearTimeout(timer);
  if (paused) return;
  if (saving) {
    await saving;
    return flushCartSession();
  }
  if (!Object.keys(pending).length) return;
  if (!loaded && !keepalive) await loadCartSession();
  if (paused) return;
  if (!clientId) clientId = crypto.randomUUID();
  const patch = pending,
    version = generation;
  pending = {};
  const requestSequence = ++sequence;
  const operation = (async () => {
    try {
      const visit = cartVisitSummary();
      const body = JSON.stringify({
        clientId,
        sequence: requestSequence,
        ...patch,
        ...(visit ? { visit } : {}),
      });
      const response = await fetch("/api/v1/cart/session", {
        method: "PUT",
        credentials: "same-origin",
        keepalive: new TextEncoder().encode(body).length < 60_000,
        signal: keepalive ? undefined : AbortSignal.timeout(8000),
        headers: { "content-type": "application/json" },
        body,
      });
      if (!response.ok) throw Error("Save unavailable");
      const data = ((await response.json()) as { data: CartSessionSnapshot }).data;
      if (version !== generation || paused) return;
      if (data.revision >= snapshot.revision) publish(data);
      // Withdrawal may have happened while the first cart save was in flight.
      if (visit && !cartVisitSummary()) sendCartVisit(null);
      try {
        localStorage.setItem("cm_cart_session_present", "1");
      } catch {
        /* non-private hint */
      }
    } catch (error) {
      if (version === generation && !paused) {
        publish({ ...snapshot, saveUnavailable: true });
        pending = {
          ...patch,
          ...pending,
          ...(patch.checkout || pending.checkout
            ? {
                checkout: {
                  ...patch.checkout,
                  ...pending.checkout,
                  customer: { ...patch.checkout?.customer, ...pending.checkout?.customer },
                },
              }
            : {}),
        };
      }
      throw error;
    }
  })();
  savingGift = patch.checkout?.gift;
  saving = operation;
  try {
    await operation;
  } finally {
    if (saving === operation) {
      saving = null;
      savingGift = undefined;
    }
  }
}
if (typeof window !== "undefined") {
  const flush = () => {
    if (document.visibilityState === "hidden") void flushCartSession(true).catch(() => {});
  };
  document.addEventListener("visibilitychange", flush);
  window.addEventListener("pagehide", () => {
    void flushCartSession(true).catch(() => {});
  });
  window.addEventListener("cutiuta:customer-session-cleared", () => {
    paused = false;
    clearPrivateCommerceMemory();
  });
}

// A hidden tab must not postpone abandonment or change commercial progress.
export function sendCartVisit(visit: CartVisit | null) {
  if (paused || !snapshot.cart.length || !snapshot.revision) return;
  void fetch("/api/v1/cart/session?visit=1", {
    method: "PUT",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    keepalive: true,
    body: JSON.stringify({ visit, revision: snapshot.revision }),
  }).catch(() => {});
}
