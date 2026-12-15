import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  cartSessionSnapshot,
  serverCartSessionSnapshot,
  subscribeCartSession,
  loadCartSession,
  pendingCartGift,
  flushCartSession,
  scheduleCartSession,
} from "./cart-session-client";
import type { CheckoutDraft } from "./cart-session-contracts";

/** Private fields stay in memory and the existing server cart, never URLs/localStorage. */
export function useCheckoutProgress(
  value: CheckoutDraft,
  restore: (draft: CheckoutDraft) => void,
  accountId?: string,
  enabled = true,
) {
  const session = useSyncExternalStore(
    subscribeCartSession,
    cartSessionSnapshot,
    serverCartSessionSnapshot,
  );
  const [ready, setReady] = useState(false),
    [unavailable, setUnavailable] = useState(false);
  const restoreRef = useRef(restore);
  restoreRef.current = restore;
  const previous = useRef<CheckoutDraft | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setReady(false);
    void flushCartSession()
      .catch(() => undefined)
      .then(() => loadCartSession(true))
      .then((data) => {
        if (!active) return;
        previous.current = data.checkout ?? {};
        const gift = pendingCartGift();
        if (gift) restoreRef.current({ ...data.checkout, gift });
        else if (data.checkout) restoreRef.current(data.checkout);
        setReady(true);
        setUnavailable(false);
      })
      .catch(() => {
        if (active) {
          previous.current = {};
          const gift = pendingCartGift();
          if (gift) restoreRef.current({ gift });
          setReady(true);
          setUnavailable(true);
        }
      });
    return () => {
      active = false;
    };
  }, [accountId, enabled]);
  const signature = JSON.stringify(value);
  useEffect(() => {
    if (!ready || !enabled) return;
    const before = previous.current ?? {},
      current = JSON.parse(signature) as CheckoutDraft;
    const patch: CheckoutDraft = {};
    for (const key of [
      "gift",
      "recoveryConsent",
      "language",
      "paymentMethod",
      "paymentProvider",
      "shippingOption",
      "shippingCourier",
      "easyboxLocker",
      "promotionCode",
    ] as const)
      if (
        JSON.stringify(before[key]) !== JSON.stringify(current[key]) &&
        current[key] !== undefined
      )
        Object.assign(patch, { [key]: current[key] });
    const customer: NonNullable<CheckoutDraft["customer"]> = {};
    for (const key of Object.keys(current.customer ?? {}) as Array<
      keyof NonNullable<CheckoutDraft["customer"]>
    >)
      if (before.customer?.[key] !== current.customer?.[key])
        Object.assign(customer, { [key]: current.customer?.[key] });
    if (Object.keys(customer).length) patch.customer = customer;
    previous.current = current;
    if (Object.keys(patch).length) scheduleCartSession({ checkout: patch });
  }, [ready, signature, enabled]);
  return {
    ready,
    unavailable: unavailable || session.saveUnavailable === true,
    expiresAt: session.expiresAt,
  };
}
