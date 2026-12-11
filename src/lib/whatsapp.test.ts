import { expect, it } from "vitest";
import { messageForPath, waLink } from "./whatsapp";
it("keeps English WhatsApp openers in English for translated and rewritten routes", () => {
  expect(messageForPath("/en/music-boxes")).toContain("recommendation");
  expect(messageForPath("/produse", true)).toContain("recommendation");
  expect(messageForPath("/en/personalised-music-box")).toContain("photo and melody");
  expect(messageForPath("/produse")).toContain("Bună");
  expect(waLink(messageForPath("/en"))).toContain("Hello");
});
