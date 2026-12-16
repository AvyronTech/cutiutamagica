import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { languagePair } from "@/lib/store-languages";

const englishRequests = new WeakMap<Request, boolean>();
function englishStoreRequest(): boolean | undefined {
  // Metadata can also be generated offline, without an HTTP request.
  try {
    const request = getRequest();
    const cached = englishRequests.get(request);
    if (cached !== undefined) return cached;
    const english = /^\/en(?:\/|$)/.test(new URL(request.url).pathname);
    englishRequests.set(request, english);
    return english;
  } catch {
    return undefined;
  }
}

const readEnglishStore = createIsomorphicFn()
  .server(() => englishStoreRequest() ?? false)
  .client(() => /^\/en(?:\/|$)/.test(window.location.pathname));

export function isEnglishStore() {
  return readEnglishStore();
}

let messages: Readonly<Record<string, string>> | undefined;
async function ensureStoreMessages() {
  if (!messages) messages = (await import("./en.json")).default;
}
// Offline rendering can lack request context. Keep the dictionary available there.
export const loadStoreMessages = createIsomorphicFn()
  .server(async () => {
    if (englishStoreRequest() !== false) await ensureStoreMessages();
  })
  .client(async () => {
    if (isEnglishStore()) await ensureStoreMessages();
  });

/** Only display copy is translated. Form values, SKUs and order data keep their original values. */
export function storeText<T>(value: T): T {
  if (
    !messages ||
    typeof value !== "string" ||
    !isEnglishStore() ||
    value.includes("@") ||
    /^https?:/.test(value)
  )
    return value;
  const key = value.trim().replace(/\s+/g, " ");
  const copy = Object.hasOwn(messages, key) ? messages[key] : undefined;
  return (copy ? value.replace(/\S[\s\S]*\S|\S/, () => copy) : value) as T;
}

export function storeHref(path: string) {
  if (!isEnglishStore() || !path.startsWith("/") || path.startsWith("//")) return path;
  const url = new URL(path, "https://cutiutamagica.eu");
  return (languagePair(url.pathname)?.en ?? url.pathname) + url.search + url.hash;
}

export function storeFormat(parts: TemplateStringsArray, ...values: unknown[]): string {
  const pattern = parts.reduce(
    (text, part, index) => text + (index ? " NUM" + (index - 1) + " " : "") + part,
    "",
  );
  const translated = storeText(pattern);
  if (translated === pattern || values.some((_, i) => !translated.includes("NUM" + i)))
    return parts.reduce(
      (text, part, i) => text + (i ? String(storeText(values[i - 1])) : "") + part,
      "",
    );
  return translated.replace(/NUM(\d+)/g, (_, i) => String(storeText(values[Number(i)])));
}
