import { describe, expect, it } from "vitest";
import {
  clampChatPosition,
  parseChatPosition,
  floatingWidgetMode,
  floatingWidgetsVisible,
} from "./floating-widgets";

describe("floating chat placement", () => {
  it("accepts only finite persisted coordinates", () => {
    expect(parseChatPosition('{"x":120,"y":300}')).toEqual({ x: 120, y: 300 });
    expect(parseChatPosition('{"x":"120","y":300}')).toBeNull();
    expect(parseChatPosition('{"x":null,"y":300}')).toBeNull();
    expect(parseChatPosition("invalid")).toBeNull();
  });

  it("keeps the bubble entirely inside desktop and mobile viewports", () => {
    expect(clampChatPosition({ x: -40, y: 900 }, 390, 844)).toEqual({ x: 12, y: 788 });
    expect(clampChatPosition({ x: 240, y: 350 }, 1280, 720)).toEqual({ x: 240, y: 350 });
    expect(clampChatPosition({ x: 1300, y: -20 }, 1280, 720)).toEqual({ x: 1224, y: 12 });
  });
  it("keeps WhatsApp on the landing/contact surfaces and excludes private routes", () => {
    for (const path of ["/", "/en", "/en/", "/contact/"])
      expect(floatingWidgetMode(path)).toBe("full");
    for (const path of ["/personalizeaza", "/livrare", "/retur", "/despre-noi"])
      expect(floatingWidgetMode(path)).toBe("compact");
    for (const path of ["/produse", "/produse/", "/en/music-boxes", "/en/music-boxes/"])
      expect(floatingWidgetMode(path)).toBe("cart");
    for (const path of [
      "/cos",
      "/en/cart",
      "/cont",
      "/en/account",
      "/auth",
      "/admin/orders",
      "/autentificare",
    ])
      expect(floatingWidgetMode(path)).toBe("off");
  });
  it("lets the footer override the hero-cart exception and never requires a cart to reveal chapter 01", () => {
    const state = {
      mode: "full" as const,
      home: true,
      chapterReached: false,
      heroCartAdded: false,
      footerVisible: false,
    };
    expect(floatingWidgetsVisible(state)).toBe(false);
    expect(floatingWidgetsVisible({ ...state, chapterReached: true })).toBe(true);
    expect(floatingWidgetsVisible({ ...state, heroCartAdded: true })).toBe(true);
    expect(
      floatingWidgetsVisible({
        ...state,
        heroCartAdded: true,
        chapterReached: true,
        footerVisible: true,
      }),
    ).toBe(false);
    expect(floatingWidgetsVisible({ ...state, home: false, mode: "compact" })).toBe(true);
    expect(floatingWidgetsVisible({ ...state, home: false, mode: "off" })).toBe(false);
  });
});
