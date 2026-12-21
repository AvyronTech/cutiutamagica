import { isEnglishStore } from "@/i18n/storefront";
import type { Lang } from "../taxonomy";

export function useMagicLang() {
  const english = isEnglishStore();
  const lang: Lang = english ? "en" : "ro";
  return { lang, english, tr: (ro: string, en: string) => (english ? en : ro) };
}
