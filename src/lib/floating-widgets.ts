import { magicPair } from "@/features/magic/paths";
import { isCustomerAccountPath } from "./store-languages";
import { useSyncExternalStore } from "react";

export type WidgetSide = "left" | "right";
export type ChatBubblePosition = { x: number; y: number };
type ChatPlacement = { side: WidgetSide; open: boolean };
export const DEFAULT_CHAT_SIDE: WidgetSide = "right";
// Cheile noi retrag o singură dată amplasările vechi; mutările făcute după
// acest release rămân salvate explicit pentru vizitator.
export const CHAT_SIDE_KEY = "cutiuta:chat-side:right-stack-v5";
export const CHAT_POSITION_KEY = "cutiuta:chat-position:right-stack-v5";
export const CHAT_BUBBLE_SIZE = 44;
export const CHAT_VIEWPORT_MARGIN = 12;

export function parseChatPosition(value: string | null): ChatBubblePosition | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Partial<ChatBubblePosition>;
    return Number.isFinite(parsed.x) && Number.isFinite(parsed.y)
      ? { x: Number(parsed.x), y: Number(parsed.y) }
      : null;
  } catch {
    return null;
  }
}

export function clampChatPosition(
  position: ChatBubblePosition,
  viewportWidth: number,
  viewportHeight: number,
  bubbleSize = CHAT_BUBBLE_SIZE,
  margin = CHAT_VIEWPORT_MARGIN,
): ChatBubblePosition {
  const maxX = Math.max(margin, viewportWidth - bubbleSize - margin);
  const maxY = Math.max(margin, viewportHeight - bubbleSize - margin);
  return {
    x: Math.min(maxX, Math.max(margin, position.x)),
    y: Math.min(maxY, Math.max(margin, position.y)),
  };
}

export function preferredChatSide(stored: string | null, configured: WidgetSide): WidgetSide {
  return stored === "left" || stored === "right" ? stored : configured;
}
const initial: ChatPlacement = { side: DEFAULT_CHAT_SIDE, open: false };
let placement = initial;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export function publishChatPlacement(next: ChatPlacement) {
  if (placement.side === next.side && placement.open === next.open) return;
  placement = next;
  listeners.forEach((listener) => listener());
}
export const useChatPlacement = () =>
  useSyncExternalStore(
    subscribe,
    () => placement,
    () => initial,
  );
export const oppositeSide = (side: WidgetSide): WidgetSide => (side === "left" ? "right" : "left");
export function isStoreHome(pathname: string) {
  return /^(\/|\/en\/?$)$/.test(pathname);
}
export function floatingWidgetMode(pathname: string): "full" | "compact" | "cart" | "off" {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (
    magicPair(path) ||
    path.startsWith("/dar/") ||
    path.startsWith("/urmareste-comanda/") ||
    path === "/cadouri-corporate" ||
    path === "/en/corporate-gifts" ||
    path === "/cadouri-din-strainatate" ||
    path === "/en/send-a-gift-to-romania" ||
    path === "/arhiva-colectiilor" ||
    path === "/en/collection-archive" ||
    path === "/cos" ||
    path === "/en/cart" ||
    isCustomerAccountPath(path) ||
    /^\/(admin|auth|autentificare)(\/|$)/.test(path)
  )
    return "off";
  if (path === "/produse" || path === "/en/music-boxes") return "cart";
  return isStoreHome(path) || path === "/contact" ? "full" : "compact";
}
export function floatingWidgetsVisible({
  mode,
  home,
  chapterReached,
  heroCartAdded,
  footerVisible,
}: {
  mode: ReturnType<typeof floatingWidgetMode>;
  home: boolean;
  chapterReached: boolean;
  heroCartAdded: boolean;
  footerVisible: boolean;
}) {
  return mode !== "off" && !footerVisible && (!home || chapterReached || heroCartAdded);
}
export function showFloatingCart(pathname: string, _quantity: number) {
  const path = pathname.replace(/\/+$/, "") || "/";
  return (
    path !== "/comanda" &&
    path !== "/cos" &&
    path !== "/en/cart" &&
    !isCustomerAccountPath(path) &&
    path !== "/auth" &&
    !/^\/(admin|autentificare)(\/|$)/.test(path)
  );
}
