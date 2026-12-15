import { createContext, useContext } from "react";
import { isEnglishStore } from "@/i18n/storefront";
import { formatDisplayMoney } from "@/lib/display-currency";
import type { StorePreferences } from "@/lib/store-preferences";
export const PreferencesContext = createContext<{
  preferences: StorePreferences;
  update: (patch: Partial<StorePreferences>) => void;
  resetAccessibility: () => void;
} | null>(null);

export function useStorePreferences() {
  return useContext(PreferencesContext);
}
export function useDisplayMoney() {
  return (bani: number) => formatDisplayMoney(bani, "RON", null, isEnglishStore());
}
