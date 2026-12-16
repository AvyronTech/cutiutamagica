import { PreferencesContext } from "./store-preferences-context";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import {
  defaultStorePreferences,
  readStorePreferences,
  type StorePreferences,
} from "@/lib/store-preferences";
const KEY = "cutiuta:store-preferences:v1";
export function StorePreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(defaultStorePreferences);
  const [ready, setReady] = useState(false);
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
  const update = useCallback((patch: Partial<StorePreferences>) => {
    setPreferences((current) => readStorePreferences({ ...current, ...patch }));
  }, []);
  return (
    <PreferencesContext.Provider
      value={{
        preferences,
        update,
        resetAccessibility: () => update({ text: 0, contrast: false, links: false }),
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}
