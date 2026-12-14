import { describe, it, expect, vi } from "vitest";
const auth = vi.hoisted(() => vi.fn());
vi.mock("@/lib/admin-auth", () => ({ authenticateAdminRequest: auth }));
import { handleAdminManifest } from "./api/admin-pwa";
describe("administrative PWA installation", () => {
  const env = { PUBLIC_SITE_URL: "https://cutiutamagica.eu" } as Env;
  it("rejects anonymous downloads without public cache", async () => {
    auth.mockRejectedValueOnce({ statusCode: 401 });
    const response = (await handleAdminManifest(
      new Request("https://cutiutamagica.eu/manifest.webmanifest"),
      env,
    ))!;
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("x-robots-tag")).toContain("noindex");
  });
  it("serves authenticated administrative entry points only", async () => {
    auth.mockResolvedValueOnce({ id: "owner" });
    const response = (await handleAdminManifest(
      new Request("https://cutiutamagica.eu/api/v1/admin/pwa/manifest"),
      env,
    ))!;
    expect(response.status).toBe(200);
    const manifest = (await response.json()) as { start_url: string; icons: unknown[] };
    expect(manifest.start_url).toBe("/admin");
    expect(manifest.icons).toHaveLength(3);
  });
});
