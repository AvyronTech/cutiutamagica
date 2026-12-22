import { createContext, useContext } from "react";
import { isEnglishStore } from "@/i18n/storefront";
import {
  formatDisplayMoney,
  type DisplayCurrency,
  type DisplayExchangeRate,
} from "@/lib/display-currency";
import type { StorePreferences } from "@/lib/store-preferences";
export const PreferencesContext = createContext<{
  preferences: StorePreferences;
  update: (patch: Partial<StorePreferences>) => void;
  resetAccessibility: () => void;
  selectedCurrency: DisplayCurrency;
  currency: DisplayCurrency;
  rate: DisplayExchangeRate | null;
  rateState: "idle" | "loading" | "ready" | "unavailable";
} | null>(null);

export function useStorePreferences() {
  return useContext(PreferencesContext);
}
export function useDisplayMoney() {
  const display = useStorePreferences();
  const english = isEnglishStore();
  return (bani: number) =>
    formatDisplayMoney(bani, display?.currency ?? "RON", display?.rate ?? null, english);
}
