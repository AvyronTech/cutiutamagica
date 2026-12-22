import { PreferencesContext } from "./store-preferences-context";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  validDisplayRate,
  type DisplayCurrency,
  type DisplayExchangeRate,
} from "@/lib/display-currency";
import {
  getDefaultDisplayCurrency,
  getDisplayExchangeRate,
} from "@/lib/display-currency.functions";
import {
  defaultStorePreferences,
  readStorePreferences,
  type StorePreferences,
} from "@/lib/store-preferences";
const KEY = "cutiuta:store-preferences:v1";
const RATE_KEY = "cutiuta:display-rate:v1";
const RATE_TTL = 3_600_000;

export function StorePreferencesProvider({
  children,
  enabled = true,
  forceRon = false,
}: {
  children: ReactNode;
  enabled?: boolean;
  forceRon?: boolean;
}) {
  const [preferences, setPreferences] = useState(defaultStorePreferences);
  const [ready, setReady] = useState(false);
  const [defaultCurrency, setDefaultCurrency] = useState<DisplayCurrency>("RON");
  const [rate, setRate] = useState<DisplayExchangeRate | null>(null);
  const [rateState, setRateState] = useState<"idle" | "loading" | "ready" | "unavailable">("idle");
  const [retry, setRetry] = useState(0);
  const selectedCurrency = preferences.currency ?? defaultCurrency;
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
    if (!enabled || !ready || preferences.currency !== null) return;
    let active = true;
    void getDefaultDisplayCurrency()
      .then((value) => {
        if (active) setDefaultCurrency(value === "EUR" ? "EUR" : "RON");
      })
      .catch(() => {
        if (active) setDefaultCurrency("RON");
      });
    return () => {
      active = false;
    };
  }, [enabled, ready, preferences.currency]);
  useEffect(() => {
    if (!enabled || !ready || selectedCurrency !== "EUR") return;
    let active = true;
    let lastValid: DisplayExchangeRate | null = null;
    try {
      const cached = JSON.parse(sessionStorage.getItem(RATE_KEY) ?? "null");
      if (cached && validDisplayRate(cached.value)) {
        lastValid = cached.value;
        setRate(lastValid);
        if (
          typeof cached.fetched === "number" &&
          Date.now() >= cached.fetched &&
          Date.now() - cached.fetched < RATE_TTL
        ) {
          setRateState("ready");
          return;
        }
      }
    } catch {
      /* Fetch when no usable public rate was cached. */
    }
    setRateState("loading");
    const fallback = () => {
      if (!active) return;
      setRate((current) =>
        validDisplayRate(current) ? current : validDisplayRate(lastValid) ? lastValid : null,
      );
      setRateState("unavailable");
    };
    void getDisplayExchangeRate()
      .then((value) => {
        if (!active) return;
        if (!validDisplayRate(value)) {
          fallback();
          return;
        }
        setRate(value);
        setRateState("ready");
        try {
          sessionStorage.setItem(RATE_KEY, JSON.stringify({ value, fetched: Date.now() }));
        } catch {
          /* Optional public rate cache. */
        }
      })
      .catch(fallback);
    return () => {
      active = false;
    };
  }, [enabled, ready, selectedCurrency, retry]);
  useEffect(() => {
    if (!enabled || selectedCurrency !== "EUR") return;
    const refresh = () => {
      if (!document.hidden) setRetry((n) => n + 1);
    };
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    const timer = window.setInterval(refresh, RATE_TTL);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.clearInterval(timer);
    };
  }, [enabled, selectedCurrency]);
  const update = useCallback((patch: Partial<StorePreferences>) => {
    setPreferences((current) => readStorePreferences({ ...current, ...patch }));
    if (patch.currency === "EUR") setRetry((n) => n + 1);
  }, []);
  const validRate = validDisplayRate(rate) ? rate : null;
  return (
    <PreferencesContext.Provider
      value={{
        preferences,
        update,
        resetAccessibility: () => update({ text: 0, contrast: false, links: false }),
        selectedCurrency,
        currency: enabled && !forceRon && selectedCurrency === "EUR" && validRate ? "EUR" : "RON",
        rate: validRate,
        rateState,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}
