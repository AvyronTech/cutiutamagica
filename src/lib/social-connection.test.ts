import { expect, it } from "vitest";
import { missingSocialCredential, socialConnection, socialMessage } from "./social-connection";
import { officialSocial } from "./native-social-contracts";
const fb = {
  id: officialSocial.facebook.accountId,
  externalId: officialSocial.facebook.remoteId,
  status: "active",
  expiresAt: null,
  verifiedAt: "2026-12-01T00:00:00Z",
  errorCode: null,
};
it("checks shared page access, app verification and Threads separately", () => {
  const keys = new Set<string>();
  expect(missingSocialCredential("facebook", keys)).toBe("meta_social");
  keys.add("meta_social");
  expect(missingSocialCredential("instagram", keys)).toBe("meta_social_app");
  keys.add("meta_social_app");
  expect(missingSocialCredential("instagram", keys)).toBeNull();
  expect(missingSocialCredential("threads", keys)).toBe("threads_social");
});
it("never displays a verified state from a stale or unrelated identity", () => {
  expect(socialConnection("facebook", fb, null).ready).toBe(true);
  for (const change of [
    { verifiedAt: null },
    { expiresAt: "2020-01-01" },
    { expiresAt: "bad" },
    { externalId: "456" },
    { status: "setup_required" },
    { errorCode: "provider_190" },
  ])
    expect(socialConnection("facebook", { ...fb, ...change }, null).ready).toBe(false);
  expect(socialConnection("facebook", fb, "meta_social").ready).toBe(false);
  expect(socialConnection("instagram", fb, null).ready).toBe(false);
  expect(socialMessage("token_missing")).toContain("autorizarea");
  expect(socialMessage("provider_secret")).not.toContain("provider_secret");
});
