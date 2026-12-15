import { afterEach, describe, expect, it, vi } from "vitest";
import type { CommerceEnv } from "./provider-runtime";
import { verifyRevolutMerchantWebhook } from "./revolut-merchant";

vi.mock("../services/growth-settings", () => ({
  credential: vi.fn(async () => "sk_test_revolut_fixture"),
}));

const base = "https://cutiutamagica.eu";
const callback = `${base}/api/v1/webhooks/revolut`;
const env = { APP_ENV: "production", PUBLIC_SITE_URL: base } as CommerceEnv;

afterEach(() => vi.unstubAllGlobals());

describe("Revolut Merchant webhook diagnostics", () => {
  it("uses a read-only request and checks the exact callback and completed event", async () => {
    const fetch = vi.fn(async () =>
      Response.json({
        webhooks: [{ url: callback, events: ["ORDER_COMPLETED"] }],
      }),
    );
    vi.stubGlobal("fetch", fetch);
    await expect(verifyRevolutMerchantWebhook(env)).resolves.toBe(true);
    expect(fetch).toHaveBeenCalledWith(
      "https://merchant.revolut.com/api/webhooks",
      expect.objectContaining({ method: "GET", redirect: "manual" }),
    );
  });

  it("rejects a callback used by another shop or subscribed to a different event", async () => {
    vi.stubGlobal("fetch", async () =>
      Response.json({
        webhooks: [
          { url: "https://example.test/api/v1/webhooks/revolut", events: ["ORDER_COMPLETED"] },
          { url: callback, events: ["ORDER_AUTHORISED"] },
        ],
      }),
    );
    await expect(verifyRevolutMerchantWebhook(env)).resolves.toBe(false);
  });
});
