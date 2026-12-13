import { PreferencesContext } from "./store-preferences-context";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { validDisplayRate, type DisplayExchangeRate } from "@/lib/display-currency";
import { getDisplayExchangeRate } from "@/lib/display-currency.functions";

import {
  defaultStorePreferences,
  readStorePreferences,
  type StorePreferences,
} from "@/lib/store-preferences";
const KEY = "cutiuta:store-preferences:v1";
const RATE_KEY = "cutiuta:display-rate:v1";
export function StorePreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(defaultStorePreferences);
  const [ready, setReady] = useState(false);
  const [rate, setRate] = useState<DisplayExchangeRate | null>(null);
  const [rateState, setRateState] = useState<"idle" | "loading" | "ready" | "unavailable">("idle");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    try {
      setPreferences(readStorePreferences(JSON.parse(localStorage.getItem(KEY) ?? "null")));
    } catch {
      /* Optional preferences. */
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(preferences));
    } catch {
      /* Storage may be disabled. */
    }
    const root = document.documentElement;
    root.dataset.storeText = String(preferences.text);
    root.dataset.storeContrast = String(preferences.contrast);
    root.dataset.storeLinks = String(preferences.links);
  }, [preferences, ready]);
  useEffect(() => {
    if (!ready || preferences.currency !== "EUR") return;
    let active = true;
    try {
      const cached = JSON.parse(sessionStorage.getItem(RATE_KEY) ?? "null");
      if (
        cached &&
        typeof cached.fetched === "number" &&
        Date.now() >= cached.fetched &&
        Date.now() - cached.fetched < 3_600_000 &&
        validDisplayRate(cached.value)
      ) {
        setRate(cached.value);
        setRateState("ready");
        return;
      }
    } catch {
      /* Fetch when no usable public rate was cached. */
    }
    setRateState("loading");
    void getDisplayExchangeRate()
      .then((value) => {
        if (!active) return;
        if (!validDisplayRate(value)) {
          setRate(null);
          setRateState("unavailable");
          return;
        }
        setRate(value);
        setRateState("ready");
        try {
          sessionStorage.setItem(RATE_KEY, JSON.stringify({ value, fetched: Date.now() }));
        } catch {
          /* optional */
        }
      })
      .catch(() => {
        if (active) {
          setRate(null);
          setRateState("unavailable");
        }
      });
    return () => {
      active = false;
    };
  }, [preferences.currency, ready, retry]);
  useEffect(() => {
    if (preferences.currency !== "EUR") return;
    const refresh = () => {
      if (!document.hidden) setRetry((n) => n + 1);
    };
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    const timer = window.setInterval(refresh, 3_600_000);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.clearInterval(timer);
    };
  }, [preferences.currency]);
  const update = useCallback((patch: Partial<StorePreferences>) => {
    setPreferences((current) => readStorePreferences({ ...current, ...patch }));
    if (patch.currency === "EUR") setRetry((n) => n + 1);
  }, []);
  return (
    <PreferencesContext.Provider
      value={{
        preferences,
        update,
        resetAccessibility: () => update({ text: 0, contrast: false, links: false }),
        currency: preferences.currency === "EUR" && validDisplayRate(rate) ? "EUR" : "RON",
        rate,
        rateState,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}
