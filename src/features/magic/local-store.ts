import { cleanInput, INPUT_LIMITS } from "./message-engine";

/**
 * Everything here stays in this browser, written only when the visitor asks for it.
 * Nothing is sent to a server, put in a URL or passed to analytics.
 */
export const FAVORITES_KEY = "cm_magic_favorites_v1";
export const TRANSFER_KEY = "cm_magic_transfer_v1";
export const CARDS_KEY = "cm_magic_cards_v1";
export const GIFT_KEY = "cm_magic_gift_v1";
export const MAX_FAVORITES = 200;
export const MAX_SAVED_CARDS = 12;

export type Favorite = { key: string; text?: string };
export type Transfer = {
  text?: string;
  recipient?: string;
  occasion?: string;
  productSlug?: string;
};

const idPattern = /^[a-z0-9:-]{1,64}$/;

export function parseFavorites(raw: string | null): Favorite[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const seen = new Set<string>();
    const list: Favorite[] = [];
    for (const item of data) {
      if (!item || typeof item !== "object") continue;
      const { key, text } = item as { key?: unknown; text?: unknown };
      if (typeof key !== "string" || !idPattern.test(key) || seen.has(key)) continue;
      seen.add(key);
      const clean = cleanInput(text, INPUT_LIMITS.message + 200).trim();
      list.push(clean ? { key, text: clean } : { key });
      if (list.length >= MAX_FAVORITES) break;
    }
    return list;
  } catch {
    return [];
  }
}

export function parseTransfer(raw: string | null): Transfer | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Record<string, unknown> | null;
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;
    const text = cleanInput(data["text"], INPUT_LIMITS.message + 200).trim();
    const recipient = typeof data["recipient"] === "string" ? data["recipient"] : "";
    const occasion = typeof data["occasion"] === "string" ? data["occasion"] : "";
    const out: Transfer = {};
    if (text) out.text = text;
    if (/^[a-z]{1,20}$/.test(recipient)) out.recipient = recipient;
    if (/^[a-z]{1,20}$/.test(occasion)) out.occasion = occasion;
    if (typeof data.productSlug === "string" && /^[a-z0-9-]{1,64}$/.test(data.productSlug))
      out.productSlug = data.productSlug;
    return Object.keys(out).length ? out : null;
  } catch {
    return null;
  }
}

function read(storage: "local" | "session", key: string): string | null {
  try {
    return (storage === "local" ? localStorage : sessionStorage).getItem(key);
  } catch {
    return null;
  }
}
function write(storage: "local" | "session", key: string, value: string | null): boolean {
  try {
    const target = storage === "local" ? localStorage : sessionStorage;
    if (value === null) target.removeItem(key);
    else target.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export const readFavorites = () => parseFavorites(read("local", FAVORITES_KEY));
export function saveFavorites(list: Favorite[]): boolean {
  return write(
    "local",
    FAVORITES_KEY,
    list.length ? JSON.stringify(list.slice(0, MAX_FAVORITES)) : null,
  );
}
export function toggleFavorite(list: Favorite[], item: Favorite): Favorite[] {
  return list.some((f) => f.key === item.key)
    ? list.filter((f) => f.key !== item.key)
    : [item, ...list].slice(0, MAX_FAVORITES);
}
/** Stable local key for a text the visitor edited; not a security hash. */
export function customKey(text: string): string {
  let hash = 5381;
  for (let i = 0; i < text.length; i++) hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0;
  return `c:${(hash >>> 0).toString(36)}`;
}

/** Context moves between tools through session storage only, and is read once. */
export function sendTransfer(data: Transfer): void {
  write("session", TRANSFER_KEY, JSON.stringify(data));
}
export function takeTransfer(): Transfer | null {
  const value = parseTransfer(read("session", TRANSFER_KEY));
  write("session", TRANSFER_KEY, null);
  return value;
}

export function readJson(key: string): unknown {
  const raw = read("local", key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}
export function writeJson(key: string, value: unknown | null): boolean {
  return write("local", key, value === null ? null : JSON.stringify(value));
}

/** Removes every trace the four tools left in this browser. */
export function clearAllMagicData(): void {
  for (const key of [FAVORITES_KEY, CARDS_KEY, GIFT_KEY]) write("local", key, null);
  write("session", TRANSFER_KEY, null);
}
