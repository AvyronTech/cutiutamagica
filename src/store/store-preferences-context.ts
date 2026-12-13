import { createContext, useContext } from "react";
import { isEnglishStore } from "@/i18n/storefront";
import { formatDisplayMoney, type DisplayExchangeRate } from "@/lib/display-currency";
import type { StorePreferences } from "@/lib/store-preferences";
export const PreferencesContext = createContext<{
  preferences: StorePreferences;
  update: (patch: Partial<StorePreferences>) => void;
  resetAccessibility: () => void;
  currency: "RON" | "EUR";
  rate: DisplayExchangeRate | null;
  rateState: "idle" | "loading" | "ready" | "unavailable";
} | null>(null);

export function useStorePreferences() {
  return useContext(PreferencesContext);
}
export function useDisplayMoney() {
  const context = useStorePreferences();
  return (bani: number) =>
    formatDisplayMoney(bani, context?.currency ?? "RON", context?.rate ?? null, isEnglishStore());
}
