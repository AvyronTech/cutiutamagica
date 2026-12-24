import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import {
  storefrontMenuKeys,
  storefrontHeaderMenuKeys,
  isNavigationPath,
  isMeasuredStorefrontPath,
} from "./storefront-navigation";
import { customerAccountSection } from "./customer-account";
import { canOpenAdminPath } from "./admin-access-policy";

describe("storefront experience routing and tracking", () => {
  it("keeps navigation contextual and recognizes both product languages", () => {
    expect(storefrontMenuKeys("/en/send-a-gift-to-romania")).toEqual(
      storefrontMenuKeys("/cadouri-din-strainatate"),
    );
    expect(storefrontMenuKeys("/comanda")).toEqual(["catalog", "delivery", "returns"]);
    expect(storefrontMenuKeys("/jurnal/cat-de-mica-e-de-fapt-o-cutiuta-muzicala")).toContain(
      "journal",
    );
    expect(isNavigationPath("/en/music-box/falling-in-love")).toBe(true);
    expect(isNavigationPath("/produs-cutiuta-muzicala-falling-in-love")).toBe(true);
    for (const path of [
      "/dar/private-token",
      "/urmareste-comanda/token",
      "/magic-id/token",
      "/admin/orders",
      "/api/v1/customer",
      "/produs-cutiuta-muzicala-%",
      "/produse?q=private",
    ])
      expect(isNavigationPath(path)).toBe(false);
    for (const path of ["/melodii", "/en/melodies", "/despre-noi", "/en/about-us", "/retragere"])
      expect(isMeasuredStorefrontPath(path)).toBe(true);
    for (const path of ["/cont", "/en/account", "/auth", "/magic-id/token"])
      expect(isMeasuredStorefrontPath(path)).toBe(false);
    expect(isNavigationPath("/en/account")).toBe(true);
    expect(customerAccountSection("#cadouri")).toBe("cadouri");
    expect(canOpenAdminPath("/admin/experiences", ["reports.read"])).toBe(true);
    expect(canOpenAdminPath("/admin/experiences", ["catalog.read"])).toBe(false);
  });
  it("orders the guest menu consistently in both languages and keeps contextual links", () => {
    const expected = [
      "catalog",
      "about",
      "delivery",
      "archive",
      "returns",
      "guides",
      "gift",
      "journal",
      "personalize",
    ];
    expect(storefrontHeaderMenuKeys("/")).toEqual(expected);
    expect(storefrontHeaderMenuKeys("/en")).toEqual(expected);
    expect(storefrontHeaderMenuKeys("/comanda")).toEqual(["catalog", "delivery", "returns"]);
    expect(new Set(storefrontHeaderMenuKeys("/en/music-box/pisicuta-si-luna"))).toEqual(
      new Set(storefrontMenuKeys("/en/music-box/pisicuta-si-luna")),
    );
  });
  it("puts personalisation immediately above the journal for a signed-in customer", () => {
    for (const pathname of ["/", "/en", "/en/account", "/en/journal", "/produse"]) {
      const links = storefrontHeaderMenuKeys(pathname, true);
      expect(links.slice(links.indexOf("personalize"), links.indexOf("personalize") + 2)).toEqual([
        "personalize",
        "journal",
      ]);
      expect(new Set(links).size).toBe(links.length);
    }
  });
  it("preserves historic aggregates and accepts consented navigation increments", () => {
    const db = new DatabaseSync(":memory:");
    try {
      db.exec(
        "CREATE TABLE schema_metadata(key TEXT PRIMARY KEY,value TEXT,updated_at TEXT); INSERT INTO schema_metadata VALUES ('schema_version','41',NULL)",
      );
      for (const file of ["0042_growth_brain.sql", "0045_growth_page_views.sql"])
        db.exec(readFileSync(`cloudflare/d1/migrations/${file}`, "utf8"));
      db.exec(
        "INSERT INTO growth_event_daily(event_day,event_name,path,event_count) VALUES ('2026-12-20','page_view','/',23)",
      );
      db.exec(
        readFileSync("cloudflare/d1/migrations/0146_storefront_navigation_events.sql", "utf8"),
      );
      db.exec(
        "INSERT INTO growth_event_daily(event_day,event_name,path,event_count) VALUES ('2026-12-21','navigation_click','/jurnal',4)",
      );
      db.exec(
        readFileSync("cloudflare/d1/migrations/0157_storefront_engagement_events.sql", "utf8"),
      );
      db.exec(
        "INSERT INTO growth_event_daily(event_day,event_name,path,event_count) VALUES ('2026-12-22','corporate_quote_submitted','/en/corporate-gifts',2)",
      );
      expect(
        db.prepare("SELECT SUM(event_count) AS total FROM growth_event_daily").get()?.total,
      ).toBe(29);
      expect(
        db.prepare("SELECT value FROM schema_metadata WHERE key='schema_version'").get()?.value,
      ).toBe("157");
    } finally {
      db.close();
    }
  });
});
