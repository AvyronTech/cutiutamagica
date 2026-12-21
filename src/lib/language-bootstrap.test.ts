import { journalLanguagePaths } from "@/features/journal/paths";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { languageBootstrap } from "./language-bootstrap";
import { automaticStoreLanguagePath, englishPaths } from "./store-languages";

describe("early language preference", () => {
  it("matches the established language policy, preserving canonical bots and manual choices", () => {
    for (const pathname of [
      ...Object.keys(englishPaths),
      ...Object.keys(journalLanguagePaths),
      "/produs-cutiuta-muzicala-pisicuta-si-luna",
      "/produs-cutiuta-muzicala-model-viitor/",
      "/produs-cutiuta-muzicala-",
      "/en",
      "/admin/orders",
      "/cont",
    ]) {
      for (const patch of [
        {},
        { preferred: "ro" },
        { preferred: "en", languages: ["ro-RO"] },
        { visited: true },
        { internal: true },
        { userAgent: "Googlebot/2.1" },
        { languages: ["ro-RO", "en-GB"] },
      ]) {
        const entry = {
          pathname,
          search: "?q=gift",
          hash: "#poveste",
          preferred: null as string | null,
          languages: ["en-GB"],
          visited: false,
          internal: false,
          userAgent: "Mozilla/5.0",
          ...patch,
        };
        let destination: string | null = null;
        runInNewContext(languageBootstrap, {
          location: {
            pathname,
            origin: "https://cutiutamagica.eu",
            search: entry.search,
            hash: entry.hash,
            replace: (value: string) => {
              destination = value;
            },
          },
          document: { referrer: entry.internal ? "https://cutiutamagica.eu/produse" : "" },
          navigator: {
            languages: entry.languages,
            language: entry.languages[0],
            userAgent: entry.userAgent,
          },
          localStorage: { getItem: () => entry.preferred },
          sessionStorage: { getItem: () => (entry.visited ? "1" : null), setItem: () => {} },
        });
        expect(destination, JSON.stringify(entry)).toBe(automaticStoreLanguagePath(entry));
      }
    }
  });
  it("does not expose incomplete product URL strings in the initial document", () => {
    expect(languageBootstrap).not.toContain('"/en/music-box/"');
    expect(languageBootstrap).not.toContain('"/produs-cutiuta-muzicala-"');
  });
  it("still selects the device language when browser storage is blocked", () => {
    let destination: string | null = null;
    const blocked = {
      getItem: () => {
        throw new Error("Blocked");
      },
      setItem: () => {
        throw new Error("Blocked");
      },
    };
    runInNewContext(languageBootstrap, {
      location: {
        pathname: "/",
        origin: "https://cutiutamagica.eu",
        search: "",
        hash: "",
        replace: (value: string) => {
          destination = value;
        },
      },
      document: { referrer: "" },
      navigator: { languages: ["en-US"], userAgent: "Mozilla/5.0" },
      localStorage: blocked,
      sessionStorage: blocked,
    });
    expect(destination).toBe("/en");
  });
});
